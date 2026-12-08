# Code review — Deploy production: smoke, rollback, admin bootstrap (2026-12-08)

- **Skill:** requesting-code-review
- **Phạm vi:** `.github/workflows/deploy.yml`, `scripts/smoke-perf.ts`, `scripts/seed-prod-admin{,-lib,-test}.ts`, `docs/DEPLOY.md`, `docs/PERFORMANCE.md` (nhánh `fix/prod-smoke-auth-rollback`)
- **Base:** `fec4020` | **Head:** 870fc875dc520ddeeb184416f19d27db8cfe65d3
- **Prompt nguyên văn:** xem `AI_LOG.md` mục `2026-12-08 - Sửa deploy production: smoke 500, rollback team token, gate Lighthouse 13 và admin bootstrap`.

## Phương pháp

Review độc lập bằng subagent `general` (skill `requesting-code-review`), đọc toàn bộ file trong diff cùng `AGENTS.md`, `ci.yml`, `src/features/auth/session.ts`, `prisma/seed-safety.ts`, `package.json`, `vitest.config.ts`, `e2e/helpers/auth.ts`, `.lighthouserc.json`. Reviewer chỉ đọc, không sửa cây làm việc, không chạy test suite.

Sau khi nhận kết quả, tôi đọc lại từng file nguồn liên quan trước khi quyết định. Ba phát hiện được kiểm chứng độc lập trong lúc xử lý:

- `new URL('postgresql://u:p@[::1]:5432/x').hostname` trả `'[::1]'` — nên nhánh `'::1'` trong `localHosts` là code chết (M11 đúng).
- `expect(page).toHaveURL` dùng `page.waitForURL` với `waitUntil` mặc định là `load`, nên thay đổi assertion **không** đổi ngữ nghĩa lifecycle (M19 đúng); nguyên nhân timeout là `POST /login` trả 500.
- `gh secret list` sau khi chuyển: 7 secret còn ở cấp repository, 3 `PROD_ADMIN_*` ở environment `production` (bằng chứng ở mục Output).

## Phát hiện và quyết định

