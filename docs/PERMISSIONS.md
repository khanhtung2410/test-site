# MA TRẬN PHÂN QUYỀN

> **Trạng thái:** Quy tắc cho Mốc 1; implementation có `requireRole`/guard trong queries/actions/pages; helper `requirePermission` đã gỡ (không có call-site production), `can()` dùng làm test oracle nối với ma trận này. K8 đã được nghiệm thu bằng 4 file test integration (sai vai trò, sở hữu bản ghi, thu hồi phiên, admin cuối cùng song song) với output kiểm chứng trên `exam_test`.
> **Ngày:** 2026-11-26
> **Liên quan:** [`SPEC.md`](SPEC.md) mục 3 (D-02, D-09, D-15), [`ARCHITECTURE.md`](ARCHITECTURE.md) mục 7.

Tài liệu này là nguồn sự thật cho quyền. Mọi thay đổi quyền phải cập nhật bảng dưới đây và test tương ứng.

## Vai trò

| Vai trò | Mô tả |
|---|---|
| `ADMIN` | Quản lý tài khoản: tạo, đổi vai trò, khóa, đặt lại mật khẩu. Không sửa nội dung thi. |
| `TEACHER` | Quản lý câu hỏi và đề do mình tạo; xem kết quả đề của mình. |
| `STUDENT` | Làm đề đang mở; xem lượt làm và điểm của mình. |

## Ma trận quyền

| Hành động | `ADMIN` | `TEACHER` | `STUDENT` | Ghi chú |
|---|:---:|:---:|:---:|---|
| Đăng nhập / đăng xuất | Có | Có | Có | Tài khoản bị khóa không đăng nhập được |
| Xem hồ sơ của mình | Có | Có | Có | Chỉ tên, vai trò, tên đăng nhập |
| Tạo tài khoản | Có | Không | Không | Admin only |
| Đổi vai trò tài khoản | Có | Không | Không | Không hạ vai trò admin cuối cùng |
| Khóa / mở khóa tài khoản | Có | Không | Không | Không khóa admin cuối cùng |
| Đặt lại mật khẩu người khác | Có | Không | Không | Tăng `sessionVersion` |
| Xem danh sách người dùng | Có | Không | Không | Admin only |
| Xem ngân hàng câu hỏi | Không | Có (của mình) | Không | Giáo viên khác nhận 404 |
| Tạo câu hỏi | Không | Có | Không | |
| Import câu hỏi từ CSV | Không | Có (của mình) | Không | Chỉ TEACHER; dry-run không ghi DB; dòng trùng/không hợp lệ bị bỏ qua và báo theo dòng (FR-24, D-24) |
| Sửa câu hỏi | Không | Có (của mình) | Không | Câu của giáo viên khác nhận 404 |
| Lưu trữ câu hỏi | Không | Có (của mình) | Không | Không xóa cứng |
| Xem danh sách đề (giáo viên) | Không | Có (của mình) | Không | |
| Tạo đề | Không | Có | Không | Chỉ dùng câu của mình |
| Sửa đề | Không | Có (của mình) | Không | Đề giáo viên khác nhận 404 |
| Xem kết quả theo đề | Không | Có (đề của mình) | Không | |
| Xem danh sách đề đang mở | Không | Không | Có | Chỉ đề trong khung giờ, còn lượt |
| Bắt đầu / làm tiếp lượt | Không | Không | Có (của mình) | Không vượt `maxAttempts` |
| Lưu đáp án | Không | Không | Có (lượt của mình) | Lượt phải `IN_PROGRESS`, trước hạn |
| Nộp bài | Không | Không | Có (lượt của mình) | Idempotent |
| Xem điểm | Không | Có (đề của mình) | Có (lượt của mình) | |
| Xem lại đáp án đúng | Không | Có (đề của mình, sau khi đóng) | Có (lượt của mình, nếu đề cho phép) | Should |
| Quản lý lớp học | Có | Có (của mình) | Không | Admin chọn giáo viên phụ trách khi tạo lớp, quản lý mọi lớp, gán/gỡ mọi đề vào mọi lớp; lớp của giáo viên khác trả 404 |

