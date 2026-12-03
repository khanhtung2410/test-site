# Code review — full check and status update (2026-12-03)

- **Skill:** verification-before-completion
- **Phạm vi:** toàn bộ check set, schema Prisma, migration, seed, attempt service và integration test trên `feature/exam-attempt-clock`.
- **Base:** `45812003089115f8e3feb8cc5e1f356be9720461` (origin/main) | **Head:** `832e5c8998a3f024b4c4f3d23374b7347fbfbcb5`
- **Prompt nguyên văn:** xem `AI_LOG.md` mục `2026-12-03 — Full check va cap nhat documentation`.

## Phương pháp

Tự review theo skill `verification-before-completion`, load bằng id trước khi chạy lệnh. Đọc lại source thật của `prisma/schema.prisma`, `prisma/seed.ts`, migration `20261203154823`, `src/features/attempts/lib/attempt-service.ts` và hai integration test. Chạy lại từng lệnh bằng Node `spawnSync` với `encoding: utf8`, `NO_COLOR=1`, ghi stdout/stderr và `EXIT=` vào tệp; không dùng PowerShell redirection. Tái hiện từng phát hiện bằng đúng lệnh được ghi ở cột "Cách tái hiện".

## Phát hiện và quyết định

| # | Mức độ · file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|---|---|---|
| 1 | Critical · `prisma/schema.prisma:42,156` (trước sửa) | `npm run db:generate` trả P1012: hai trường quan hệ vẫn trỏ tới `AttemptTimeAdjustment` sau khi model bị xoá. Client cũ sinh trước đó che giấu lỗi; typecheck vẫn xanh. | **Accepted (sửa trong commit `832e5c8`)** — xoá hai trường quan hệ. |
| 2 | Critical · `src/features/attempts/lib/attempt-service.ts:116` (trước sửa) | `expireDueAttemptsForStudent` nhận `now` nhưng dùng `clock_timestamp()` và nối chuỗi SQL. Test `does not expire...` trả `EXPIRED` thay vì `IN_PROGRESS`; `studentId` có thể tiêm SQL. | **Accepted (sửa trong commit `832e5c8`)** — dùng `$executeRaw` tham số hoá và so sánh với `now`. |
| 3 | Important · `prisma/migrations/20261203154823_attempt_clock_hard_close/migration.sql:23` | Migration tạo bảng `AttemptTimeAdjustment` không còn trong schema; DB migrate sạch sinh ra bảng dư và Prisma báo drift. | **Accepted (sửa trong commit `832e5c8`)** — bỏ khối CREATE TABLE/INDEX/FK khỏi migration chưa merge. |
| 4 | Important · `prisma/seed.ts:681` (trước sửa) | `npm run db:seed` trả 23514: bản ghi `EXPIRED` có `submittedAt = null`, vi phạm `attempt_state_chk`. | **Accepted (sửa trong commit `832e5c8`)** — đặt `submittedAt = expiresAt` cho bản ghi hết hạn. |
| 5 | Important · `attempt-service.integration.test.ts:195,197,216` (trước sửa) | Hai fixture có cùng `expiresAt = 10:25`; test đầu dùng `now = 10:30` khoá cả hai, test sau kỳ vọng `IN_PROGRESS` nhưng nhận `EXPIRED`. | **Accepted (sửa trong commit `832e5c8`)** — fixture không hết hạn dùng `expiresAt = 10:35` và đổi tên test cho đúng tham số `now`. |
| 6 | Minor · `attempt-service.integration.test.ts:173` (trước sửa) | `npm run lint` EXIT=1 tại `getPrisma() as any`. | **Accepted (sửa trong commit `832e5c8`)** — gọi trong `$transaction` để có `Prisma.TransactionClient` thật. |
| 7 | Minor · `prisma/seed.ts`, `attempt-service.ts`, `attempt-time.ts`, 3 file test | `npm run format:check` EXIT=1, 6 file chưa format. | **Accepted (sửa trong commit `832e5c8`)** — chạy `npm run format`, check lại EXIT=0. |
| 8 | Important · E2E chromium desktop | `npx playwright test --workers=2`: 55 pass, 13 fail, tất cả ở project `[chromium]`; hầu hết `Test timeout of 30000ms exceeded`, một ca chuyển về `/login`. Các test giống hệt ở `[pixel7]` pass trong 3–12 giây. | **Accepted (lên lịch nhánh `fix/e2e-chromium-timeouts`)** — chưa sửa trong PR này; cần tách nguyên nhân timeout desktop và đăng nhập admin. Không được báo E2E đạt. |
| 9 | Minor · môi trường | `npm ci` treo ở bước reify trên máy này (đã thử offline và `--ignore-scripts`), để lại `node_modules/.bin` rỗng. | **Rejected** — lỗi môi trường Windows, không phải defect của repo; khôi phục bằng `npm install --offline --ignore-scripts` rồi `npm run db:generate`, ghi rõ trong giới hạn. |

