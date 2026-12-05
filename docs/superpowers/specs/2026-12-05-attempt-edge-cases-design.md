# Thiết kế: đóng các ca biên của lượt làm bài (K3, K4/D-21)

- **Ngày:** 2026-12-05
- **Trạng thái:** đã được chủ dự án duyệt trong hội thoại (phương án A, một PR)
- **Nhánh:** `fix/attempt-edge-cases-k3-k4`
- **Liên quan:** SPEC D-21, FR-19, FR-20, FR-21; K3, K4; MOCKUPS S4, S5; HANDOVER mục 3.2

## 1. Vấn đề

Hai ca biên của lượt làm bài chưa có bằng chứng và còn lỗ hổng hành vi:

1. **K3 — hai tab nộp đồng thời.** Chưa có test nào mở hai tab trên cùng một lượt và nộp cùng lúc. Cần chứng minh chỉ một bản ghi điểm, trạng thái cuối rõ ràng và cả hai tab thấy cùng kết quả.
2. **K4/D-21 — đáp án chọn ngoại tuyến nhưng đẩy lên sau `expiresAt`.** SPEC quy định K2 thắng K4: đáp án đó không được tính, và UI phải báo "N câu chưa lưu trước khi hết giờ không được tính." Hiện tại:
   - Banner mất mạng (`src/features/attempts/components/AttemptView.tsx:364-374`) chỉ báo "Không có kết nối", không nêu số câu chưa lưu và không nêu hậu quả (MOCKUPS S4).
   - Nút "Nộp bài" vẫn bấm được khi mất mạng; bấm sẽ gọi server và chỉ hiện lỗi chung.
   - Khi có mạng lại sau `expiresAt`, vòng đồng bộ 30 giây có thể gọi `router.replace(result)` trước khi hàng đợi được đẩy, nên thông báo D-21 không hiện.
   - Tải lại trang sau `expiresAt` bị server chuyển thẳng sang trang kết quả; `AttemptQueueCleanup` xóa hàng đợi mà không báo gì.

## 2. Mục tiêu

- Có bằng chứng E2E cho K3: hai tab nộp cùng lúc, đúng một bản ghi điểm, cả hai tab cùng kết quả.
- Đóng đường mất im lặng của D-21: đáp án chờ không bao giờ bị xóa mà không hiện lý do.
- Nút nộp bài phản ánh đúng khả năng của hệ thống khi mất mạng.
- Không thay đổi cách server quyết định thời gian hay chấm điểm.

## 3. Không mục tiêu

- Không thêm bảng `Score` mới; "một bản ghi điểm" nghĩa là một dòng `Attempt` có `score` và một lần chuyển trạng thái.
- Không thêm cron quét hết hạn nền (D-06 giữ lazy).
- Không đổi API, schema hay migration.
- Không xử lý hai tab cùng sửa đáp án (đã có `clientSeq` và `runSerializable`).

## 4. Phương án đã cân nhắc

### 4.1. Thông báo D-21 khi có mạng lại sau hạn

| Phương án | Cách làm | Đánh đổi |
|---|---|---|
| **A (chọn)** | Chặn điều hướng tự động khi còn hàng đợi; đẩy hàng đợi trước, chỉ điều hướng khi hàng đợi rỗng. Trang kết quả đọc số câu còn lại trước khi xóa và báo. | Thêm state và một nhánh kiểm tra; phủ được cả ca tải lại. |
| B | Chỉ dựa vào modal terminal khi có mạng lại, không sửa trang kết quả. | Ít code hơn nhưng vẫn mất thông báo khi tải lại hoặc khi đồng hồ điều hướng trước. |

### 4.2. Hành vi nộp bài khi mất mạng

| Phương án | Cách làm | Đánh đổi |
|---|---|---|
| **Chọn** | Vô hiệu nút "Nộp bài" khi đang mất mạng, kèm lý do hiển thị. Khi có mạng, đẩy hết hàng đợi rồi mới nộp. | Không thể nộp khi đáp án còn nằm trên máy; đúng với K2. |
| Khác | Luôn bật nút; bấm thì thử đẩy hàng đợi rồi nộp, lỗi thì báo. | Dễ nộp khi hàng đợi mới đẩy một phần; khó giải thích trạng thái. |

## 5. Thiết kế

### 5.1. K3 — E2E hai tab nộp đồng thời

- File mới `e2e/attempt-edge-cases.spec.ts`.
- Dùng một `BrowserContext` và hai `Page` để chung cookie phiên.
- Fixture `seedAttempt({ questionCount: 2, answeredCount: 2 })`: hai đáp án đúng đã lưu, điểm kỳ vọng 10/10.
- Mở dialog "Nộp bài" ở cả hai tab, bấm nút xác nhận bằng `Promise.all`.
- Kỳ vọng:
  - Cả hai tab chuyển tới `/attempts/[id]/result` và hiện `10/10`.
  - PostgreSQL: đúng một dòng `Attempt` cho `examId`, `status = SUBMITTED`, `score = 10`, `submittedAt` khác null; số `AttemptAnswer` là 2 (không nhân đôi).