## Quy tắc theo bản ghi

1. **Giáo viên chỉ thấy nội dung của mình.** Truy vấn luôn có `authorId = session.userId`. Bản ghi của giáo viên khác trả 404, không trả 403.
2. **Học viên chỉ thấy lượt của mình.** Truy vấn `Attempt` luôn có `studentId = session.userId`. Lượt của người khác trả 404.
3. **Học viên chỉ thấy đề đang mở.** Điều kiện: `opensAt <= now < closesAt`, còn lượt, và (nếu có lớp) thuộc ít nhất một lớp được gán. Đề có 0 lớp là công khai; đề có lớp chỉ hiện và bắt đầu được với thành viên. Lượt đã bắt đầu vẫn lưu được đáp án sau khi học viên bị xóa khỏi lớp.
4. **Admin không đọc/sửa nội dung thi.** Admin chỉ quản lý tài khoản và lớp học (xem tên lớp, thành viên, tiêu đề đề để gán/gỡ; không mở trang câu hỏi hay đề). Nếu cần hỗ trợ sự cố nội dung, phải có quyết định mới và ghi vào tài liệu này.
5. **Chưa đăng nhập** → chuyển về `/login`. **Đã đăng nhập nhưng không có quyền** → 404.
6. **Tài khoản bị khóa** không đăng nhập được; phiên đang có bị từ chối ở request kế tiếp vì `getSession()` đọc lại `User`.
7. **Đổi vai trò hoặc đặt lại mật khẩu** tăng `sessionVersion`, hủy mọi phiên cũ. **Đăng xuất (C3, 2026-12-11, Option B/global logout)** cũng tăng `sessionVersion` rồi mới xóa cookie local (`finally` vẫn xóa cookie nếu DB lỗi), nên đăng xuất ở một thiết bị sẽ làm phiên ở thiết bị khác hết hiệu lực. Lý do: session là JWT httpOnly 12h; máy trường dùng chung cần chặn tái sử dụng token sau logout. Option A (session store theo jti) là đường nâng cấp khi cần đăng xuất từng thiết bị. Nếu phiên bị kết thúc từ thiết bị khác trong lúc đang làm bài, thiết bị đang làm bài giữ hàng đợi IndexedDB và chỉ flush sau khi đăng nhập lại; server vẫn từ chối đáp án sau `expiresAt` (K2). Khi người dùng chủ động đăng xuất trên cùng thiết bị, client thử flush trước, hỏi xác nhận nếu còn câu chưa gửi, và chỉ xóa queue sau logout thành công.
8. **Admin cuối cùng** không được khóa hoặc hạ vai trò. Kiểm tra trong cùng transaction với thao tác cập nhật.

9. **Lộ thông tin lớp chéo có chủ đích (phạm vi hẹp).** Giáo viên chỉ xem/sửa được đề của mình (rule 1), nhưng DTO chi tiết đề của mình có thể chứa `classIds`/tên lớp do admin gán vào chính đề đó (`exams/queries.ts`) để giáo viên hiểu đề đang được gán ở đâu. Khi xem lớp của mình (`classes/queries.ts`), giáo viên thấy tiêu đề đề (và id để mở nếu là đề của mình) của các đề đang gán vào lớp đó, kể cả đề do giáo viên khác tạo; chỉ tiêu đề/id/cờ `canOpen` được lộ, không lộ nội dung câu hỏi/đáp án/kết quả của đề người khác. Đây là chủ đích để giải thích lý do lớp bị chặn xóa/đang có đề gán; nếu thay đổi phạm vi phải cập nhật rule này và test.

## Thực thi

