# Code review - FR-25 PR 2 (truy vấn thống kê từng câu) (2026-12-29)

- **Skill:** requesting-code-review
- **Phạm vi:** `src/features/exams/queries.ts` (hàm `getTeacherExamQuestionStats`), `src/features/exams/queries.question-stats.integration.test.ts` (Task 2 / PR 2 của FR-25)
- **Base:** `682757d` | **Head:** `5b56e6e` (commit được review; các sửa đổi sau review nằm ở commit `6a73514` cùng nhánh)
- **Prompt nguyên văn:** xem `AI_LOG.md` mục `2026-12-29 - FR-25 PR 2: truy vấn SQL và DTO thống kê từng câu`.

## Phương pháp

- Gửi subagent reviewer độc lập (read-only) theo skill `requesting-code-review`, cung cấp yêu cầu Task 2, spec, plan, `AGENTS.md`, `SECURITY.md`, `PERMISSIONS.md`, `REQUIREMENTS.md` và range `682757d..5b56e6e`.
- Reviewer đọc lại source thật, schema và `attempt-service.ts`, chạy lại integration test trên PostgreSQL thật (`exam_test`) cùng eslint/prettier/check-language; không sửa cây làm việc.
- Tự đọc lại từng finding trong source, sửa các finding Accepted, thêm test/mutation và chạy lại bộ kiểm tra sạch.

## Phát hiện và quyết định

| # | Mức độ - file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|---|---|---|
| I1 | Important - `src/features/exams/queries.ts:183-300` | Hai `$queryRaw` đọc ở hai snapshot riêng: một lượt chốt giữa hai lần đọc cùng phiên bản làm `picks`/`rate`/`topWrong.picks` vượt `attempts` và `summary.terminal`; DTO mâu thuẫn nội tại. | **Accepted (sửa trong `6a73514`)**: gói hai truy vấn vào một batch `$transaction([...], { isolationLevel: RepeatableRead })`, thêm test khóa batch size 2 + isolation level và mutation (i) đổi sang `ReadCommitted` đỏ `EXIT=1`. Cập nhật spec/plan. |
| I2 | Important - `src/features/exams/queries.question-stats.integration.test.ts:79-93,243-255`; `docs/reviews/2026-12-29-fr25-pr2-mutation-proof.md:29-41` | Các ca sai vai trò đều gọi đề do giáo viên sở hữu, nên chỉ guard `authorId` bắt được; xóa/nới `requireRole('TEACHER')` vẫn xanh. Mutation (b) chỉ bỏ `authorId`. | **Accepted (sửa trong `6a73514`)**: thêm đề thuộc admin và thuộc học viên rồi gọi bằng chính tài khoản đó, vẫn phải 404; thêm mutation (f) nới role cho ADMIN/STUDENT đỏ `EXIT=1`. |
| M1 | Minor - `src/features/exams/queries.ts:236` | `latestAt` chỉ phân biệt `startedAt` với `submittedAt`; đổi `max(startedAt)` thành `min(startedAt)` vẫn có thể xanh vì mỗi phiên bản chỉ có một lượt. | **Accepted (sửa trong `6a73514`)**: thêm ca một phiên bản có hai lượt bắt đầu lúc 10:00 và 10:30, phiên bản kia bắt đầu 10:15; mutation (g) `min` đỏ `EXIT=1`. |
| M2 | Minor - `src/features/exams/queries.question-stats.integration.test.ts:500-695,931-1029` | Fingerprint mới kiểm tra text câu và `isCorrect` của phương án; bỏ `points`, `type`, `fo.text` hoặc thêm/bỏ phương án khỏi công thức chưa có test bắt. | **Accepted (sửa trong `6a73514`)**: thêm test bảng thay riêng từng trường (points, type, chữ phương án, thêm phương án, bỏ phương án), khóa `versionCount = 2` và nội dung từng bản; mutation (h) bỏ `aq.points` đỏ `EXIT=1`. |
| M3 | Minor - `src/features/exams/queries.question-stats.integration.test.ts:1130,1239`; `docs/superpowers/plans/2026-12-29-thong-ke-tung-cau-plan.md:27` | Plan ghi 100x50 phải trong ngưỡng `docs/PERFORMANCE.md`, nhưng file đó chưa có ngưỡng riêng cho FR-25; test thực chất là sanity bound 5 giây. | **Accepted (sửa trong `6a73514`)**: sửa plan mô tả đúng là giới hạn sanity của integration test, không tuyên bố đạt ngưỡng `docs/PERFORMANCE.md`; giữ test để chặn treo vô hạn. |