| # | Mức độ · file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|---|---|---|
| C1 | Critical · `.github/workflows/deploy.yml:70,105,134,167` | Xoá `AUTH_SECRET` khỏi Vercel project env (giữ GitHub secret) rồi chạy workflow: `guard` ghi `ready=true` ở bước 1, bước 2 fail, nhưng job con dùng điều kiện `if:` nên vẫn chạy tiếp và deploy bản thiếu biến — đúng lỗi 500 mà PR này sửa. GitHub docs: job phụ thuộc fail vẫn bị bỏ qua **trừ khi** job dùng conditional expression. | **Accepted (sửa trong nhánh này)** — thêm `needs.guard.result == 'success'` vào cả bốn job sau `guard`. |
| I2 | Important · `.github/workflows/deploy.yml:199-214` | Sau một lần rollback, bản vừa bị gỡ vẫn `READY` và mới hơn bản tốt; `GET /v6/deployments?...&limit=1` trả bản đó, nên lần sau "rollback" lại promote bản lỗi. | **Accepted một phần (sửa trong nhánh này)** — ghi giới hạn vào `DEPLOY.md` §8.1 và thêm step `Deployment summary` in id đã bắt. **Rejected** phần đổi sang `rollbackCandidate=true`: không có token trong môi trường hiện tại để chứng minh tham số/field đó tồn tại; đổi sang tham số chưa kiểm chứng có thể làm hỏng đúng đường rollback vừa sửa. Follow-up: `fix/vercel-rollback-candidate`. |
| I3 | Important · `.github/workflows/deploy.yml:254-283` | `vercel build`/`vercel deploy` fail → deployment mới chưa lên production, `if: failure()` vẫn chạy rollback, Vercel trả 422 và `curl -f` làm step fail với lỗi gây nhiễu. | **Accepted (sửa trong nhánh này)** — thêm `id: smoke`, điều kiện `steps.vercel.outcome == 'success' && steps.smoke.outcome == 'failure'`; đọc HTTP code, coi 422 là "không cần rollback", chỉ fail với mã khác. |
| I4 | Important · `.github/workflows/deploy.yml:45-65` | `guard` chỉ đọc project env: biến team-level shared env không thấy → chặn deploy vĩnh viễn; ngược lại giá trị encrypted không trả nội dung nên không kiểm tra được độ dài ≥ 32 byte. | **Accepted phần tài liệu (sửa trong nhánh này)** — `DEPLOY.md` §3 ghi rõ phải là project scope cho target `production` và giới hạn này. **Rejected** phần gọi thêm `/v1/env`: thêm một endpoint chưa kiểm chứng trong môi trường này, và smoke production mới là nơi chứng minh biến dùng được. |
| I5 | Important · `docs/DEPLOY.md:68-70` | `PROD_ADMIN_PASSWORD` là mật khẩu ADMIN thật nhưng ở cấp repository; mọi workflow chạy code repo (kể cả `pull_request`) đọc được. | **Accepted (sửa trong nhánh này)** — chuyển `PROD_ADMIN_USERNAME/PASSWORD/NAME` sang environment `production`, xoá bản cấp repository; `gh secret list` xác nhận. |
| I6 | Important · `scripts/seed-prod-admin-lib.ts:74-98` | Username trùng tài khoản không phải ADMIN bị tự nâng quyền; deploy sau mở lại khoá có chủ đích. | **Accepted (sửa trong nhánh này)** — không sửa `locked`, dừng với lỗi khi role khác ADMIN; thêm test cho ba nhánh. |
| I7 | Important · `docs/PERFORMANCE.md:142-158` | Bảng LH12-vs-13 dựa trên `.smoke/*.json` (gitignore) và `scripts/perf-probe.mjs` (chưa commit) nên không tái lập được — đây là toàn bộ căn cứ đổi gate production. | **Accepted (sửa trong nhánh này)** — thêm mục 3.7 ghi lệnh CLI tái lập và nói rõ số của probe là ad hoc. **Rejected** phần commit `perf-probe.mjs`: script cần cài `lighthouse`/`chrome-launcher` ngoài lockfile và nằm ngoài phạm vi PR. |
| I8 | Important · `scripts/smoke-perf.ts:44` | `lighthouse@13` trôi minor; 13.x mới có thể đổi mô hình mô phỏng và fail deploy, biên an toàn chỉ 0,01. | **Accepted (sửa trong nhánh này)** — ghim `lighthouse@13.7.0`. |
| I9 | Important · `docs/HANDOVER.md:52,107`, `README.md:177`, `docs/DEPLOY.md:44` | Doc mô tả trạng thái cũ (chưa có Vercel project, `db:create-admin` là kế hoạch) và tự mâu thuẫn về vị trí secret. | **Accepted (sửa trong nhánh này)** — cập nhật cả bốn chỗ. |
| I10 | Important · `AI_LOG.md`, `docs/reviews/` | Thiếu entry `AI_LOG.md` và file review cho vòng này trước khi mở PR. | **Accepted (sửa trong nhánh này)** — chính là file này và entry `2026-12-08`. |
| M11 | Minor · `scripts/seed-prod-admin-lib.ts:16` | `new URL(...).hostname` trả `'[::1]'`, nên `'::1'` trong `localHosts` không bao giờ khớp. | **Accepted (sửa trong nhánh này)** — thêm `'[::1]'` và test. |
| M12 | Minor · `docs/DEPLOY.md:163` | Doc nói "database remote của production" nhưng hàm chỉ chặn localhost. | **Accepted (sửa trong nhánh này)** — đổi thành "chặn database local, không phân biệt production với staging". |
| M13 | Minor · `scripts/smoke-perf.ts:73-103` | `allTextContents()` không có `.catch`, và chỉ bọc bước chờ URL sau khi submit. | **Accepted (sửa trong nhánh này)** — toàn bộ hàm chẩn đoán nằm trong `try/catch`, bọc cả `goto/fill/click` và cả bước mở màn làm bài (`attempt-failure`). |
| M14 | Minor · `.github/workflows/deploy.yml:50,235,271` | `/v6/deployments`, `/v9/.../env`, `/v9/.../rollback` không còn trong OpenAPI công bố. | **Accepted phần tài liệu (sửa trong nhánh này)** — ghi chú trong `DEPLOY.md` §8.1 rằng đây là phiên bản cũ đã kiểm chứng. **Rejected** việc đổi endpoint: không có token để chạy lại phép thử 422 trên đường dẫn mới. |
| M15 | Minor · `scripts/seed-prod-admin.test.ts` | Test cũ chỉ phủ parse env; `main()` có side effect ở top-level nên không test được; chưa chứng minh `passwordHash` không bị đổi. | **Accepted (sửa trong nhánh này)** — tách `bootstrapAdmin()` sang lib, test create/đã có/đang khoá/role khác/không in mật khẩu; 18 test. |
| M16 | Minor · `scripts/seed-prod-admin-lib.ts:28` | `.toLowerCase()` trước khi validate nên `Admin` được chấp nhận dù thông báo nói "chỉ dùng chữ thường". | **Accepted (sửa trong nhánh này)** — bỏ hạ chữ thường, từ chối chữ hoa, thêm test. |
| M17 | Minor · `docs/DEPLOY.md:197`, commit message | Chép lại ngưỡng và số hiệu năng ra ngoài `PERFORMANCE.md`. | **Accepted (sửa trong nhánh này)** — `DEPLOY.md` link tới PERF-01..03; commit message bỏ số. |
| M18 | Minor · `docs/PERFORMANCE.md:75` | Câu "gate dùng LH 13" đúng cho production nhưng CI job `lighthouse` vẫn chạy `@lhci/cli` (LH 12.x) trên `/login`. | **Accepted (sửa trong nhánh này)** — ghi rõ phạm vi. |
| M19 | Minor · commit message | Câu "báo thành navigation timeout vì chờ sự kiện load" không đúng cơ chế: `toHaveURL` cũng gọi `waitForURL` với `waitUntil: 'load'`. | **Accepted (sửa trong nhánh này)** — sửa lại commit message: thay đổi chỉ để khớp helper E2E và có thông báo lỗi rõ hơn. |
| M20 | Minor · `docs/DEPLOY.md:250,255` | Doc công bố username và id của tài khoản ADMIN duy nhất trên production. | **Accepted một phần (sửa trong nhánh này)** — bỏ id khỏi `DEPLOY.md` (giữ trong `AI_LOG.md` làm bằng chứng chạy hai lần); giữ username vì tài liệu vận hành cần biết đăng nhập bằng tài khoản nào, và username không phải credential. |
| M21 | Minor · `.env.example` | Thiếu ba biến `PROD_ADMIN_*` dù doc nói file liệt kê đủ biến. | **Accepted (sửa trong nhánh này)** — thêm dạng comment kèm ghi chú script từ chối localhost. |

