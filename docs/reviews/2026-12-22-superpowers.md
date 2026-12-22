# Code review — hidden exam surfaces and terminal attempt exception (2026-12-22)

- **Skill:** superpowers
- **Phạm vi:** thay đổi K9 trên mọi bề mặt của lượt, trong đó điều chỉnh thứ tự kiểm tra `hiddenFromStudents` trong `getStudentAttempt` và `getStudentResult`, bổ sung test `hidden-attempt.integration.test.ts`, cập nhật unit test của clock route, thêm E2E test cho lượt đã nộp trên đề bị ẩn, cập nhật AGENTS K9 / SPEC D-15 / SECURITY T-08 và thêm D-23 / T-19.
- **Base:** 2dd84825c22e23420424fed13f3b69afd40f082c | **Head:** 46016b9c0877100688698c963e4b32dac71742a0 (plus uncommitted work in this PR)
- **Prompt nguyên văn:** xem `AI_LOG.md` mục `Giai pha hidden exam gioi phuc terminal attempt`.

## Phương method

Tự review của working tree trên branch `fix/a1-hidden-exam-attempt-page` (3 commit đã có trên `origin/main` + các thay đổi chưa commit). Các file đã đọc lại từ source: `src/features/attempts/queries.ts`, `src/features/attempts/queries.integration.test.ts`, `src/features/attempts/hidden-attempt.integration.test.ts`, `src/app/api/attempts/[attemptId]/clock/route.test.ts`, `src/app/api/attempts/[attemptId]/clock/route.ts`, `e2e/attempt-edge-cases.spec.ts`, `AGENTS.md`, `docs/SPEC.md`, `docs/SECURITY.md`.

## Phát hiện và quyết định

| # | Mức độ · file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|---|---|---|
| 1 | Important · `src/features/attempts/queries.ts:89` | Ban đầu (commit `0cf9c05`) đặt `if (attempt.exam.hiddenFromStudents) notFound();` trước block redirect/expiry. Khi áp patch `a1-hidden-exam-attempt-page.patch`, ý định là để lượt đã hết hạn vẫn được finalize `EXPIRED` và chuyển sang trang kết quả; lượt đã `SUBMITTED`/`EXPIRED` trên đề bị ẩn cũng chuyển sang trang kết quả thay vì 404. | **Accepted (sửa trong PR này)** — đã dời check xuống sau block expiry (có comment giải thích). |
| 2 | Important · `src/features/attempts/queries.ts:169` | `getStudentResult` vẫn 404 khi `attempt.exam.hiddenFromStudents`, dù quyết định chốt là lượt terminal trên đề bị ẩn vẫn vào trang kết quả. Test A1 trong `queries.integration.test.ts` cũng kỳ vọng 404 cho lượt đã nộp. | **Accepted (sửa trong PR này)** — điều kiện notFound giờ chỉ còn `!attempt \|\| attempt.status === 'IN_PROGRESS'`; test A1 đã đổi thành kỳ vọng kết quả được trả. |
| 3 | Minor · `src/app/api/attempts/[attemptId]/clock/route.test.ts:50` | Unit test kỳ vọng select cũ `{ status: true, expiresAt: true }` nhưng route giờ select thêm `exam: { select: { hiddenFromStudents: true } }`. | **Accepted (sửa trong PR này)** — cập nhật expectation, thêm `exam` vào mock của test thành công và thêm test 404 khi đề bị ẩn. |
| 4 | Minor · `src/features/attempts/queries.integration.test.ts:435` | Test A1 kỳ vọng `getStudentResult(doneAttemptAId)` reject với `NEXT_NOT_FOUND` khi đề bị ẩn, trong khi quyết định cho lượt đã nộp là vẫn xem kết quả. | **Accepted (sửa trong PR này)** — test đổi thành kỳ vọng kết quả được trả (`result.attemptId` equals `doneAttemptAId`). |

## Không đánh giá

- `saveAnswer` / `submitAttempt` kiểm tra `exam.hiddenFromStudents` trong `src/features/attempts/lib/attempt-service.ts:270` và `:310`; đã có test "A1: de bi an giua luot thi saveAnswer va submitAttempt tra not-found" trong `src/features/attempts/lib/attempt-service.integration.test.ts`. Không cần thêm.
- Việc xóa khỏi lớp (class removal) không đổi: `getStudentAttempt` không dùng `studentVisibleExamWhere`, nên lượt vẫn mở được. Test tương ứng nằm trong `src/features/attempts/hidden-attempt.integration.test.ts`.

## Đối chiếu checklist với bằng chứng

| Tuyên bố | Test hoặc output | Kết quả |
|---|---|---|
| Lint | `npm run lint` | EXIT=0 |
| Typecheck | `npm run typecheck` (next typegen && tsc --noEmit) | EXIT=0 |
| Unit + integration | `npm test` (vitest run) | EXIT=0, 67 files, 539 tests |
| Format | `npm run format:check` | EXIT=0 |
| Language | `npm run check:language` | EXIT=0 |
| Build | `npm run build` | EXIT=0 |
| E2E | `npm run test:e2e` (DATABASE_URL=exam_e2e) | EXIT=0, 104 passed |
| Test mới `hidden-attempt.integration.test.ts` | `npx vitest run --project integration src/features/attempts/hidden-attempt.integration.test.ts` | EXIT=0, 6 passed |
| Mutation test (xóa check hidden trong `getStudentAttempt`) | chưa chạy đợt chính thức | chưa có bằng chứng |

## Output kiểm chứng

Toàn bộ stdout/stderr của các lệnh kiểm tra được dán nguyên văn vào body của PR. Tóm tắt: lint EXIT=0; typecheck EXIT=0; test EXIT=0 (67 files, 539 tests); format:check EXIT=0; check:language EXIT=0; build EXIT=0; test:e2e EXIT=0 (104 passed).

## Giới hạn

- Review là tự review; chưa có reviewer ngoài.
- Mutation test chưa chạy đầy đủ (chỉ đã kiểm chứng bằng chạy test với check bị tạm bỏ trong quá trình phát triển, chưa có kịch bản chạy mutation đợt chính thức).

Link entry AI_LOG: `AI_LOG.md` mục `Giai pha hidden exam gioi phuc terminal attempt`.
