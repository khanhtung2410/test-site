# Code review — Constants and Prisma replacement split (2026-12-01)

- **Skill:** `superpowers` (manual self-review; no skill loaded)
- **Phạm vi:** Conflict-resolved UI consumers, Prisma dependency override, security documentation, and PR split plan.
- **Base:** `0339e051b20663798e9c8ec083d6c30eb3969c7b` | **Head:** `b1095fbb57e6f369fa355f6701dbd2c07ca98f18`
- **Prompt nguyên văn:** xem `AI_LOG.md` mục `2026-12-01 — Tách PR constants và Prisma khỏi PR #21`.

## Phương pháp

Đọc lại source của trang chi tiết user và exam, `UsersTable`, `ExamTable`, `QuestionBank`, `QuestionDetail`, package manifest/lock và phần security docs. Đối chiếu các finding cũ trong [`2026-12-01-receiving-code-review.md`](./2026-12-01-receiving-code-review.md). Skill `requesting-code-review` không có trong danh sách runtime; không ghi nhận đã dùng. Chạy clean check với Node `spawnSync`, UTF-8 và `NO_COLOR=1`.

## Phát hiện và quyết định

| # | Mức độ · file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|---|---|---|

Không có finding mới trong lượt review split này. Review gốc và quyết định Accepted cho I1-I5, M1-M9 được giữ trong review record liên kết; các finding có kế hoạch follow-up vẫn được ghi rõ ở đó.

## Không đánh giá

- Tính toàn vẹn composite FK, CHECK constraints và FK indexes: đã chấp nhận làm migration follow-up trong review gốc.
- Seed và health check trên PostgreSQL thật: clean check sinh Prisma client nhưng không kết nối database.
- Review độc lập bởi maintainer: chưa có; PR #22 còn `REVIEW_REQUIRED`.
- K1-K8: thay đổi split không sửa attempt payload, clock, state, scoring hay authorization.

## Đối chiếu checklist với bằng chứng

| Tuyên bố | Test hoặc output | Kết quả |
|---|---|---|
| Prisma 7 vẫn sinh client với dependency override | `npm run db:generate`, `npm run typecheck`, `npm run build` bên dưới | đạt |
| Không còn dependency advisory ở audit đầy đủ và production | `npm audit`, `npm audit --omit=dev --audit-level=high` bên dưới | đạt |
| Consumer constants không làm hỏng UI hiện tại | `npm test` (42 tests), `npm run test:e2e` (32 tests) bên dưới | đạt |
| Format và ngôn ngữ | `npm run format:check`, `npm run check:language` bên dưới | đạt |

## Output kiểm chứng

Next.js prints Unicode code point U+0192 for dynamic routes. It is rendered as `f` below to comply with the language rule; trailing spaces on three build-progress lines were also removed for clean diffs. No other output was changed.