## Không đánh giá

- `scripts/perf-probe.mjs`, `e2e/a11y.spec.ts`, `e2e/responsive-360.spec.ts`, `docs/attempt-perf-*.md`, `docs/superpowers/*`: file chưa track, ngoài phạm vi PR, đã loại khỏi commit.
- Việc smoke seed dữ liệu tạm vào DB production: thiết kế có từ trước, không đổi trong PR này.
- Ngưỡng 0,85 với run thấp nhất 0,84: đã là quyết định có ghi trong `PERFORMANCE.md` §3.6 ("không hạ ngưỡng").
- K1-K7: không đụng payload attempt, clock, state transition hay scoring; K8 không đổi code phân quyền (chỉ tạo dữ liệu admin, đã xét ở I5/I6).
- `vercel.json`, preview deploy, branch protection: ngoài khoảng diff.

## Đối chiếu checklist với bằng chứng

| Tuyên bố | Test hoặc output | Kết quả |
|---|---|---|
| Guard fail thì không deploy | Bốn `if:` đều có `needs.guard.result == 'success'`; kiểm bằng `yaml.parse` và in điều kiện từng job | pass (xem Output, mục "workflow conditions") |
| Rollback chỉ chạy khi smoke fail sau khi deploy thành công | `if: failure() && steps.vercel.outcome == 'success' && steps.smoke.outcome == 'failure'` | pass (cùng output) |
| Bootstrap không đổi `passwordHash`, không mở khoá, không nâng quyền | `npx vitest run scripts/seed-prod-admin.test.ts` — 18 test | pass |
| Chuyển secret sang environment `production` | `gh secret list --env production` và `gh secret list` | pass (xem Output) |
| Bộ kiểm tra đầy đủ từ trạng thái sạch | `node .smoke/clean-verify.mjs` — 12/12 | xem Output |

## Output kiểm chứng

### Điều kiện job đọc từ YAML sau khi sửa

```text
guard if: github.event.workflow_run.conclusion == 'success' && github.event.workflow_run.event == 'push' && github.event.workflow_run.head_repository.full_name == github.repository && github.event.workflow_run.head_branch == 'main'
migrate-check if: needs.guard.result == 'success' && needs.guard.outputs.ready == 'true'
migrate if: needs.guard.result == 'success' && needs.guard.outputs.ready == 'true' && needs.migrate-check.outputs.pending == 'true'
bootstrap-admin if: needs.guard.result == 'success' && needs.guard.outputs.ready == 'true' && needs.migrate-check.result == 'success' && (needs.migrate.result == 'success' || needs.migrate.result == 'skipped')
deploy if: needs.guard.result == 'success' && needs.guard.outputs.ready == 'true' && needs.migrate-check.result == 'success' && (needs.migrate.result == 'success' || needs.migrate.result == 'skipped') && needs.bootstrap-admin.result == 'success'
smoke step id: Capture current production deployment -> previous, Deploy prebuilt bundle -> vercel, Production smoke (auth + perf) -> smoke
rollback if: failure() && steps.vercel.outcome == 'success' && steps.smoke.outcome == 'failure' && steps.previous.outputs.id != ''
artifact paths: ".smoke/report-*.json\n.smoke/login-failure.json\n.smoke/login-failure.png\n.smoke/attempt-failure.json\n.smoke/attempt-failure.png\n"
```

