# Thiết kế luồng nghiệp vụ theo vai trò

- **Trạng thái:** Thiết kế thực hiện theo yêu cầu người dùng.
- **Ngày:** 2026-12-01
- **Thứ tự:** authentication và phân quyền, học viên, giáo viên, admin.
- **Giao tiếp:** Server Components đọc dữ liệu; Server Actions xử lý ghi. Không thêm REST API.
- **Skill:** Không có skill brainstorming trong danh sách runtime; không khai báo đã dùng skill.

## Hiện trạng đầu vào

Repo đã có Next.js App Router, Prisma 7, PostgreSQL, schema, seed demo, cùng UI cho ba vai trò. Trước khi implementation bắt đầu, đăng nhập, session, authorization, query/action nghiệp vụ và scoring chưa có. UI ban đầu đọc mock; dữ liệu seed có một bài nộp minh họa.

## Phạm vi

Hoàn thiện Must của MVP theo thứ tự đã thống nhất:

1. Login/logout, cookie session có thể thu hồi, role guard, kiểm tra quyền sở hữu, validate input và DTO.
2. Học viên xem đề phù hợp, bắt đầu hoặc tiếp tục lượt, xem snapshot không có đáp án đúng, lưu đáp án, nộp, xem điểm của mình, và giữ/khôi phục lựa chọn khi mất mạng.
3. Giáo viên CRUD câu hỏi và đề của mình, lưu trữ câu hỏi, xem kết quả theo đề.
4. Admin tạo tài khoản, khóa/mở khóa, đổi role và đặt lại mật khẩu; không khóa hoặc hạ role admin cuối cùng.

Không làm lớp học, import CSV, thống kê từng câu, REST API, deploy production hoặc các tính năng Should/Out ngoài quyền review đã yêu cầu snapshot. Offline recovery thuộc K4: IndexedDB giữ attempt shell/answer queue, service worker trả shell khi reload offline; server vẫn quyết định hạn và từ chối câu trả lời đến sau `expiresAt`. Nếu một invariant chưa thể được chứng minh bằng test, tài liệu phải ghi rõ là chưa kiểm chứng.

## Quyết định kỹ thuật

- Giữ kiến trúc một Next.js app: Server Components/query functions cho read, Server Actions cho mutation, Prisma cho PostgreSQL.
- Dùng `jose` cho JWT và Zod cho validation. Cookie session là `httpOnly`, `sameSite=lax`, `secure` ở production; đọc lại user trong database để áp dụng `locked`, `role` và `sessionVersion`.
- Mọi action kiểm tra session, role và ownership ở server. Không có quyền hoặc không sở hữu bản ghi thì trả 404; lỗi nghiệp vụ và validation trả kết quả có mã/lỗi trường rõ ràng.
- Chỉ truyền DTO rõ trường qua server/client boundary; tuyệt đối không gửi `isCorrect`, đáp án đúng hoặc Prisma object trong attempt.
- Lượt làm lấy thời gian từ server, `expiresAt = startedAt + durationMinutes`, snapshot câu/đáp án/quyền review, giữ thứ tự theo seed và chấm bằng snapshot. Lưu đáp án và chấm/nộp dùng transaction cùng state guard; expiry được kiểm tra trong transaction.
- Quyền review (`allowReview`) được snapshot khi bắt đầu theo xác nhận của người dùng; thay đổi đề sau đó không tác động attempt cũ.
- Mutations admin cho mật khẩu dùng bcrypt cost 12. Không log mật khẩu, token, secret hoặc đáp án đúng.
- Giữ giao diện hiện có làm cơ sở; thay data mock bằng query và form/action thật. Giữ accessibility semantics, trạng thái lỗi/rỗng và hỗ trợ bàn phím.

## Điều kiện nghiệm thu

- Người chưa đăng nhập được chuyển tới login; role sai và ownership sai nhận 404, kể cả khi gọi action trực tiếp.
- Tài khoản bị khóa hoặc phiên có `sessionVersion` cũ không được dùng.
- Student chỉ thấy đề đang mở và lượt của mình; answers sai/snapshot correctness không thoát lên client trong attempt.
- Start/submit idempotent, lượt không vượt `maxAttempts`, answer save bị từ chối tại hoặc sau `expiresAt`; điểm chỉ tính các answer lưu trước hạn.
- Teacher chỉ quản lý dữ liệu của mình; archive không xóa cứng; sửa dữ liệu nguồn không làm đổi snapshot cũ.
- Admin actions kiểm tra last-admin invariant trong transaction.
- Unit, integration trên PostgreSQL riêng và E2E phải kiểm tra các hành vi đã triển khai. Không dùng `migrate reset` hoặc `--force-reset`.

## Giới hạn được giữ

Schema hiện tại chưa có composite foreign key bảo đảm `AttemptAnswer.attemptId` khớp với attempt của `AttemptQuestion`; cần tránh dựa vào ràng buộc chưa tồn tại và phải xác minh ownership trong transaction. Test concurrency chỉ được gọi là đạt nếu chạy trên PostgreSQL thật. Offline reload đã có implementation và E2E scenario, nhưng chỉ được gọi là đạt sau lần chạy trên code cuối.