## Không đánh giá

- K1–K8 nghiệm thu đầy đủ: chỉ kiểm tra check set và các phát hiện ở trên; chưa có E2E quét RSC payload hay test authorised trực tiếp trong PR này.
- Hiệu năng: số liệu chỉ nằm ở `PERFORMANCE.md`; không đo lại Lighthouse.
- Deploy production: không có secret và project Vercel; không chạy.

## Đối chiếu checklist với bằng chứng

| Tuyên bố | Test hoặc output | Kết quả |
|---|---|---|
| Lint sạch | `npm run lint` EXIT=0, không còn error | đạt/pass |
| Typecheck từ route types | `npm run typecheck` EXIT=0 | đạt/pass |
| Unit + integration test | `npm test` EXIT=0, 35 file / 183 test | đạt/pass |
| Format | `npm run format:check` EXIT=0 | đạt/pass |
| Ngôn ngữ | `npm run check:language` EXIT=0 | đạt/pass |
| Build production | `npm run build` EXIT=0 | đạt/pass |
| Migration và seed DB thật | `db:migrate:deploy` + `db:seed` trên `exam_e2e` EXIT=0 | đạt/pass |
| E2E | `npx playwright test --workers=2` EXIT=1, 55 pass / 13 fail | **không đạt**, xem phát hiện 8 |
| `npm ci` từ lockfile | treo, bị timeout | **chưa kiểm chứng**, xem phát hiện 9 |

## Output kiểm chứng

Dưới đây là output đầy đủ của các lệnh chạy sau commit `832e5c8`, ghi bằng Node `spawnSync` UTF-8 với `NO_COLOR=1`.

### npm run lint

```
COMMAND: npm run lint
EXIT=0

--- STDOUT ---

> test-site@0.1.0 lint
> eslint

--- STDERR ---
```

### npm run typecheck

```
COMMAND: npm run typecheck
EXIT=0

--- STDOUT ---

> test-site@0.1.0 typecheck
> next typegen && tsc --noEmit

Generating route types...
✓ Types generated successfully

--- STDERR ---
```

### npm test

```
COMMAND: npm test
EXIT=0

--- STDOUT ---

> test-site@0.1.0 test
> vitest run


 RUN  v5.1.2 D:/thuc tap/test-site


 Test Files  35 passed (35)
      Tests  183 passed (183)
   Start at  21:39:11
   Duration  27.55s (setup 64%, environment 17%, tests 12%, import 5%, transform 3%, worker 1%)

    Isolate  35 workers spawned · ~2.04s startup each (spawn + environment, per file)
             at least ~8.15s faster with isolate: false — reuses workers across files instead of one per file


--- STDERR ---
```

### npm run format:check

```
COMMAND: npm run format:check
EXIT=0

--- STDOUT ---

> test-site@0.1.0 format:check
> prettier --check .

Checking formatting...
All matched files use Prettier code style!

--- STDERR ---
```

### npm run check:language

```
COMMAND: npm run check:language
EXIT=0

--- STDOUT ---

> test-site@0.1.0 check:language
> node scripts/check-language.mjs

All tracked text files use Vietnamese and English letters only.

--- STDERR ---
```

### npm run build

```
COMMAND: npm run build
EXIT=0

--- STDOUT ---

> test-site@0.1.0 build
> next build

▲ Next.js 16.4.6 (Turbopack)
- Environments: .env
✓ Running next.config.ts took 1014ms
- Cache Components enabled
- Partial Prefetching enabled

  Creating an optimized production build ...
✓ Compiled successfully in 90s
  Running TypeScript ...
✓ Finished writing to filesystem cache in 13.1s
  Finished TypeScript in 75s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/17) ...
  Generating static pages using 7 workers (4/17)
  Generating static pages using 7 workers (8/17)
  Generating static pages using 7 workers (12/17)
✓ Generating static pages using 7 workers (17/17) in 6.8s
  Finalizing page optimization ...

Route (app)
┌ ○ /
├ ○ /_not-found
├ F /admin/users
├   /admin/users/[userId]
│ └ ◐ /admin/users/[userId]
├ F /api/health
├   /attempts/[attemptId]
│ └ ◐ /attempts/[attemptId]
├   /attempts/[attemptId]/result
│ └ ◐ /attempts/[attemptId]/result
├ F /exams
├ ○ /login
├ F /results
├ F /teacher/exams
├   /teacher/exams/[examId]
│ └ ◐ /teacher/exams/[examId]
├   /teacher/exams/[examId]/results
│ └ ◐ /teacher/exams/[examId]/results
├ F /teacher/questions
├   /teacher/questions/[questionId]
│ └ ◐ /teacher/questions/[questionId]
└ F /teacher/questions/new

○  (Static)             prerendered as static content
◐  (Partial Prerender)  prerendered as static HTML with dynamic server-streamed content
F  (Dynamic)            server-rendered on demand

--- STDERR ---
```