### Vị trí secret sau khi chuyển

```text
$ gh secret list --env production
PROD_ADMIN_NAME	2026-12-08T04:44:00Z
PROD_ADMIN_PASSWORD	2026-12-08T04:43:59Z
PROD_ADMIN_USERNAME	2026-12-08T04:43:58Z

$ gh secret list
AUTH_SECRET	2026-12-07T18:59:03Z
DATABASE_URL	2026-12-07T18:58:23Z
DIRECT_URL	2026-12-07T18:58:47Z
SITE_URL	2026-12-07T18:59:23Z
VERCEL_ORG_ID	2026-12-07T18:58:08Z
VERCEL_PROJECT_ID	2026-12-07T18:57:51Z
VERCEL_TOKEN	2026-12-07T18:57:29Z
```

### Bộ kiểm tra từ trạng thái sạch — commit 870fc875dc520ddeeb184416f19d27db8cfe65d3

Ghi chú: ký tự đánh dấu route động của Next (`U+0192`) trong output build đã được thay bằng `*` để `npm run check:language` sạch; bản gốc nằm trong log CI/hai terminal.

Cây làm việc đúng bằng commit (đã `git stash -u` các file chưa track), `.next` đã xoá, DB `exam_test_verify` và `exam_e2e` được tạo lại, `npm ci` từ lockfile.