```text
$ npm ci

added 549 packages, and audited 556 packages in 18m

172 packages are looking for funding
  run `npm fund` for details

found 0 vulnerabilities
npm warn deprecated eslint@9.39.5: This version is no longer supported. Please see https://eslint.org/version-support for other options.
EXIT=0

$ npm run db:generate

> test-site@0.1.0 db:generate
> prisma generate


✔ Generated Prisma Client (7.10.1) to .\src\generated\prisma in 2.87s

Loaded Prisma config from prisma.config.ts.

Prisma schema loaded from prisma\schema.prisma.
EXIT=0

$ npm run lint

> test-site@0.1.0 lint
> eslint

EXIT=0

$ npm run typecheck

> test-site@0.1.0 typecheck
> next typegen && tsc --noEmit

Generating route types...
✓ Types generated successfully
EXIT=0

$ npm test

> test-site@0.1.0 test
> vitest run


 RUN  v5.1.2 C:/Users/Hello/.local/share/opencode/worktree/cd892e/nimble-cabin


 Test Files  9 passed (9)
      Tests  42 passed (42)
   Start at  15:18:23
   Duration  3.99s (transform 74%, import 10%, tests 8%, worker 8%)

    Isolate  9 workers spawned · ~1.65s startup each (spawn + environment, per file)
             at least ~470ms faster with isolate: false — reuses workers across files instead of one per file

EXIT=0

$ npm run format:check

> test-site@0.1.0 format:check
> prettier --check .

Checking formatting...
All matched files use Prettier code style!
EXIT=0

$ npm run check:language

> test-site@0.1.0 check:language
> node scripts/check-language.mjs

All tracked text files use Vietnamese and English letters only.
EXIT=0

$ npm run build

> test-site@0.1.0 build
> next build

▲ Next.js 16.4.6 (Turbopack)
- Environments: .env
✓ Running next.config.ts took 953ms
- Cache Components enabled
- Partial Prefetching enabled

  Creating an optimized production build ...
✓ Compiled successfully in 48s
  Running TypeScript ...
  Finished TypeScript in 16.2s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/15) ...
  Generating static pages using 7 workers (3/15)
  Generating static pages using 7 workers (7/15)
  Generating static pages using 7 workers (11/15)
✓ Generating static pages using 7 workers (15/15) in 3.2s
  Finalizing page optimization ...

Route (app)
┌ ○ /
├ ○ /_not-found
├ f /admin/users
├   /admin/users/[userId]
│ └ ◐ /admin/users/[userId]
├ f /api/health
├   /attempts/[attemptId]
│ └ ◐ /attempts/[attemptId]
├   /attempts/[attemptId]/result
│ └ ◐ /attempts/[attemptId]/result
├ ○ /exams
├ ○ /login
├ f /teacher/exams
├   /teacher/exams/[examId]
│ └ ◐ /teacher/exams/[examId]
├   /teacher/exams/[examId]/results
│ └ ◐ /teacher/exams/[examId]/results
├ f /teacher/questions
└   /teacher/questions/[questionId]
  └ ◐ /teacher/questions/[questionId]


○  (Static)             prerendered as static content
◐  (Partial Prerender)  prerendered as static HTML with dynamic server-streamed content
f  (Dynamic)            server-rendered on demand

EXIT=0

$ npm run typecheck

> test-site@0.1.0 typecheck
> next typegen && tsc --noEmit

Generating route types...
✓ Types generated successfully
EXIT=0

$ npm run test:e2e

> test-site@0.1.0 test:e2e
> playwright test


Running 32 tests using 4 workers

  ok  3 [chromium] › e2e\routes.spec.ts:11:3 › /login returns 200 and shows Vietnamese content (3.3s)
  ok  1 [chromium] › e2e\routes.spec.ts:11:3 › /admin/users returns 200 and shows Vietnamese content (4.7s)
  ok  2 [chromium] › e2e\routes.spec.ts:11:3 › /exams returns 200 and shows Vietnamese content (5.0s)
  ok  4 [chromium] › e2e\routes.spec.ts:11:3 › /teacher/questions returns 200 and shows Vietnamese content (5.1s)
  ok  7 [chromium] › e2e\shared-layout.spec.ts:15:1 › /admin/users shows the shared admin navigation (2.3s)
  ok  6 [chromium] › e2e\shared-layout.spec.ts:3:1 › /teacher/questions shows the shared teacher navigation (2.6s)
  ok  5 [chromium] › e2e\routes.spec.ts:18:1 › /attempts/unknown shows the generic 404 page (4.5s)
  ok  8 [chromium] › e2e\shared-layout.spec.ts:26:1 › /teacher/exams shows matching desktop and mobile rows (3.6s)
  ok  9 [chromium] › e2e\shared-layout.spec.ts:36:1 › /admin/users?state=empty shows the empty status (2.3s)
  ok 10 [chromium] › e2e\shared-layout.spec.ts:43:1 › /admin/users?state=error shows the error alert (2.3s)
  ok 11 [chromium] › e2e\shared-layout.spec.ts:50:1 › /attempts/a-1 navigator keeps answer status without a visual check mark (2.7s)
  ok 12 [chromium] › e2e\shared-layout.spec.ts:69:1 › /attempts/e-1 question navigator grid fits at 1000px (2.3s)
  ok 14 [chromium] › e2e\shared-layout.spec.ts:171:1 › /attempts/e-1 toggles the review flag on the current question (2.5s)
  ok 15 [chromium] › e2e\shared-layout.spec.ts:194:1 › /attempts/e-1 desktop sidebar matches the D2 attempt mockup (2.5s)
  ok 13 [chromium] › e2e\shared-layout.spec.ts:149:1 › /attempts/a-1/result?state=locked shows the locked answer screen (4.1s)
  ok 16 [chromium] › e2e\shared-layout.spec.ts:222:1 › /attempts/e-1 question sheet works at Pixel 7 width (2.9s)
  ok 19 [pixel7] › e2e\routes.spec.ts:11:3 › /exams returns 200 and shows Vietnamese content (1.7s)
  ok 18 [pixel7] › e2e\routes.spec.ts:11:3 › /login returns 200 and shows Vietnamese content (2.4s)
  ok 17 [pixel7] › e2e\routes.spec.ts:11:3 › /teacher/questions returns 200 and shows Vietnamese content (3.1s)
  ok 20 [pixel7] › e2e\routes.spec.ts:11:3 › /admin/users returns 200 and shows Vietnamese content (2.9s)
  ok 21 [pixel7] › e2e\routes.spec.ts:18:1 › /attempts/unknown shows the generic 404 page (2.9s)
  ok 22 [pixel7] › e2e\shared-layout.spec.ts:3:1 › /teacher/questions shows the shared teacher navigation (2.8s)
  ok 23 [pixel7] › e2e\shared-layout.spec.ts:15:1 › /admin/users shows the shared admin navigation (2.8s)
  ok 24 [pixel7] › e2e\shared-layout.spec.ts:26:1 › /teacher/exams shows matching desktop and mobile rows (2.8s)
  ok 25 [pixel7] › e2e\shared-layout.spec.ts:36:1 › /admin/users?state=empty shows the empty status (2.0s)
  ok 26 [pixel7] › e2e\shared-layout.spec.ts:43:1 › /admin/users?state=error shows the error alert (2.5s)
  ok 27 [pixel7] › e2e\shared-layout.spec.ts:50:1 › /attempts/a-1 navigator keeps answer status without a visual check mark (2.8s)
  ok 28 [pixel7] › e2e\shared-layout.spec.ts:69:1 › /attempts/e-1 question navigator grid fits at 1000px (2.2s)
  ok 29 [pixel7] › e2e\shared-layout.spec.ts:149:1 › /attempts/a-1/result?state=locked shows the locked answer screen (2.3s)
  ok 30 [pixel7] › e2e\shared-layout.spec.ts:171:1 › /attempts/e-1 toggles the review flag on the current question (2.2s)
  ok 31 [pixel7] › e2e\shared-layout.spec.ts:194:1 › /attempts/e-1 desktop sidebar matches the D2 attempt mockup (3.1s)
  ok 32 [pixel7] › e2e\shared-layout.spec.ts:222:1 › /attempts/e-1 question sheet works at Pixel 7 width (3.3s)

  32 passed (35.6s)
[WebServer] (node:16380) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
[WebServer] (Use `node --trace-warnings ...` to show where the warning was created)
(node:20888) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:17948) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:21632) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:18084) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:17352) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:22108) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:3188) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:1248) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
EXIT=0

$ npm audit
found 0 vulnerabilities
EXIT=0

$ npm audit --omit=dev --audit-level=high
found 0 vulnerabilities
EXIT=0
```

## Giới hạn

- Clean check không chạy migration hoặc seed trên PostgreSQL thật.
- `npm ci` hoàn tất sau thời gian chờ dài; output và mã thoát được giữ nguyên bên dưới.

Link entry AI_LOG: `AI_LOG.md` mục `2026-12-01 — Tách PR constants và Prisma khỏi PR #21`.
