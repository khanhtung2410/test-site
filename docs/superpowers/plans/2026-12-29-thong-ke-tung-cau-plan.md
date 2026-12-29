# Kế hoạch thống kê từng câu (FR-25)

> **Ngày:** 2026-12-29
> **Thiết kế:** `docs/superpowers/specs/2026-12-29-thong-ke-tung-cau-design.md`
> **Yêu cầu:** FR-25 trong `docs/REQUIREMENTS.md`; quyết định sản phẩm trong `docs/SPEC.md`.

Mỗi nhiệm vụ dưới đây là một PR riêng bắt đầu từ `main` mới nhất sau khi PR trước đã merge. Không xếp PR chồng lên nhánh sẽ merge trước.

## Task 1 - Bộ tổng hợp thuần (PR 1)

- Nhánh: `feat/fr25-question-stats-aggregator`.
- Tạo `src/features/exams/lib/question-stats.ts` xuất các kiểu `QuestionGroupRow`, `OptionGroupRow`, `AttemptSummary`, `ExamQuestionStats`, `QuestionStat` và hàm `buildQuestionStats`.
- Tạo `src/features/exams/lib/question-stats.test.ts` theo TDD: viết test đỏ trước, chạy thấy `EXIT=1`, rồi mới viết code tối thiểu.
- Phủ các ca: SINGLE; MULTI đếm từng phương án sai; hòa `topWrong`; không có phương án sai được chọn; `attempts = 0`; hai phiên bản; câu gốc xóa; câu bỏ khỏi đề; nhiều câu bỏ trống; đúng 100%; phương án `picks = 0`; thứ tự `examOrder` xung đột với văn bản; hòa `latestAt`; `latestAt` offset và không hợp lệ; gộp `sourceOptionId` đổi; phương án mồ côi; hàng trùng khóa; cùng `fingerprint` khác `sourceQuestionId`; nhiều bản câu đã xóa.
- Property test fast-check: số đếm/tỉ lệ/topWrong khớp giá trị tính lại từ input; `correct + wrong + blank = attempts`; `picks <= attempts`; SINGLE có tổng `picks = attempts - blank`; đổi thứ tự dòng không đổi kết quả; `topWrong` chỉ gồm phương án sai.
- Mutation proof thủ công: (a) dùng `summary.terminal` thay `row.attempts`; (b) bỏ `blank` khỏi công thức `wrong`; (c) cho `topWrong` gồm cả phương án đúng; (d) bỏ nhánh hòa; (e) bỏ chặn chia 0; (f) bỏ `examOrder` khi sắp xếp. Mỗi mutation phải đỏ `EXIT=1`, hoàn nguyên xanh `EXIT=0`; lưu vào `docs/reviews/2026-12-29-fr25-pr1-mutation-proof.md`.
- Chạy `requesting-code-review`, lưu vào `docs/reviews/2026-12-29-requesting-code-review.md`, sửa mọi finding Important trước khi mở PR.
- Cập nhật `AI_LOG.md`; chạy đủ bộ kiểm tra từ trạng thái sạch và mở PR bằng `gh`.

## Task 2 - Truy vấn SQL và DTO (PR 2)

- Nhánh mới từ `main` sau khi PR 1 merge.
- Thêm `getTeacherExamQuestionStats(examId)` vào `src/features/exams/queries.ts`: `requireRole('TEACHER')`, kiểm tra chủ đề và 404 giống mã không tồn tại, gọi `expireDueAttemptsForExam`, hai truy vấn `$queryRaw` tham số hóa (một cho summary + câu, một cho phương án), không interactive transaction, map DTO tường minh.
- SQL chỉ đọc `Attempt`, `AttemptQuestion`, `AttemptOption`, `AttemptAnswer` (snapshot K5); chỉ `status IN ('SUBMITTED','EXPIRED')`; không trả mã/tên học viên; không nối chuỗi `examId`.
- `latestAt = max(Attempt.startedAt)` (không dùng `submittedAt`), chuyển ISO UTC.
- Fingerprint nội dung ổn định, không phụ thuộc thứ tự xáo trộn hay `sourceOptionId`.
- Integration test PostgreSQL thật (`queries.integration.test.ts` hoặc file riêng): giáo viên khác/không phải giáo viên/không tồn tại đều 404; `IN_PROGRESS` bị loại; `SUBMITTED` và `EXPIRED` được gồm (có lượt hết hạn tự chốt); tỉ lệ từng câu; MULTI đếm phương án sai; bỏ trống; nhiều lượt/nhiều học viên; đổi đề giữa kỳ; tách phiên bản; bất biến xáo trộn; khớp điểm với `scoreAttempt`/kết quả đã chốt; ca lưu sau `expiresAt` không được tính; hiệu năng 100 lượt x 50 câu chạy xong trong giới hạn sanity của integration test (không tuyên bố đạt ngưỡng riêng trong `docs/PERFORMANCE.md`); snapshot DTO không chứa `isCorrect` của lượt đang làm bài, không chứa mã/tên học viên.
- Mutation proof cho các guard chính (lọc trạng thái, quyền 404, `latestAt`) và cập nhật `AI_LOG.md`; chạy đủ bộ kiểm tra sạch, mở PR.

## Task 3 - Giao diện và E2E (PR 3)

- Nhánh mới từ `main` sau khi PR 2 merge.
- Thêm component hiển thị thống kê từng câu vào trang `/teacher/exams/[examId]/results`, giữ bảng kết quả hiện có; trạng thái chưa có lượt kết thúc; nhãn phiên bản/câu đã xóa; hiển thị tỉ lệ đúng, đúng/sai/bỏ trống, các phương án, đáp án sai nổi bật.
- Bảo đảm bàn phím, 360px không cuộn ngang, tương phản và axe; không lộ đáp án cho học viên.
- E2E: giáo viên xem thống kê sau khi học viên nộp; trạng thái rỗng; 404 cho giáo viên khác; 360px và axe; kiểm tra không có payload đáp án đúng trên luồng học viên (K1).
- Cập nhật `AI_LOG.md`, chạy đủ bộ kiểm tra + E2E, mở PR.

## Task 4 - Tài liệu vận hành và bàn giao (PR 4)

- Nhánh mới từ `main` sau khi PR 3 merge.
- Cập nhật `docs/HUONG_DAN_VAN_HANH.md` mục giáo viên; `docs/HANDOVER.md` trạng thái FR-25, quyết định và giới hạn; cập nhật `docs/REQUIREMENTS.md`/`docs/SPEC.md` nếu trạng thái thay đổi; giữ số liệu hiệu năng chỉ trong `docs/PERFORMANCE.md`.
- Thêm entry `AI_LOG.md`, chạy bộ kiểm tra sạch, mở PR.