- Thêm helper `readAttemptRow` vào `e2e/helpers/attempt-fixture.ts`.
- Nếu test xanh ngay từ lần đầu, ghi rõ là characterization test: hành vi đã đúng nhờ `updateMany` có điều kiện (`attempt-service.ts:309`) và retry `P2034`; không tạo commit đỏ giả.

### 5.2. D-21 — vòng đời hàng đợi khi hết hạn

Trong `AttemptView.tsx`:

1. **Theo dõi mất mạng thật:** khởi tạo `offline` từ `navigator.onLine` và nghe thêm sự kiện `offline`; sự kiện `online` vẫn đẩy hàng đợi.
2. **Đếm câu chưa lưu:** `savedByQuestion[id] === false`. Khi khôi phục hàng đợi lúc boot, đánh dấu các câu trong hàng đợi là chưa lưu.
3. **Đẩy hàng đợi có kết quả rõ:** `runFlush` trả `done | terminal | offline | error | not-found`. Chỉ một lần đẩy chạy tại một thời điểm; lần gọi sau chờ promise đang chạy.
4. **Chặn điều hướng tự động:** trong `resyncClock`, khi server báo hết hạn hoặc `status != IN_PROGRESS`:
   - Nếu đang có thông báo terminal, không điều hướng.
   - Nếu hàng đợi còn câu, đẩy trước. Chỉ điều hướng khi kết quả là `done` và hàng đợi rỗng.
   - Nếu `terminal`, modal D-21 hiện và người dùng tự bấm "Xem kết quả".
5. **Nộp bài:** nếu `offline`, chặn và báo "Không có kết nối. Kết nối lại để nộp bài." Nếu online, đẩy hết hàng đợi trước; còn câu chưa đẩy được thì không nộp.

### 5.3. Câu chữ hiển thị

- S4 (đang mất mạng, còn trong hạn): `"N câu chưa lưu trước khi hết giờ sẽ không được tính."` cạnh "Không có kết nối." và "Kết nối lại để nộp bài."
- S5 (đã hết hạn): `"N câu chưa lưu trước khi hết giờ không được tính."` trong modal "Hết giờ làm bài".
- Trang kết quả khi còn hàng đợi: cùng câu S5 nếu `status = EXPIRED`; nếu `SUBMITTED` thì `"N câu chưa lưu đã không được tính."`.

### 5.4. Trang kết quả

`AttemptQueueCleanup` nhận thêm `status`, đọc `getQueuedAnswers` trước khi xóa, hiện thông báo bằng `role="status"`, rồi xóa hàng đợi. Như vậy ca tải lại sau hạn hoặc điều hướng sớm vẫn có thông báo.

### 5.5. Accessibility

- Thông báo dùng `role="alert"` (S4) và `role="status"` (trang kết quả), có chữ chứ không chỉ màu.
- Nút nộp bài bị vô hiệu có lý do nằm trong alert đang hiển thị; không chỉ dựa vào `title`.
- Không thêm `aria-live` cho đồng hồ.

## 6. Bất biến phải giữ

- K1: không thêm dữ liệu đúng/sai vào DTO hay payload; test K1 hiện có phải xanh.
- K2: server vẫn là nơi quyết định hết hạn; client không tự đổi trạng thái.
- K3: chỉ một lần chuyển `IN_PROGRESS` sang trạng thái cuối.
- K4: không xóa hàng đợi khi chưa báo cho người dùng.
- D-21: đáp án đẩy sau `expiresAt` bị từ chối và không được chấm.

## 7. Kiểm thử

- Red trước khi sửa:
  - `AttemptView.test.tsx`: banner S4 có số câu, nút nộp bị vô hiệu, không tự điều hướng khi còn hàng đợi.
  - `AttemptQueueCleanup.test.tsx`: báo số câu trước khi xóa.
  - `e2e/attempt-edge-cases.spec.ts`: hai tab nộp đồng thời; offline rồi hết hạn rồi online.
- Xanh sau khi sửa: chạy lại đúng các test trên, sau đó toàn bộ `npm test` và `npm run test:e2e`.
- Kiểm chứng cuối: bộ check sạch theo `docs/CONTRIBUTING.md`, output đầy đủ kèm `EXIT=` trong PR.

## 8. Rủi ro

| Rủi ro | Giảm thiểu |
|---|---|
| Hai tab nộp đồng thời làm test chập chờn | Dùng fixture riêng mỗi test, `Promise.all` đúng một lần, timeout 20 giây, kiểm tra DB sau khi cả hai tab xong |
| Đẩy hàng đợi và đồng hồ chạy đua | Một promise đẩy tại một thời điểm; chặn điều hướng khi còn hàng đợi hoặc còn modal terminal |
| Nút nộp bị vô hiệu gây kẹt khi mạng trở lại | Nghe `online`, đẩy hàng đợi, bật lại nút khi `navigator.onLine` |
| Thông báo sai khi nộp bình thường | Chỉ hiện khi hàng đợi còn câu; nộp thành công đẩy hết hàng đợi trước |

## 9. Ngoài phạm vi

- Không sửa `finalizeAttempt` hay `saveAnswer`.
- Không thêm endpoint mới.
- Không xử lý nhiều thiết bị cùng một tài khoản.
