# Code review — toàn bộ codebase, trọng tâm chiến lược test (2026-12-08)

- **Skill:** requesting-code-review
- **Phạm vi:** Toàn bộ codebase tại HEAD, tập trung kiểm tra test không chỉ unit mà cả integration và E2E toàn luồng, cùng các bất biến K1-K8.
- **Base:** `10d17a3ac9c818d78e3499a562a2d4acae20dd4c` (root commit) | **Head:** `00096324322fddaad7c645e881d3f92d78ca9fc5`
- **Prompt nguyên văn:** xem `AI_LOG.md` mục `2026-12-08 - Review toan bo codebase ve chien luoc test`.

## Phương pháp

- Dispatch một subagent `general` theo template `code-reviewer.md` của skill `requesting-code-review`; reviewer đọc toàn bộ `src/`, `prisma/`, `e2e/`, `scripts/`, `.github/workflows/` và các test.
- Executor (agent chính) đọc lại source thật để xác nhận từng phát hiện trước khi chốt quyết định, không chấp nhận mù quáng.
- Chạy lại bộ check trên cây làm việc hiện tại (không phải clean clone) và ghi lại mã thoát thật. Riêng E2E không chạy lại độc lập trong phiên này; reviewer báo đã chạy nhưng raw stdout không được lưu nên ghi "chưa kiểm chứng".

## Phát hiện và quyết định

| # | Mức độ · file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|---|---|---|
| I1 | Important · `src/features/exams/queries.ts:62` | `getTeacherExamResults` chỉ có test nhánh notFound tại `src/features/shared/ownership.integration.test.ts:212`; không test nào assert `rows` (studentName/status/score/submittedAt) và không có E2E mở trang kết quả giáo viên. | **Accepted** — bổ sung ở nhánh `test/teacher-results-happy-path`. |
| I2 | Important · `e2e/shared-layout.spec.ts:701` | Test tạo đề cho phép khớp `Đã lưu đề thi.` **hoặc** `Kiểm tra lại`, nên xanh dù đề không lưu; comment dòng 702 tự ghi "server action may reject". | **Accepted** — làm test quyết định + E2E xuyên vai trò ở nhánh `test/teacher-create-exam-e2e`. |
| I3 | Important · `src/features/attempts/lib/attempt-service.ts:187`, `src/features/attempts/queries.ts:13`, `src/features/exams/queries.ts:70` | Ba bản logic expire/finalize. `expireDueAttemptsForStudent` chỉ được test dùng (grep chỉ thấy test + định nghĩa); hai bản phục vụ UI không test; bản giáo viên dùng `$transaction` trần, không `runSerializable`/retry P2034. | **Accepted** — gộp về một nguồn ở nhánh `refactor/attempt-expiry-single-source`. |
| I4 | Important · `src/features/users/actions.ts:17` | `createUserAction` chỉ có test sai quyền (`src/features/shared/action-authorization.integration.test.ts:195`); không test happy path tạo user, chống trùng username, đăng nhập bằng tài khoản mới. | **Accepted** — bổ sung integration/E2E ở nhánh `test/admin-create-user-happy-path`. |
| M1 | Minor · `src/app/api/attempts/[attemptId]/answers/route.ts:44` | Nhánh `invalid` do `saveAnswer` trả về (HTTP 200) không có test; client có thể giữ item trong hàng đợi và thử lại mãi. | **Accepted** — thêm test ở nhánh `test/answer-save-invalid`. |
| M2 | Minor · `vitest.config.ts:7`, `src/features/auth/session-revocation.integration.test.ts:85` | `npm test` chạy parallel trên cùng `exam_test`; tái hiện thật: full suite fail 1 test (`updateUserAction` trả `ok=false`), chạy riêng file đó pass 3/3. Không hermetic. | **Accepted** — tách `test:unit`/`test:integration` hoặc chạy serial ở nhánh `test/split-unit-integration`. |
| M3 | Minor · `playwright.config.ts:26` | `reuseExistingServer: !process.env.CI` có thể dùng lại server cũ ở cổng 3100 khi chạy local. | **Rejected** — đây là hành vi chuẩn của Playwright; CI luôn khởi động server mới, rủi ro chỉ ở local và đã kiểm soát bằng `CI=1`. |
| M4 | Minor · `docs/reviews/2026-12-06-acceptance-k1-k8.md:17` | Bảng K6 dẫn `attempt-service.integration.test.ts` như bằng chứng, nhưng file này không có assertion nào về `shuffle`/thứ tự (grep chỉ thấy `sortOrder` fixture). K6 thực tế chỉ có unit test. | **Accepted** — sửa lại bảng nghiệm thu ở nhánh `docs/fix-k6-evidence`. |
| M5 | Minor · `docs/ARCHITECTURE.md:136`, `docs/ARCHITECTURE.md:291`, `AGENTS.md:13` | Tài liệu nhắc `src/proxy.ts` không tồn tại; `AGENTS.md` còn ghi `npm test`/`test:e2e` chưa có script trong khi đã có và chạy được. | **Accepted** — cập nhật tài liệu ở nhánh `docs/fix-stale-status`. |

## Không đánh giá

