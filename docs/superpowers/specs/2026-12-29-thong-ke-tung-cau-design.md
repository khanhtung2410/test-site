# Thiết kế thống kê từng câu (FR-25)

> **Ngày:** 2026-12-29
> **Yêu cầu:** `docs/REQUIREMENTS.md` dòng 71 (FR-25, Should). `docs/SPEC.md` dòng 37 xếp thống kê từng câu vào nhóm Should của giáo viên.
> **Phạm vi:** PR 1 bộ tổng hợp thuần, PR 2 truy vấn SQL + DTO, PR 3 giao diện + E2E, PR 4 tài liệu vận hành.

## 1. Mục tiêu và giới hạn

Giáo viên sở hữu đề xem được tỉ lệ trả lời đúng và đáp án sai bị chọn nhiều nhất của từng câu, tính từ snapshot của các lượt đã chốt. Không dùng bảng `Question`/`QuestionOption` hiện tại để tránh vi phạm K5; không đưa mã học viên hay tên học viên vào thống kê; không thêm schema hay migration.

Chỉ tính lượt ở trạng thái kết thúc `SUBMITTED` hoặc `EXPIRED` (sau khi gọi `expireDueAttemptsForExam`). Lượt `IN_PROGRESS` bị loại. Giáo viên không sở hữu đề hoặc không phải giáo viên nhận 404 giống hệt mã không tồn tại (K8).

## 2. Hợp đồng dữ liệu đầu vào

Bộ tổng hợp thuần `buildQuestionStats` nhận các hàng đã gom từ SQL:

- `QuestionGroupRow`: `sourceQuestionId`, `fingerprint`, `text`, `type`, `points`, `examOrder`, `attempts`, `correct`, `blank`, `latestAt`.
- `OptionGroupRow`: `sourceQuestionId`, `fingerprint`, `sourceOptionId`, `text`, `isCorrect`, `picks`.
- `AttemptSummary`: `terminal`, `submitted`, `expired`, `students`.

`fingerprint` là dấu vân tay nội dung snapshot của câu (text, type, points và các phương án kèm đúng/sai), không phụ thuộc `sourceOptionId` hay thứ tự xáo trộn. Hai bản của cùng một câu có `sourceQuestionId` giống nhau và `fingerprint` khác nhau.

`latestAt` là thời điểm bắt đầu lượt làm bài gần nhất dùng snapshot đó: `max(Attempt.startedAt)` trên các lượt kết thúc đã tính, định dạng ISO-8601 UTC. Không dùng `Attempt.submittedAt` vì một lượt bắt đầu trên bản cũ có thể nộp sau lượt bắt đầu trên bản mới. Giá trị không hợp lệ bị từ chối bằng lỗi thay vì coi là mốc 0.

`examOrder` là thứ tự hiện tại của câu trong đề; `null` khi câu đã bị bỏ khỏi đề hoặc câu gốc đã bị xóa. `sourceQuestionId = null` đánh dấu câu gốc đã bị xóa cứng (`sourceDeleted = true`). Mỗi `fingerprint` của câu đã xóa là một mục riêng vì schema `onDelete: SetNull` không còn khóa để nối các phiên bản của câu đã xóa.

## 3. Quy tắc tổng hợp

- Một mục kết quả là một phiên bản snapshot `(sourceQuestionId, fingerprint)`, hoặc `fingerprint` khi `sourceQuestionId = null`.
- Hàng đầu vào trùng khóa được cộng dồn `attempts`, `correct`, `blank`, `picks`; `examOrder` lấy giá trị nhỏ nhất khác `null`; `latestAt` lấy thời điểm lớn nhất theo thời gian thực.
- `wrong = attempts - correct - blank`; các tỉ lệ nằm trong `0..1`, bằng `0` khi `attempts = 0`.
- tỉ lệ đúng = `correct / attempts`; tỉ lệ chọn một phương án = `picks / attempts`; tỉ lệ đáp án sai nhiều nhất = `picks` lớn nhất của phương án sai chia `attempts`.
- Phương án được khóa theo cặp `text + isCorrect` (không theo `sourceOptionId`) vì khi sửa câu hỏi các option ID có thể bị tạo lại; xáo trộn K6 cũng không làm đổi nội dung. Phương án không ai chọn vẫn xuất hiện với `picks = 0`.
- `topWrong`: lấy các phương án sai có `picks` lớn nhất; nếu giá trị lớn nhất bằng `0` thì `null`; nếu hòa thì liệt kê đủ mọi phương án sai cùng `picks`, sắp theo văn bản.
- Hai truy vấn đọc trong cùng một batch transaction `RepeatableRead` (xem mục 5) nên dùng chung một snapshot và không lệch nhau khi một lượt vừa chốt; bộ tổng hợp vẫn bỏ phương án mồ côi không có hàng câu tương ứng như lớp phòng thủ.
- Thứ tự: câu đang có trong đề theo `examOrder` tăng dần; câu đã bỏ khỏi đề hoặc câu gốc đã xóa xếp cuối theo văn bản. Các phiên bản của cùng câu đứng cạnh nhau, mới nhất trước theo `latestAt` giảm dần; nếu `latestAt` hòa thì xếp theo `fingerprint` tăng dần (quy tắc ổn định, không khẳng định bản nào mới hơn). Khi cùng `examOrder` hoặc cùng `null`, xếp theo văn bản, sau đó khóa duy nhất.
- Thứ tự phương án trong một câu xếp theo văn bản tăng dần. Không có thứ tự gốc ổn định vì `AttemptOption.sortOrder` bị xáo theo từng lượt; sắp theo văn bản giữ bất biến với thứ tự dòng đầu vào.