```text
# Bo kiem tra tu trang thai sach (docs/CONTRIBUTING.md muc 4.1)
$ reset exam_test_verify
EXIT=0
$ npm ci: npm ci

added 598 packages, and audited 605 packages in 3m

182 packages are looking for funding
  run `npm fund` for details

1 low severity vulnerability

To address all issues, run:
  npm audit fix

Run `npm audit` for details.
npm warn deprecated eslint@9.39.5: This version is no longer supported. Please see https://eslint.org/version-support for other options.
EXIT=0
$ db:generate: npm run db:generate

> test-site@0.1.0 db:generate
> prisma generate


✔ Generated Prisma Client (7.10.1) to .\src\generated\prisma in 254ms

Loaded Prisma config from prisma.config.ts.

Prisma schema loaded from prisma\schema.prisma.
EXIT=0
$ lint: npm run lint

> test-site@0.1.0 lint
> eslint

EXIT=0
$ typecheck: npm run typecheck

> test-site@0.1.0 typecheck
> next typegen && tsc --noEmit

Generating route types...
✓ Types generated successfully
EXIT=0
$ format:check: npm run format:check

> test-site@0.1.0 format:check
> prettier --check .

Checking formatting...
All matched files use Prettier code style!
EXIT=0
$ check:language: npm run check:language

> test-site@0.1.0 check:language
> node scripts/check-language.mjs

All tracked text files use Vietnamese and English letters only.
EXIT=0
$ migrate exam_test_verify: npm run db:migrate:deploy

> test-site@0.1.0 db:migrate:deploy
> prisma migrate deploy

Datasource "db": PostgreSQL database "exam_test_verify", schema "public" at "localhost:5432"

3 migrations found in prisma/migrations

Applying migration `20261201034417_init`
Applying migration `20261201171154_attempt_review_snapshot`
Applying migration `20261203154823_attempt_clock_hard_close`

The following migration(s) have been applied:

migrations/
  └─ 20261201034417_init/
    └─ migration.sql
  └─ 20261201171154_attempt_review_snapshot/
    └─ migration.sql
  └─ 20261203154823_attempt_clock_hard_close/
    └─ migration.sql

All migrations have been successfully applied.
Loaded Prisma config from prisma.config.ts.

Prisma schema loaded from prisma\schema.prisma.
EXIT=0
$ test: npm test

> test-site@0.1.0 test
> vitest run


 RUN  v5.1.2 D:/thuc tap/test-site


 Test Files  57 passed (57)
      Tests  343 passed (343)
   Start at  11:58:45
   Duration  21.18s (setup 38%, tests 21%, environment 21%, import 13%, transform 7%, worker 1%)

    Isolate  57 workers spawned · ~872ms startup each (spawn + environment, per file)
             at least ~6.23s faster with isolate: false — reuses workers across files instead of one per file

EXIT=0
$ build: npm run build

> test-site@0.1.0 build
> prisma generate && next build


✔ Generated Prisma Client (7.10.1) to .\src\generated\prisma in 199ms

▲ Next.js 16.4.6 (Turbopack)
- Environments: .env.production, .env
✓ Running next.config.ts took 175ms
- Cache Components enabled
- Partial Prefetching enabled

  Creating an optimized production build ...
✓ Compiled successfully in 12.1s
  Running TypeScript ...
  Finished TypeScript in 8.8s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/17) ...
  Generating static pages using 7 workers (4/17) 
  Generating static pages using 7 workers (8/17) 
  Generating static pages using 7 workers (12/17) 
✓ Generating static pages using 7 workers (17/17) in 1112ms
  Finalizing page optimization ...

Route (app)
┌ ○ /
├ ○ /_not-found
├ * /admin/users
├   /admin/users/[userId]
│ └ ◐ /admin/users/[userId]
├ * /api/attempts/[attemptId]/answers
├ * /api/attempts/[attemptId]/clock
├ * /api/health
├   /attempts/[attemptId]
│ └ ◐ /attempts/[attemptId]
├   /attempts/[attemptId]/result
│ └ ◐ /attempts/[attemptId]/result
├ * /exams
├ ○ /login
├ * /results
├ * /teacher/exams
├   /teacher/exams/[examId]
│ └ ◐ /teacher/exams/[examId]
├   /teacher/exams/[examId]/results
│ └ ◐ /teacher/exams/[examId]/results
├ * /teacher/questions
├   /teacher/questions/[questionId]
│ └ ◐ /teacher/questions/[questionId]
└ * /teacher/questions/new


○  (Static)             prerendered as static content
◐  (Partial Prerender)  prerendered as static HTML with dynamic server-streamed content
*  (Dynamic)            server-rendered on demand

Loaded Prisma config from prisma.config.ts.

Prisma schema loaded from prisma\schema.prisma.
EXIT=0
$ migrate exam_e2e: npm run db:migrate:deploy

> test-site@0.1.0 db:migrate:deploy
> prisma migrate deploy

Datasource "db": PostgreSQL database "exam_e2e", schema "public" at "localhost:5432"

3 migrations found in prisma/migrations

Applying migration `20261201034417_init`
Applying migration `20261201171154_attempt_review_snapshot`
Applying migration `20261203154823_attempt_clock_hard_close`

The following migration(s) have been applied:

migrations/
  └─ 20261201034417_init/
    └─ migration.sql
  └─ 20261201171154_attempt_review_snapshot/
    └─ migration.sql
  └─ 20261203154823_attempt_clock_hard_close/
    └─ migration.sql

All migrations have been successfully applied.
Loaded Prisma config from prisma.config.ts.

Prisma schema loaded from prisma\schema.prisma.
EXIT=0
$ seed exam_e2e: npm run db:seed

> test-site@0.1.0 db:seed
> prisma db seed

Running seed command `tsx prisma/seed.ts` ...
{"users":10,"tags":3,"questions":11,"exams":6,"attempts":8,"attemptQuestions":18,"attemptOptions":48,"attemptAnswers":17,"loginAttempts":2}

The seed command has been executed.
Loaded Prisma config from prisma.config.ts.

EXIT=0
$ test:e2e: npm run test:e2e

> test-site@0.1.0 test:e2e
> playwright test


Running 88 tests using 4 workers

  ok  4 [chromium] › e2e\attempt-edge-cases.spec.ts:53:1 › đáp án ngoại tuyến sau hết giờ không được tính và UI báo rõ (20.2s)
  ok  1 [chromium] › e2e\attempt-edge-cases.spec.ts:5:1 › hai tab nộp cùng lúc: một bản ghi điểm và cùng kết quả (21.1s)
  ok  2 [chromium] › e2e\k1-answer-leak.spec.ts:219:1 › hết giờ: không marker đáp án trong phản hồi hết hạn (26.0s)
  ok  6 [chromium] › e2e\routes.spec.ts:12:3 › /exams returns 200 and shows Vietnamese content (6.3s)
  ok  7 [chromium] › e2e\routes.spec.ts:12:3 › /login returns 200 and shows Vietnamese content (1.8s)
  ok  3 [chromium] › e2e\k1-answer-leak.spec.ts:78:1 › đề còn mở: không marker đáp án trong HTML, RSC và mọi phản hồi (30.0s)
  ok  8 [chromium] › e2e\routes.spec.ts:12:3 › /teacher/questions returns 200 and shows Vietnamese content (5.5s)
  ok  9 [chromium] › e2e\routes.spec.ts:12:3 › /admin/users returns 200 and shows Vietnamese content (5.1s)
  ok 10 [chromium] › e2e\routes.spec.ts:22:1 › /attempts/unknown shows the generic 404 page (3.8s)
  ok 12 [chromium] › e2e\shared-layout.spec.ts:33:1 › /teacher/questions shows the shared teacher navigation (4.9s)
  ok 11 [chromium] › e2e\shared-layout.spec.ts:5:1 › body dùng Source Sans 3 và heading dùng Lexend (5.0s)
  ok  5 [chromium] › e2e\keyboard-attempt.spec.ts:22:1 › hoc vien co the lam bai bang ban phim (18.3s)
  ok 13 [chromium] › e2e\shared-layout.spec.ts:51:1 › /admin/users shows the shared admin navigation (5.4s)
  ok 14 [chromium] › e2e\shared-layout.spec.ts:68:1 › /teacher/exams shows matching desktop and mobile rows (5.2s)
  ok 15 [chromium] › e2e\shared-layout.spec.ts:79:1 › /admin/users shows the users table or empty state from real data (5.2s)
  ok 16 [chromium] › e2e\shared-layout.spec.ts:94:1 › /admin/users keeps the nav link active (5.6s)
  ok 17 [chromium] › e2e\shared-layout.spec.ts:102:1 › drawer closes and drops dialog semantics when the viewport reaches lg (5.7s)
  ok 19 [chromium] › e2e\shared-layout.spec.ts:140:1 › /attempts/[attemptId] navigator keeps answer status without a visual check mark (4.7s)
  ok 21 [chromium] › e2e\shared-layout.spec.ts:258:1 › /attempts/[attemptId]/result shows the locked answer screen (4.4s)
  ok 18 [chromium] › e2e\shared-layout.spec.ts:125:1 › drawer link click returns focus to the open button (6.8s)
  ok 20 [chromium] › e2e\shared-layout.spec.ts:168:1 › /attempts/[attemptId] question navigator grid fits at 1000px (6.4s)
  ok 22 [chromium] › e2e\shared-layout.spec.ts:297:1 › /attempts/[attemptId] toggles the review flag on the current question (4.5s)
  ok 23 [chromium] › e2e\shared-layout.spec.ts:325:1 › /attempts/[attemptId] desktop sidebar shows the running timer and progress (5.2s)
  ok 25 [chromium] › e2e\shared-layout.spec.ts:398:1 › /admin/users desktop uses a fixed sidebar with an active link (6.0s)
  ok 24 [chromium] › e2e\shared-layout.spec.ts:365:1 › /attempts/[attemptId] question sheet works at Pixel 7 width (6.8s)
  ok 26 [chromium] › e2e\shared-layout.spec.ts:470:1 › /admin/users mobile drawer opens, closes and restores focus (6.0s)
  ok 27 [chromium] › e2e\shared-layout.spec.ts:528:1 › /teacher/exams marks the query link active after client navigation (5.5s)
  ok 29 [chromium] › e2e\shared-layout.spec.ts:579:1 › /teacher/questions uses one uppercase h1 and a named table section with badges (5.0s)
  ok 28 [chromium] › e2e\shared-layout.spec.ts:542:1 › /admin/users uses one uppercase h1 and a named table section with badges (5.4s)
  ok 30 [chromium] › e2e\shared-layout.spec.ts:605:1 › /teacher/exams?mode=create exposes VR-06 and VR-07 input bounds (4.5s)
  ok 31 [chromium] › e2e\shared-layout.spec.ts:617:1 › /teacher/exams?mode=create keeps the title required (4.8s)
  ok 33 [chromium] › e2e\shared-layout.spec.ts:640:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (5.4s)
  ok 32 [chromium] › e2e\shared-layout.spec.ts:626:1 › /teacher/exams?mode=create rejects a duration outside 1-480 (5.9s)
  ok 34 [chromium] › e2e\shared-layout.spec.ts:654:1 › /teacher/exams?mode=create marks both time inputs invalid when one is missing (5.3s)
  ok 35 [chromium] › e2e\shared-layout.spec.ts:676:1 › /teacher/exams?mode=create rejects closesAt not after opensAt (3.9s)
  ok 37 [chromium] › e2e\shared-layout.spec.ts:706:1 › /admin/users switches between mobile cards and desktop table at md (5.8s)
  ok 38 [chromium] › e2e\shared-layout.spec.ts:721:1 › /teacher/exams?mode=create keeps question checkboxes centered and unshrunk (5.0s)
  ok 36 [chromium] › e2e\shared-layout.spec.ts:689:1 › /teacher/exams?mode=create accepts a past opensAt with a later closesAt (6.7s)
  ok 39 [chromium] › e2e\student-attempt.spec.ts:9:1 › học viên bắt đầu, trả lời, nộp bài và thấy kết quả thật (11.1s)
  ok 40 [chromium] › e2e\student-attempt.spec.ts:36:1 › tải lại trang giữ nguyên đáp án đã lưu (6.9s)
  ok 42 [chromium] › e2e\student-attempt.spec.ts:109:1 › hết giờ thì chuyển sang trang kết quả (7.1s)
  ok 43 [chromium] › e2e\teacher-questions.spec.ts:103:1 › teacher thấy danh sách câu hỏi thật từ seed (3.6s)
  ok 44 [chromium] › e2e\teacher-questions.spec.ts:114:1 › teacher mở câu hỏi, sửa và lưu thật vào máy chủ (6.2s)
  ok 45 [pixel7] › e2e\attempt-edge-cases.spec.ts:5:1 › hai tab nộp cùng lúc: một bản ghi điểm và cùng kết quả (5.6s)
  ok 46 [pixel7] › e2e\attempt-edge-cases.spec.ts:53:1 › đáp án ngoại tuyến sau hết giờ không được tính và UI báo rõ (4.2s)
  ok 41 [chromium] › e2e\student-attempt.spec.ts:55:1 › đáp án chọn ngoại tuyến được đẩy lên khi có mạng lại (25.9s)
  ok 47 [pixel7] › e2e\k1-answer-leak.spec.ts:219:1 › hết giờ: không marker đáp án trong phản hồi hết hạn (9.9s)
  ok 50 [pixel7] › e2e\routes.spec.ts:12:3 › /login returns 200 and shows Vietnamese content (860ms)
  ok 49 [pixel7] › e2e\k1-answer-leak.spec.ts:78:1 › đề còn mở: không marker đáp án trong HTML, RSC và mọi phản hồi (10.9s)
  ok 51 [pixel7] › e2e\routes.spec.ts:12:3 › /teacher/questions returns 200 and shows Vietnamese content (3.0s)
  ok 52 [pixel7] › e2e\routes.spec.ts:12:3 › /admin/users returns 200 and shows Vietnamese content (4.2s)
  ok 53 [pixel7] › e2e\routes.spec.ts:22:1 › /attempts/unknown shows the generic 404 page (4.1s)
  ok 54 [pixel7] › e2e\routes.spec.ts:12:3 › /exams returns 200 and shows Vietnamese content (3.8s)
  ok 55 [pixel7] › e2e\shared-layout.spec.ts:5:1 › body dùng Source Sans 3 và heading dùng Lexend (4.6s)
  ok 56 [pixel7] › e2e\shared-layout.spec.ts:33:1 › /teacher/questions shows the shared teacher navigation (4.9s)
  ok 57 [pixel7] › e2e\shared-layout.spec.ts:51:1 › /admin/users shows the shared admin navigation (5.2s)
  ok 58 [pixel7] › e2e\shared-layout.spec.ts:68:1 › /teacher/exams shows matching desktop and mobile rows (3.1s)
  ok 59 [pixel7] › e2e\shared-layout.spec.ts:79:1 › /admin/users shows the users table or empty state from real data (4.1s)
  ok 48 [pixel7] › e2e\keyboard-attempt.spec.ts:22:1 › hoc vien co the lam bai bang ban phim (27.7s)
  ok 60 [pixel7] › e2e\shared-layout.spec.ts:94:1 › /admin/users keeps the nav link active (3.5s)
  ok 61 [pixel7] › e2e\shared-layout.spec.ts:102:1 › drawer closes and drops dialog semantics when the viewport reaches lg (3.8s)
  ok 64 [pixel7] › e2e\shared-layout.spec.ts:168:1 › /attempts/[attemptId] question navigator grid fits at 1000px (3.3s)
  ok 62 [pixel7] › e2e\shared-layout.spec.ts:125:1 › drawer link click returns focus to the open button (4.5s)
  ok 63 [pixel7] › e2e\shared-layout.spec.ts:140:1 › /attempts/[attemptId] navigator keeps answer status without a visual check mark (4.5s)
  ok 65 [pixel7] › e2e\shared-layout.spec.ts:258:1 › /attempts/[attemptId]/result shows the locked answer screen (3.3s)
  ok 66 [pixel7] › e2e\shared-layout.spec.ts:297:1 › /attempts/[attemptId] toggles the review flag on the current question (3.5s)
  ok 67 [pixel7] › e2e\shared-layout.spec.ts:325:1 › /attempts/[attemptId] desktop sidebar shows the running timer and progress (3.9s)
  ok 68 [pixel7] › e2e\shared-layout.spec.ts:365:1 › /attempts/[attemptId] question sheet works at Pixel 7 width (4.4s)
  ok 69 [pixel7] › e2e\shared-layout.spec.ts:398:1 › /admin/users desktop uses a fixed sidebar with an active link (3.9s)
  ok 73 [pixel7] › e2e\shared-layout.spec.ts:579:1 › /teacher/questions uses one uppercase h1 and a named table section with badges (3.2s)
  ok 70 [pixel7] › e2e\shared-layout.spec.ts:470:1 › /admin/users mobile drawer opens, closes and restores focus (4.9s)
  ok 71 [pixel7] › e2e\shared-layout.spec.ts:528:1 › /teacher/exams marks the query link active after client navigation (4.5s)
  ok 72 [pixel7] › e2e\shared-layout.spec.ts:542:1 › /admin/users uses one uppercase h1 and a named table section with badges (3.5s)
  ok 75 [pixel7] › e2e\shared-layout.spec.ts:626:1 › /teacher/exams?mode=create rejects a duration outside 1-480 (3.8s)
  ok 74 [pixel7] › e2e\shared-layout.spec.ts:605:1 › /teacher/exams?mode=create exposes VR-06 and VR-07 input bounds (4.2s)
  ok 76 [pixel7] › e2e\shared-layout.spec.ts:617:1 › /teacher/exams?mode=create keeps the title required (4.2s)
  ok 77 [pixel7] › e2e\shared-layout.spec.ts:640:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (4.5s)
  ok 79 [pixel7] › e2e\shared-layout.spec.ts:676:1 › /teacher/exams?mode=create rejects closesAt not after opensAt (4.0s)
  ok 78 [pixel7] › e2e\shared-layout.spec.ts:654:1 › /teacher/exams?mode=create marks both time inputs invalid when one is missing (4.4s)
  ok 80 [pixel7] › e2e\shared-layout.spec.ts:689:1 › /teacher/exams?mode=create accepts a past opensAt with a later closesAt (4.5s)
  ok 81 [pixel7] › e2e\shared-layout.spec.ts:706:1 › /admin/users switches between mobile cards and desktop table at md (4.6s)
  ok 82 [pixel7] › e2e\shared-layout.spec.ts:721:1 › /teacher/exams?mode=create keeps question checkboxes centered and unshrunk (4.0s)
  ok 84 [pixel7] › e2e\student-attempt.spec.ts:36:1 › tải lại trang giữ nguyên đáp án đã lưu (5.0s)
  ok 85 [pixel7] › e2e\student-attempt.spec.ts:55:1 › đáp án chọn ngoại tuyến được đẩy lên khi có mạng lại (5.4s)
  ok 87 [pixel7] › e2e\teacher-questions.spec.ts:103:1 › teacher thấy danh sách câu hỏi thật từ seed (2.5s)
  ok 83 [pixel7] › e2e\student-attempt.spec.ts:9:1 › học viên bắt đầu, trả lời, nộp bài và thấy kết quả thật (8.2s)
  ok 88 [pixel7] › e2e\teacher-questions.spec.ts:114:1 › teacher mở câu hỏi, sửa và lưu thật vào máy chủ (3.3s)
  ok 86 [pixel7] › e2e\student-attempt.spec.ts:109:1 › hết giờ thì chuyển sang trang kết quả (6.6s)

  88 passed (2.6m)
(node:10256) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:18628) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:5224) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:4004) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:17756) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:8208) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:6380) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:372) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
EXIT=0

SUMMARY
PASS EXIT=0 npm ci
PASS EXIT=0 db:generate
PASS EXIT=0 lint
PASS EXIT=0 typecheck
PASS EXIT=0 format:check
PASS EXIT=0 check:language
PASS EXIT=0 migrate exam_test_verify
PASS EXIT=0 test
PASS EXIT=0 build
PASS EXIT=0 migrate exam_e2e
PASS EXIT=0 seed exam_e2e
PASS EXIT=0 test:e2e
TOTAL 12/12 passed
```