- Deploy production, Vercel rollback, secret thật: không có quyền và không chạy.
- Số liệu Lighthouse/performance: thuộc `docs/PERFORMANCE.md`, không đo lại.
- Độ trung thực pixel so với mockup: ngoài phạm vi test.
- Việc nhánh `invalid` có xảy ra trong thực tế hay không: cần tái hiện, không kết luận là bug sản phẩm.

## Đối chiếu checklist với bằng chứng

| Tuyên bố | Test hoặc output | Kết quả |
|---|---|---|
| Unit test cho logic thuần (scoring, shuffle, timer, validation) | `src/features/scoring/score-attempt.test.ts`, `src/features/attempts/lib/shuffle.test.ts`, `timer.test.ts`, `validation.test.ts` | đạt (đọc source) |
| Integration test dùng PostgreSQL thật cho start/expire/snapshot/authz | `attempt-service.integration.test.ts`, `attempt-schema.integration.test.ts`, `ownership.integration.test.ts`, `action-authorization.integration.test.ts` | đạt khi chạy riêng; xem M2 về chạy full suite |
| E2E toàn luồng student | `e2e/student-attempt.spec.ts`, `e2e/attempt-edge-cases.spec.ts`, `e2e/k1-answer-leak.spec.ts` | chưa kiểm chứng độc lập trong phiên này (reviewer báo pass, raw output không lưu) |
| E2E toàn luồng teacher tạo đề rồi lưu thật | `e2e/shared-layout.spec.ts:689` | không đạt (I2) |
| Teacher xem kết quả bài làm | không có test happy path | không đạt (I1) |
| Admin tạo tài khoản happy path | không có test | không đạt (I4) |
| K1 không lộ đáp án | `e2e/k1-answer-leak.spec.ts`, `queries.integration.test.ts:248` | đạt về test tồn tại (chưa chạy E2E độc lập) |
| K2 server quyết định thời gian | `attempt-service.integration.test.ts:603`, `clock/route.test.ts`, `attempt-time.test.ts` | đạt |
| K3 trạng thái rõ ràng/idempotent | `attempt-service.integration.test.ts:552`, `attempt-schema.integration.test.ts`, `attempt-retry.test.ts` | đạt |
| K4 không mất đáp án | `student-attempt.spec.ts:36,55`, `attempt-edge-cases.spec.ts:53`, `AttemptView.test.tsx` | đạt về test tồn tại |
| K5 snapshot bất biến | `attempt-service.integration.test.ts:500` | đạt (integration) |
| K6 shuffle ổn định | chỉ `shuffle.test.ts` (unit) | một phần (M4) |
| K7 chấm all-or-nothing | `score-attempt.test.ts:12-56` | đạt |
| K8 phân quyền server-side | `action-authorization.integration.test.ts`, `ownership.integration.test.ts`, `session-revocation.integration.test.ts`, `routes.spec.ts` | đạt |

## Output kiểm chứng

Các lệnh chạy trên Windows PowerShell 5.1, `NO_COLOR=1`, `DATABASE_URL` lấy từ `.env.test` (đã bỏ dấu nháy bao quanh).

```
=== lint ===
> eslint
EXIT=0

=== typecheck ===
> next typegen && tsc --noEmit
Generating route types...
✓ Types generated successfully
EXIT=0

=== format:check ===
> prettier --check .
All matched files use Prettier code style!
EXIT=0

=== check:language ===
> node scripts/check-language.mjs
All tracked text files use Vietnamese and English letters only.
EXIT=0

=== build ===
> prisma generate && next build
✓ Compiled successfully in 9.2s
Finished TypeScript in 20.6s ...
✓ Generating static pages using 7 workers (17/17) in 2.2s
EXIT=0

=== npm test (parallel, full suite) ===
Test Files  1 failed | 57 passed (58)
     Tests  1 failed | 346 passed (347)
FAIL src/features/auth/session-revocation.integration.test.ts > revokes old session after lock
AssertionError: expected false to be true
  at src/features/auth/session-revocation.integration.test.ts:85:22
EXIT=1

=== isolated re-run ===
npx vitest run src/features/auth/session-revocation.integration.test.ts
Test Files  1 passed (1)
     Tests  3 passed (3)
EXIT=0
```

Ghi chú: một lần chạy `npm test` trước đó bị lỗi do executor giữ nguyên dấu nháy của `DATABASE_URL`, host bị hiểu sai thành `base`; lần đó không tính làm bằng chứng. Lần chạy đúng vẫn có 1 fail parallel, chạy riêng thì pass, nên kết luận M2 dựa trên lần chạy đúng.

## Giới hạn

- Không chạy từ clean state (`npm ci` + xoá `.next`), nên đây là bằng chứng trên cây làm việc hiện tại, không phải clean clone.
- `npm run test:e2e` không được chạy lại độc lập trong phiên này; reviewer báo 108 passed (gồm 2 spec chưa track) nhưng raw stdout không được lưu, nên ghi "chưa kiểm chứng".
- Cây làm việc có file chưa track (`e2e/a11y.spec.ts`, `e2e/responsive-360.spec.ts`, tài liệu, `scripts/perf-probe.mjs`); không thuộc HEAD.

Link entry AI_LOG: `AI_LOG.md` mục `2026-12-08 - Review toan bo codebase ve chien luoc test`.