### E2E (chi tiết 13 ca fail)

```
COMMAND: npx playwright test --workers=2
EXIT=1
SIGNAL=
ERR=
Running 68 tests using 2 workers
  ok  2 [chromium] › e2e\routes.spec.ts:12:3 › /login returns 200 and shows Vietnamese content (15.6s)
  ok  1 [chromium] › e2e\routes.spec.ts:12:3 › /exams returns 200 and shows Vietnamese content (29.5s)
  ok  3 [chromium] › e2e\routes.spec.ts:12:3 › /teacher/questions returns 200 and shows Vietnamese content (19.2s)
  ok  4 [chromium] › e2e\routes.spec.ts:12:3 › /admin/users returns 200 and shows Vietnamese content (26.2s)
  ok  5 [chromium] › e2e\routes.spec.ts:22:1 › /attempts/unknown shows the generic 404 page (28.1s)
  ok  6 [chromium] › e2e\shared-layout.spec.ts:4:1 › body dùng Source Sans 3 và heading dùng Lexend (22.7s)
  x   8 [chromium] › e2e\shared-layout.spec.ts:50:1 › /admin/users shows the shared admin navigation (34.5s)
  x   7 [chromium] › e2e\shared-layout.spec.ts:32:1 › /teacher/questions shows the shared teacher navigation (46.1s)
  ok 10 [chromium] › e2e\shared-layout.spec.ts:78:1 › /admin/users?state=empty shows the empty status (18.4s)
  ok  9 [chromium] › e2e\shared-layout.spec.ts:67:1 › /teacher/exams shows matching desktop and mobile rows (19.3s)
  x  12 [chromium] › e2e\shared-layout.spec.ts:102:1 › /admin/users?state=empty keeps the query-less nav link active (46.1s)
  x  11 [chromium] › e2e\shared-layout.spec.ts:90:1 › /admin/users?state=error shows the error alert (45.8s)
  x  13 [chromium] › e2e\shared-layout.spec.ts:137:1 › drawer link click returns focus to the open button (39.7s)
  x  14 [chromium] › e2e\shared-layout.spec.ts:114:1 › drawer closes and drops dialog semantics when the viewport reaches lg (40.4s)
  ok 16 [chromium] › e2e\shared-layout.spec.ts:152:1 › /attempts/a-1 navigator keeps answer status without a visual check mark (26.1s)
  ok 15 [chromium] › e2e\shared-layout.spec.ts:172:1 › /attempts/e-1 question navigator grid fits at 1000px (27.0s)
  ok 18 [chromium] › e2e\shared-layout.spec.ts:276:1 › /attempts/e-1 toggles the review flag on the current question (19.7s)
  ok 17 [chromium] › e2e\shared-layout.spec.ts:253:1 › /attempts/a-1/result?state=locked shows the locked answer screen (21.8s)
  ok 19 [chromium] › e2e\shared-layout.spec.ts:300:1 › /attempts/e-1 desktop sidebar matches the D2 attempt mockup (14.1s)
  ok 20 [chromium] › e2e\shared-layout.spec.ts:329:1 › /attempts/e-1 question sheet works at Pixel 7 width (22.3s)
  x  21 [chromium] › e2e\shared-layout.spec.ts:357:1 › /admin/users desktop uses a fixed sidebar with an active link (35.0s)
  x  22 [chromium] › e2e\shared-layout.spec.ts:429:1 › /admin/users mobile drawer opens, closes and restores focus (32.0s)
  x  23 [chromium] › e2e\shared-layout.spec.ts:487:1 › /teacher/exams marks the query link active after client navigation (39.6s)
  x  24 [chromium] › e2e\shared-layout.spec.ts:501:1 › /admin/users uses one uppercase h1 and a named table section with badges (37.6s)
  ok 26 [chromium] › e2e\shared-layout.spec.ts:568:1 › /teacher/exams?mode=create exposes VR-06 and VR-07 input bounds (26.8s)
  x  25 [chromium] › e2e\shared-layout.spec.ts:538:1 › /teacher/questions uses one uppercase h1 and a named table section with badges (42.8s)
  ok 27 [chromium] › e2e\shared-layout.spec.ts:580:1 › /teacher/exams?mode=create keeps the title required (23.6s)
  x  28 [chromium] › e2e\shared-layout.spec.ts:603:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (32.0s)
  ok 29 [chromium] › e2e\shared-layout.spec.ts:589:1 › /teacher/exams?mode=create rejects a duration outside 1-480 (26.1s)
  ok 30 [chromium] › e2e\shared-layout.spec.ts:639:1 › /teacher/exams?mode=create rejects closesAt not after opensAt (26.9s)
  x  31 [chromium] › e2e\shared-layout.spec.ts:617:1 › /teacher/exams?mode=create marks both time inputs invalid when one is missing (33.4s)
  ok 32 [chromium] › e2e\shared-layout.spec.ts:652:1 › /teacher/exams?mode=create accepts a past opensAt with a later closesAt (16.6s)
  ok 33 [chromium] › e2e\shared-layout.spec.ts:684:1 › /teacher/exams?mode=create keeps question checkboxes centered and unshrunk (4.9s)
  ok 34 [chromium] › e2e\shared-layout.spec.ts:669:1 › /admin/users switches between mobile cards and desktop table at md (4.4s)
  ok 36 [pixel7] › e2e\routes.spec.ts:12:3 › /login returns 200 and shows Vietnamese content (3.1s)
  ok 35 [pixel7] › e2e\routes.spec.ts:12:3 › /exams returns 200 and shows Vietnamese content (6.0s)
  ok 37 [pixel7] › e2e\routes.spec.ts:12:3 › /teacher/questions returns 200 and shows Vietnamese content (5.6s)
  ok 38 [pixel7] › e2e\routes.spec.ts:12:3 › /admin/users returns 200 and shows Vietnamese content (4.3s)
  ok 39 [pixel7] › e2e\routes.spec.ts:22:1 › /attempts/unknown shows the generic 404 page (4.5s)
  ok 40 [pixel7] › e2e\shared-layout.spec.ts:4:1 › body dùng Source Sans 3 và heading dùng Lexend (4.2s)
  ok 42 [pixel7] › e2e\shared-layout.spec.ts:32:1 › /teacher/questions shows the shared teacher navigation (6.2s)
  ok 41 [pixel7] › e2e\shared-layout.spec.ts:50:1 › /admin/users shows the shared admin navigation (6.3s)
  ok 43 [pixel7] › e2e\shared-layout.spec.ts:67:1 › /teacher/exams shows matching desktop and mobile rows (3.6s)
  ok 44 [pixel7] › e2e\shared-layout.spec.ts:78:1 › /admin/users?state=empty shows the empty status (3.8s)
  ok 45 [pixel7] › e2e\shared-layout.spec.ts:90:1 › /admin/users?state=error shows the error alert (2.8s)
  ok 46 [pixel7] › e2e\shared-layout.spec.ts:102:1 › /admin/users?state=empty keeps the query-less nav link active (3.1s)
  ok 47 [pixel7] › e2e\shared-layout.spec.ts:114:1 › drawer closes and drops dialog semantics when the viewport reaches lg (7.4s)
  ok 48 [pixel7] › e2e\shared-layout.spec.ts:137:1 › drawer link click returns focus to the open button (7.4s)
  ok 49 [pixel7] › e2e\shared-layout.spec.ts:152:1 › /attempts/a-1 navigator keeps answer status without a visual check mark (4.5s)
  ok 50 [pixel7] › e2e\shared-layout.spec.ts:172:1 › /attempts/e-1 question navigator grid fits at 1000px (4.9s)
  ok 51 [pixel7] › e2e\shared-layout.spec.ts:253:1 › /attempts/a-1/result?state=locked shows the locked answer screen (12.3s)
  ok 52 [pixel7] › e2e\shared-layout.spec.ts:276:1 › /attempts/e-1 toggles the review flag on the current question (12.4s)
  ok 54 [pixel7] › e2e\shared-layout.spec.ts:329:1 › /attempts/e-1 question sheet works at Pixel 7 width (4.2s)
  ok 53 [pixel7] › e2e\shared-layout.spec.ts:300:1 › /attempts/e-1 desktop sidebar matches the D2 attempt mockup (5.1s)
  ok 55 [pixel7] › e2e\shared-layout.spec.ts:357:1 › /admin/users desktop uses a fixed sidebar with an active link (4.1s)
  ok 56 [pixel7] › e2e\shared-layout.spec.ts:429:1 › /admin/users mobile drawer opens, closes and restores focus (4.6s)
  ok 57 [pixel7] › e2e\shared-layout.spec.ts:487:1 › /teacher/exams marks the query link active after client navigation (3.6s)
  ok 58 [pixel7] › e2e\shared-layout.spec.ts:501:1 › /admin/users uses one uppercase h1 and a named table section with badges (3.0s)
  ok 60 [pixel7] › e2e\shared-layout.spec.ts:568:1 › /teacher/exams?mode=create exposes VR-06 and VR-07 input bounds (3.9s)
  ok 59 [pixel7] › e2e\shared-layout.spec.ts:538:1 › /teacher/questions uses one uppercase h1 and a named table section with badges (4.1s)
  ok 61 [pixel7] › e2e\shared-layout.spec.ts:580:1 › /teacher/exams?mode=create keeps the title required (3.8s)
  ok 62 [pixel7] › e2e\shared-layout.spec.ts:589:1 › /teacher/exams?mode=create rejects a duration outside 1-480 (4.7s)
  ok 63 [pixel7] › e2e\shared-layout.spec.ts:603:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (4.6s)
  ok 64 [pixel7] › e2e\shared-layout.spec.ts:617:1 › /teacher/exams?mode=create marks both time inputs invalid when one is missing (4.3s)
  ok 66 [pixel7] › e2e\shared-layout.spec.ts:652:1 › /teacher/exams?mode=create accepts a past opensAt with a later closesAt (4.9s)
  ok 65 [pixel7] › e2e\shared-layout.spec.ts:639:1 › /teacher/exams?mode=create rejects closesAt not after opensAt (5.5s)
  ok 67 [pixel7] › e2e\shared-layout.spec.ts:669:1 › /admin/users switches between mobile cards and desktop table at md (6.0s)
  ok 68 [pixel7] › e2e\shared-layout.spec.ts:684:1 › /teacher/exams?mode=create keeps question checkboxes centered and unshrunk (6.6s)

  13 failed
    [chromium] › e2e\shared-layout.spec.ts:32:1 › /teacher/questions shows the shared teacher navigation
    [chromium] › e2e\shared-layout.spec.ts:50:1 › /admin/users shows the shared admin navigation
    [chromium] › e2e\shared-layout.spec.ts:90:1 › /admin/users?state=error shows the error alert
    [chromium] › e2e\shared-layout.spec.ts:102:1 › /admin/users?state=empty keeps the query-less nav link active
    [chromium] › e2e\shared-layout.spec.ts:114:1 › drawer closes and drops dialog semantics when the viewport reaches lg
    [chromium] › e2e\shared-layout.spec.ts:137:1 › drawer link click returns focus to the open button
    [chromium] › e2e\shared-layout.spec.ts:357:1 › /admin/users desktop uses a fixed sidebar with an active link
    [chromium] › e2e\shared-layout.spec.ts:429:1 › /admin/users mobile drawer opens, closes and restores focus
    [chromium] › e2e\shared-layout.spec.ts:487:1 › /teacher/exams marks the query link active after client navigation
    [chromium] › e2e\shared-layout.spec.ts:501:1 › /admin/users uses one uppercase h1 and a named table section with badges
    [chromium] › e2e\shared-layout.spec.ts:538:1 › /teacher/questions uses one uppercase h1 and a named table section with badges
    [chromium] › e2e\shared-layout.spec.ts:603:1 › /teacher/exams?mode=create rejects attempts outside 1-10
    [chromium] › e2e\shared-layout.spec.ts:617:1 › /teacher/exams?mode=create marks both time inputs invalid when one is missing
  55 passed (11.0m)
```

## Giới hạn

- `npm ci` không hoàn tất trên máy này; trạng thái sạch đạt được bằng `rm -rf .next`, `npm install --offline --ignore-scripts` và `npm run db:generate`, không phải cài lại từ lockfile. Không khẳng định clone mới pass từ `npm ci`.
- E2E chạy với server dựng thủ công từ production build, 2 worker, `DATABASE_URL` tới `exam_e2e` và `AUTH_SECRET` tạm; chạy 4 worker như cấu hình mặc định bị timeout hàng loạt. Không có bằng chứng CI xanh cho commit `832e5c8`.
- Chưa kiểm chứng K1–K8 bằng acceptance test; chưa chạy Lighthouse, axe hay video demo.
- Bản ghi E2E ở trên là tóm tắt dạng list reporter của 68 test; trace và error-context nằm trong `test-results/` tại máy chạy, không đính kèm file zip.

Link entry AI_LOG: `AI_LOG.md` mục `2026-12-03 — Full check va cap nhat documentation`.