## 4. DTO kết quả

`ExamQuestionStats` gồm `summary` (bản sao `AttemptSummary`) và `questions: QuestionStat[]`. Mỗi `QuestionStat` gồm `key`, `text`, `type`, `points`, `versionIndex`, `versionCount`, `sourceDeleted`, `attempts`, `correct`, `wrong`, `blank`, `correctRate`, `options` và `topWrong`. Không chứa mã học viên, tên học viên hay đáp án đúng của lượt đang làm bài; `isCorrect` ở đây chỉ phục vụ màn kết quả của giáo viên.

## 5. Truy vấn và quyền (PR 2)

`getTeacherExamQuestionStats(examId)` gọi `requireRole('TEACHER')`, kiểm tra đề thuộc giáo viên và trả 404 nếu không thấy trước khi đọc thống kê; gọi `expireDueAttemptsForExam(examId)`; sau đó chạy hai truy vấn đọc SQL tham số hóa bằng `$queryRaw` trong một batch transaction `RepeatableRead` (không dùng interactive transaction): một truy vấn cho `summary` + hàng câu, một truy vấn cho hàng phương án. Hai truy vấn dùng chung một snapshot nên `picks` không thể vượt `attempts` khi một lượt kết thúc giữa hai lần đọc. Mọi giá trị `examId` được truyền qua tham số, không nối chuỗi. Kết quả trả DTO tường minh, không trả đối tượng Prisma.

## 6. Giao diện (PR 3)

Trang `/teacher/exams/[examId]/results` hiển thị thống kê từng câu từ DTO thống kê: tỉ lệ đúng, số đúng/sai/bỏ trống, danh sách phương án với số chọn, nhãn đáp án sai nổi bật, nhãn phiên bản và nhãn câu gốc đã xóa. Có trạng thái rỗng khi chưa có lượt kết thúc. Đảm bảo bàn phím, 360px không cuộn ngang và axe pass; không lộ đáp án đúng cho học viên.

## 7. Kiểm chứng

- PR 1: unit + property test cho bộ tổng hợp, mutation proof các nhánh đếm/thứ tự/topWrong/chia 0.
- PR 2: integration test PostgreSQL thật cho quyền/404 (kể cả đề thuộc tài khoản không phải giáo viên), loại `IN_PROGRESS`, gồm `SUBMITTED`/`EXPIRED` (kể cả lượt hết hạn tự chốt), nhiều lượt/nhiều học viên, đổi đề giữa kỳ, tách phiên bản theo từng trường nội dung, `latestAt = max(startedAt)`, bất biến xáo trộn, khớp điểm, đáp án lưu trước `expiresAt`, batch transaction `RepeatableRead`, hiệu năng 100 lượt x 50 câu trong giới hạn sanity, snapshot DTO.
- PR 3: E2E luồng giáo viên xem thống kê, trạng thái rỗng, quyền 404, responsive/a11y.
- PR 4: cập nhật `HUONG_DAN_VAN_HANH.md`, `HANDOVER.md`, `REQUIREMENTS.md`/`SPEC.md` khi cần.

## 8. Rủi ro và giới hạn đã biết

- Không thể nối nhiều phiên bản của cùng câu đã bị xóa cứng sau khi `sourceQuestionId` thành `null`; mỗi `fingerprint` là một mục.
- Nếu hai bản khác nhau có cùng `latestAt`, thứ tự theo `fingerprint` chỉ ổn định, không phản ánh thời gian.
- Bộ tổng hợp giả định dữ liệu SQL hợp lệ (đếm không âm, tổng chọn của câu `SINGLE` không vượt `attempts`); kiểm tra tính đúng của phép đếm và chấm điểm thuộc integration test PR 2.
