# Design: Đối chiếu giao diện làm bài với mockup

- **Trạng thái:** chờ duyệt
- **Ngày:** 2026-11-30
- **Nhánh:** `refactor/shared-layout-and-tokens` (PR #20)
- **Mockup tham chiếu:** `docs/mockups/S7-ap-an-cho-mo.png`, `docs/mockups/D6-iem-co-ngay-ap-an-cho-mo.png`; `SPEC.md` FR-23, FR-26, D-11, D-19.

## 1. Ý định

Người dùng đối chiếu trang làm bài/kết quả với mockup và yêu cầu ba chỉnh sửa nhỏ: bỏ dấu kiểm trong lưới câu hỏi, thêm trạng thái hover cho nút, và thêm màn hình mock cho trường hợp học viên không được xem đáp án đúng.

## 2. Mục tiêu

- Lưới danh sách câu nhận diện trạng thái "đã trả lời" bằng màu xanh như mockup, không bằng dấu `✓`.
- Nút trong lưới có phản hồi hover theo từng trạng thái.
- Khi `?state=locked`, trang kết quả hiển thị đúng màn hình "Điểm có ngay, đáp án chờ mở" và **không** hiện cột Đúng/Sai.

## 3. Không làm

- Không đổi logic chấm điểm, timer, snapshot, phân quyền, K1-K8 (FR-26 về khóa đáp án chỉ được mô phỏng ở lớp hiển thị).
- Không đổi token màu, font, hay các màn hình khác.
- Không merge PR #20; chỉ push commit mới lên nhánh đã mở.

## 4. Ràng buộc

- Không có `#hex` trong `.tsx`; màu qua `var(--color-*)`.
- Giữ `aria-label`, `role`, `min-h-[44px]`, nội dung tiếng Việt; chỉ bỏ dấu `✓` trực quan, vẫn giữ chữ "đã trả lời" cho trình đọc màn hình.
- Chữ cái Việt/Anh; `check:language` sạch.
- Mọi thay đổi nằm trong PR #20, không tạo PR mới.

## 5. Cách tiếp cận

| Phương án | Nội dung | Đánh giá |
|---|---|---|
| A (chọn) | Component `LockedResultScreen` riêng thay `ResultTable` khi `locked` | Khớp D6/S7, triệt để ẩn cột Kết quả, dễ test. |
| B | Giữ layout cũ, chèn thông báo và ẩn bảng | Ít file hơn nhưng dễ tái lộ nếu quên ẩn bảng. |
| C | Route `/attempts/[id]/locked` | Tách màn hình nhưng thêm route và điều hướng không có trong mockup. |

Chọn A. Hai yêu cầu đầu là chỉnh sửa trực tiếp tại `QuestionNavigator.tsx`, không cần phương án thay thế.

## 6. Thiết kế chi tiết

### 6.1. Bỏ dấu kiểm

`QuestionNavigator.tsx`: xóa dòng render `{done && !flag && <span aria-hidden="true">✓</span>}`. Giữ `aria-label` và legend màu. Cờ `⚑` vẫn hiển thị như mockup.

### 6.2. Hover nút

`QuestionNavigator.tsx`: thêm `hover:bg-[var(--color-primary-hover)]` cho trạng thái đã trả lời, `hover:bg-[var(--color-primary-soft)]` cho chưa trả lời, và `hover:bg-[var(--color-primary)]` cho đang làm (kèm `hover:text-[var(--color-surface)]`). Giữ viền, bo góc, kích thước 44px, `focus-visible` nếu có.

### 6.3. Màn hình khóa đáp án

Component mới `src/features/attempts/components/LockedResultScreen.tsx`, props: `score`, `maxScore`, `submittedAt`, `revealAt`, `examTitle`. Giao diện theo D6: thẻ căn giữa, biểu tượng đồng hồ trong vòng tròn nhạt, tiêu đề "Điểm có ngay, đáp án chờ mở", đoạn giải thích nộp lúc / điểm có ngay / mở sau khi đề đóng và bật `allowReview`, bảng hai dòng "Trạng thái" = "Đã nộp · Điểm đã có" và "Mở đáp án lúc", hai nút "Xem lại bài làm" (phụ, `disabled`) và "Về danh sách đề" (chính, link `/exams`).

Trang `result/page.tsx`: khi `locked`, render `LockedResultScreen` thay cho cụm `ResultSummary` + `ResultTable`. Khi không locked, giữ nguyên như hiện tại.

## 7. Kiểm chứng

- E2E: `/attempts/a-1/result?state=locked` có tiêu đề "Điểm có ngay, đáp án chờ mở", có `8/10`, **không** có văn bản "Đúng"/"Sai" trong bảng kết quả; E2E cho lưới câu kiểm tra không có dấu `✓` trong các nút số câu (vẫn có `aria-label` chứa "đã trả lời").
- Chạy bộ check từ trạng thái sạch như các PR trước; full output kèm `EXIT=` trong PR body #20.
- Không merge.