- `src/features/auth/session.ts` — implementation `getSession()`/`requireRole()`; test thu hồi phiên đã có (`src/features/auth/session-revocation.integration.test.ts`).
- `src/features/classes/queries.ts`, `src/features/classes/actions.ts` — lớp chỉ đọc/ghi khi `ownerId = session.userId`; lớp của giáo viên khác trả 404 (`src/features/classes/actions.integration.test.ts`).
- `src/features/classes/admin-queries.ts`, `src/features/classes/admin-actions.ts` — mọi query/action gọi `requireRole('ADMIN')`, không lọc `ownerId`; dùng chung `class-service` với `scope = {}` (`src/features/classes/admin.integration.test.ts`).
- `src/features/exams/actions.ts` — gán đề chỉ nhận `classId` thuộc giáo viên đang đăng nhập, kiểm tra trong cùng transaction lưu đề; khi sửa đề chỉ đồng bộ liên kết lớp của chính giáo viên nên liên kết lớp do admin gán được giữ nguyên (`src/features/exams/class-assignment.integration.test.ts`).
- `src/features/attempts/queries.ts`, `src/features/attempts/lib/attempt-service.ts` — danh sách đề lọc theo lớp; `startAttempt` ngoài lớp trả `NOT_FOUND` (`src/features/attempts/class-access.integration.test.ts`).
- `src/features/questions/actions.ts`, `src/features/exams/actions.ts`, `src/features/attempts/actions.ts`, `src/features/users/actions.ts` — guard vai trò/sở hữu đã kiểm bằng gọi trực tiếp action (`src/features/shared/action-authorization.integration.test.ts`, `src/features/shared/ownership.integration.test.ts`).
- `src/features/attempts/actions.ts` và `src/features/attempts/queries.ts` — kiểm tra `requireRole('STUDENT')` và quyền sở hữu lượt (`src/features/shared/ownership.integration.test.ts`); bản ghi của người khác trả 404 giống bản ghi không tồn tại.
- `src/features/*/queries.ts` — query kiểm tra vai trò và quyền sở hữu; luồng học viên và các màn giáo viên/admin đọc/ghi PostgreSQL qua query/action thật.
- Không có `assertOwn*` helper; quyền sở hữu kiểm inline qua `where: { id, authorId | studentId }` + `notFound()`. Test gọi thẳng Server Action chứng minh không dựa vào ẩn nút UI.
- Ẩn nút trên UI **không** phải phân quyền. Test gọi thẳng Server Action phải chứng minh điều này.

## Kiểm thử bắt buộc

| Test | Nội dung |
|---|---|
| `permissions.test.ts` | Bảng quyền thuần: vai trò nào được hành động nào | ✅ đã chạy xanh |
| `action-authorization.test.ts` | Gọi thẳng từng Server Action bằng tài khoản sai vai trò; tất cả bị từ chối | ✅ đã chạy xanh (`src/features/shared/action-authorization.integration.test.ts`) |
| `ownership.test.ts` | Giáo viên A không sửa được câu/đề của B; học viên A không xem được lượt của B | ✅ đã chạy xanh (`src/features/shared/ownership.integration.test.ts`) |
| `session-revocation.test.ts` | Khóa tài khoản/đổi vai trò/đặt lại mật khẩu làm phiên cũ hết hiệu lực ở request kế tiếp | ✅ đã chạy xanh (`src/features/auth/session-revocation.integration.test.ts`) |
| `last-admin.test.ts` | Không khóa/hạ vai trò admin cuối cùng | ✅ đã chạy xanh (trong `src/features/users/actions.integration.test.ts`, case song song) |

Các test bắt buộc trên đã được xác nhận bằng output kiểm chứng trên `exam_test` và chạy trong CI job `test`; kết quả K1-K8 và link test/run nằm trong [`reviews/2026-12-09-acceptance-k1-k8.md`](reviews/2026-12-09-acceptance-k1-k8.md).

## Đã chốt

- Admin có được xem danh sách đề để hỗ trợ vận hành không — **đã chốt: không**. Admin không xem/sửa nội dung đề; nếu sau này cần hỗ trợ vận hành, phải thêm quyền chỉ-đọc riêng và cập nhật tài liệu + test.
- Admin có được quản lý lớp học thay giáo viên không — **đã chốt có** (SPEC D-22, FR-27): admin quản lý mọi lớp, tạo lớp chọn giáo viên phụ trách, gán/gỡ mọi đề vào mọi lớp; admin chưa đổi được giáo viên phụ trách lớp sau khi tạo.
