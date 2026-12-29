# Code review - FR-26 xem lại bài kèm đáp án (2026-12-29)

- **Skill:** requesting-code-review
- **Phạm vi:** PR #136 / commit `5bab86b` (`e2e/xem-lai-bai.spec.ts`, `docs/HANDOVER.md`, `docs/superpowers/plans/2026-12-29-xem-lai-bai-plan.md`, `AI_LOG.md`) + PR fix follow-up trên nhánh `fix/fr26-review-hardening`.
- **Base:** `97cba16d0ca1d5c826dd2b98d189b468dc7f70d3` | **Head:** `5bab86b591b35dbb12d7d112bd8f662c403822d9` (reviewed, đã merge)
- **Prompt nguyên văn:** xem `AI_LOG.md` mục `2026-12-29 - FR-26 review và hardening follow-up`.

## Phương pháp

- Đọc full diff `97cba16..5bab86b` và đọc source thật của các file liên quan: `src/features/attempts/queries.ts` (`getStudentResult`), `src/features/attempts/lib/attempt-time.ts` (`canReviewAttempt`), `src/features/attempts/components/ResultTable.tsx`, `src/app/(student)/attempts/[attemptId]/result/page.tsx`, `e2e/helpers/attempt-fixture.ts`, `src/features/shared/domain/types.ts`.
- Đối chiếu K1/K5/K8/K9, D-11/D-19 và coverage hiện có (`e2e/k1-answer-leak.spec.ts`, `src/features/attempts/queries.integration.test.ts`, `src/features/attempts/lib/attempt-time.test.ts`).
- PR #136 không sửa production code; PR follow-up chỉ sửa test/docs và 1 dòng sắp xếp option trong `getStudentResult`.

## Phát hiện và quyết định

| # | Mức độ - file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|---|---|---|
| 1 | Important - `e2e/xem-lai-bai.spec.ts:27` (bản reviewed) | Assertion `getByText('Đáp án 1-A').first()` khớp được cả cột "Đáp án của bạn" lẫn cột "Đáp án đúng" (fixture mặc định chọn option A đúng). Test không chứng minh đáp án đúng hiện ở đúng cột và không kiểm tra câu chưa trả lời (câu 2) phải lộ đáp án đúng `Đáp án 2-A`. Nếu cột đáp án đúng render sai/blank, test vẫn có thể pass. | **Accepted (sửa trong PR follow-up `fix/fr26-review-hardening`)**: assert theo từng hàng/cột (câu 1 chosen=A, correct=A; câu 2 chưa trả lời, correct=`Đáp án 2-A`) và giữ check badge Đúng/Sai. |
| 2 | Important - `e2e/xem-lai-bai.spec.ts:25-27` (bản reviewed) | Plan hứa K1 check (`không có isCorrect`) cho nhánh unlocked nhưng test thật bỏ sót; AI_LOG không ghi việc bỏ sót. Nhánh locked đã có `e2e/k1-answer-leak.spec.ts`, nhưng nhánh unlocked chưa có bằng chứng E2E tương đương. Rủi ro thực tế thấp vì `getStudentResult` map DTO không có `isCorrect` và `ResultTable` chỉ render text. | **Accepted (sửa trong PR follow-up)**: thêm `expect(page.content()).not.toContain('isCorrect')` trên case unlocked. |
| 3 | Minor - `e2e/xem-lai-bai.spec.ts:9-56` (bản reviewed) | Thiếu nhánh D-11: `allowReview=true` nhưng đề chưa đóng (`closesAt` tương lai) phải vẫn khóa đáp án. | **Accepted (sửa trong PR follow-up)**: thêm case E2E "allowReview bật nhưng đề chưa đóng" => locked, không có cột đáp án đúng, không có bảng chi tiết. |
| 4 | Minor - `src/features/attempts/queries.ts:183-191` (pre-existing, bề mặt FR-26) | `getStudentResult` không sắp xếp `question.options` theo `sortOrder` trước khi map `chosen/correctAnswers` (include options không orderBy, không sort JS). `getStudentAttempt` trong cùng file đã sort (`queries.ts:135-136`). Ảnh hưởng: câu MULTI có thể hiện thứ tự đáp án chọn/đáp án đúng không ổn định. | **Accepted (sửa trong PR follow-up)**: sort `[...question.options].sort((left,right)=>left.sortOrder-right.sortOrder)` trước khi filter/map; thêm integration test MULTI (`queries.integration.test.ts`) chứng minh chosen/correctAnswers theo sortOrder. |
| 5 | Minor - `docs/superpowers/plans/2026-12-29-xem-lai-bai-plan.md:11,121` | Plan tham chiếu spec không tồn tại (`docs/superpowers/specs/2026-12-29-xem-lai-bai-design.md`) và còn câu hội thoại cuối file. | **Accepted (sửa trong PR follow-up)**: tạo spec file, sửa tham chiếu, xóa đoạn hội thoại. |
| 6 | Minor - `AI_LOG.md` mục FR-26 | Lỗi đánh máy "tíchhợp tests" (thiếu khoảng trắng). | **Accepted (sửa trong PR follow-up)**: sửa thành "tích hợp tests". |

## Không đánh giá

- Không chạy lại full E2E suite toàn repo trong lượt review ban đầu (chỉ chạy spec liên quan sau khi sửa).
- Không audit mọi bề mặt ngoài FR-26/result page; không đánh giá UI 360px/axe cho result page vì PR không đổi UI.
- Không mutation-test cho nhánh ordering MULTI của `getStudentResult` (cần fixture integration mới).

## Đối chiếu checklist với bằng chứng

| Tuyên bố | Test hoặc output | Kết quả |
|---|---|---|
| K8/K9 result page chỉ cho owner, terminal attempt vẫn xem được | Đọc `src/features/attempts/queries.ts:141-168` (filter `studentId`, `notFound`) | Đạt (đọc source) |
| K5 đáp án đúng lấy từ snapshot AttemptOption/AttemptQuestion | Đọc `src/features/attempts/queries.ts:179-191` | Đạt (đọc source) |
| D-03-01 revealAt chặn khi còn lượt IN_PROGRESS sống | Đọc `src/features/attempts/queries.ts:171-177` + integration tests hiện có | Đạt (đọc source + test hiện có) |
| E2E FR-26 unlocked/locked/not-closed | `npx playwright test e2e/xem-lai-bai.spec.ts --reporter=line` (sau fix) | 6 passed, EXIT=0 |
| Integration getStudentResult không hồi quy + MULTI sortOrder | `npx vitest run --project integration src/features/attempts/queries.integration.test.ts` | 14 passed, EXIT=0 |
| Lint/typecheck/format/language/build | Xem PR body (full output) | Xem PR body |

## Output kiểm chứng

Output đầy đủ của lint/typecheck/test/format:check/check:language/build/test:e2e được dán trong PR body.

## Giới hạn

- Test MULTI sortOrder cho `getStudentResult` là integration test tự chứa; chưa chạy mutation testing.
- Full E2E từng có 3 fail không liên quan (2 flaky pass rerun, 1 collision teacher-questions đã sửa); lần chạy full suite cuối cùng xanh 116 passed (xem PR body/comment).
- Review file này được tạo trong PR fix (không tạo PR review-only riêng).

Link entry AI_LOG: `AI_LOG.md` mục `2026-12-29 - FR-26 review và hardening follow-up`.