Không có finding nào bị Rejected.

## Không đánh giá

- Bộ kiểm tra đầy đủ (`npm run typecheck`, `npm run test`, `npm run build`, E2E): reviewer read-only không chạy vì ghi generated output; chủ PR chạy từ trạng thái sạch và dán output đầy đủ trong PR body.
- Chạy lại mutation proof: reviewer bị cấm sửa cây làm việc; proof được đọc tĩnh, chủ PR tự chạy lại và ghi `EXIT=` trong file proof và cập nhật mutation (f)-(i).
- Giao diện, responsive, axe, E2E của `/teacher/exams/[examId]/results`: ngoài phạm vi PR 2, thuộc Task 3.
- Hiệu năng production quy mô lớn hơn fixture 100 lượt x 50 câu: chưa đo, chỉ chạy sanity integration test.

## Đối chiếu checklist với bằng chứng

| Tuyên bố | Test hoặc output | Kết quả |
|---|---|---|
| `requireRole('TEACHER')` + chủ sở hữu đều trả 404 giống nhau, không lộ 403 | Test quyền trong `queries.question-stats.integration.test.ts` (gồm đề admin/học viên) + mutation (b), (f) | pass sau sửa |
| `expireDueAttemptsForExam` chốt lượt hết hạn trước khi đọc | Test `tự chốt lượt hết hạn...` (`EXPIRED`, `savedAt < expiresAt`) | pass |
| Chỉ đọc snapshot K5, không đọc `Question`/`QuestionOption` | Source SQL chỉ có `Attempt*` và `ExamQuestion`; test sửa/xóa câu nguồn sau nộp | pass |
| Hai truy vấn cùng snapshot `RepeatableRead` | Test `đọc summary, câu và phương án trong một giao dịch RepeatableRead` + mutation (i) | pass sau sửa |
| Fingerprint bất biến với xáo trộn/đổi `sourceOptionId`, tách bản khi đổi từng trường nội dung | Test gộp `sourceOptionId`, test bảng trường nội dung + mutation (h) | pass sau sửa |
| `latestAt = max(startedAt)`, không dùng `submittedAt` | Test thứ tự phiên bản + mutation (c), (g) | pass sau sửa |
| DTO không có mã/tên học viên, mã lượt; hình dạng ổn định; không gồm `IN_PROGRESS` | Test DTO + inline snapshot, test tổng hợp | pass |
| Mutation các guard chính | `docs/reviews/2026-12-29-fr25-pr2-mutation-proof.md` (a)-(i) | pass |

## Output kiểm chứng

Lệnh sau chạy trên PostgreSQL thật (`exam_test`), `NO_COLOR=1`, sau khi sửa review:

```text
$ npx vitest run --project integration src/features/exams/queries.question-stats.integration.test.ts
 RUN  v5.1.2 D:/thuc tap/test-site

 Test Files  1 passed (1)
      Tests  12 passed (12)
   Start at  10:47:43
   Duration  9.10s (tests 93%, setup 3%, import 3%, transform 1%)

EXIT=0
```

Mutation (a)-(i): mỗi mutation đỏ `EXIT=1`, hoàn nguyên xanh 12 passed `EXIT=0` (output rút gọn trong file proof).

Bộ kiểm tra sạch đầy đủ (lint, typecheck, test, format:check, check:language, build, test:e2e) có output đầy đủ kèm `EXIT=` trong PR body.

## Giới hạn

- Test `RepeatableRead` xác nhận đúng lời gọi batch 2 truy vấn với isolation level `RepeatableRead`; không dựng race thật giữa hai câu lệnh vì PostgreSQL đảm bảo snapshot chung của transaction.
- Chưa chạy Stryker; mutation thủ công có mục tiêu (a)-(i).
- Chưa có UI/E2E của trang kết quả trong PR này (Task 3).
- Chưa có ngưỡng hiệu năng production riêng cho FR-25 trong `docs/PERFORMANCE.md`; test 100x50 chỉ là sanity bound.

Link entry AI_LOG: `AI_LOG.md` mục `2026-12-29 - FR-25 PR 2: truy vấn SQL và DTO thống kê từng câu`.
