# Đặc tả FR-26 — Xem lại bài kèm đáp án

**Trạng thái:** Đã triển khai (PR #136). Tài liệu này ghi lại quyết định đã làm để khớp rule 3.

## 1. Mục tiêu

Cho học viên xem lại bài làm kèm đáp án đúng sau khi nộp, chỉ khi đề đã đóng và đề bật `allowReview` (D-11, D-19, FR-26). Đáp án đúng lấy từ snapshot (`AttemptOption.isCorrect`) tại thời điểm làm bài, không đọc `QuestionOption` hiện tại (K5).

## 2. Phạm vi

- Không thêm schema/migration.
- Không sửa logic sản xuất lõi (đã có trước PR #136): `getStudentResult`, `canReviewAttempt`, `ResultTable`, `LockedResultScreen`, checkbox `allowReview` trong form đề.
- Bổ sung bằng chứng E2E cho nhánh mở review và nhánh khóa.

## 3. Quy tắc

- `allowReview=false` hoặc `now < revealAt` => khóa: không hiện cột "Đáp án đúng", không trả `breakdown` có đáp án đúng, hiện màn "Điểm có ngay, đáp án chờ mở".
- `allowReview=true` và `now >= revealAt` => mở: hiện đáp án đúng/chosen từ snapshot.
- `revealAt = max(exam.closesAt, max expiresAt của lượt IN_PROGRESS còn sống)` (D-03-01).
- K1: không lộ `isCorrect`/đáp án đúng khi đang làm hoặc khi chưa mở review.
- K8/K9: chỉ chủ sở hữu lượt xem được kết quả; terminal attempt vẫn xem được result page theo ngoại lệ K9.

## 4. Kiểm chứng

- E2E: `e2e/xem-lai-bai.spec.ts` (đóng đề + allowReview bật/tắt; allowReview bật nhưng chưa đóng).
- Integration hiện có: `src/features/attempts/queries.integration.test.ts` (reveal/allowReview/D-03-01).
- K1 leak scan hiện có: `e2e/k1-answer-leak.spec.ts`.
