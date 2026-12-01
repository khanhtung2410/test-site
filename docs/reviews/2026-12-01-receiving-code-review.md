# Code review — Constants and Prisma foundation (2026-12-01)

- **Skill:** `receiving-code-review` was requested but is unavailable in this runtime; source was reviewed manually.
- **Scope:** Findings in the supplied review for the constants and Prisma changes.
- **Base:** `4b38c2deba35aaa925a639d6d8b4e70f3c48dbf2` | **Head:** `d06de4ee49be8cf41a32c586d17fdc76d759c35e`
- **Prompt nguyên văn:** xem entry ngày 2026-12-01 trong `AI_LOG.md`.

## Phương pháp

Đọc báo cáo review, các phần liên quan trong `review.diff`, rồi đọc lại source thật gồm `db.ts`, route health, seed, schema, migration, scripts và constants. Tạo test đỏ cho import route khi thiếu `DATABASE_URL`, sau đó xác nhận test xanh. Không sửa schema hoặc migration trong lượt này vì review đề xuất tách phần đó thành migration tiếp theo.

## Phát hiện và quyết định

| # | Mức độ · file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|---|---|---|
| I1 | Important · `src/features/shared/db.ts:13` | Bỏ `DATABASE_URL`, import `/api/health`; bản cũ ném lỗi lúc import trước khi handler vào `try`, nên không trả JSON 503. | **Accepted** — chuyển tạo client vào `getPrisma()`; handler gọi getter trong `try`. Sửa trong commit `d06de4e` của PR #21. |
| I2 | Important · `prisma/seed.ts:13` | Để `NODE_ENV` trống và đặt URL tới host từ xa; guard cũ cho chạy seed với dữ liệu demo. | **Accepted** — ngoài guard `NODE_ENV`, chỉ cho phép PostgreSQL trên loopback và database `exam_dev`, `exam_test`, `exam_e2e`; có test cho host từ xa và tên DB không hợp lệ. Sửa trong commit `d06de4e` của PR #21. |
| I3 | Important · `prisma/schema.prisma:190-200` | Tạo Attempt A và B, rồi tạo answer với `attemptId` A và question thuộc B; các FK đơn lẻ vẫn hợp lệ. | **Accepted** — lên lịch composite FK cùng CHECK constraints trong nhánh `fix/prisma-integrity-follow-up`; cần migration SQL mới và kiểm tra trên PostgreSQL. |
| I4 | Important · `prisma/schema.prisma:66,104-107,136-142,163` | Ghi `points <= 0`, `maxAttempts < 1`, thời lượng không dương, khoảng mở/đóng sai, hạn trước lúc bắt đầu, điểm ngoài giới hạn hoặc lượt nhỏ hơn 1. | **Accepted** — lên lịch CHECK constraints trong `fix/prisma-integrity-follow-up`. |
| I5 | Important · `prisma/schema.prisma:129` | Đổi chỗ hai `sortOrder` bằng hai UPDATE riêng; unique `(examId, sortOrder)` không deferrable làm UPDATE đầu thất bại. | **Accepted** — ghi nhận ở follow-up `fix/prisma-integrity-follow-up`; tầng service phải reorder theo cách tránh va chạm. |
| M1 | Minor · `prisma/schema.prisma:80-95,120-126` | Xóa parent hoặc truy vấn theo `QuestionOption.questionId`, `QuestionTag.tagId`, `ExamQuestion.questionId`; FK không tự tạo index ở PostgreSQL. | **Accepted** — thêm FK indexes cùng migration follow-up `fix/prisma-integrity-follow-up`. |
| M2 | Minor · `src/constants/roles.ts:23`, `src/constants/statuses.ts:105`, `src/app/(teacher)/teacher/exams/[examId]/page.tsx:42` | Truyền runtime value ngoài union; role getter có thể lỗi và map loại câu trực tiếp có thể render `undefined`. | **Accepted** — lên lịch guard/fallback thống nhất trong `fix/prisma-review-minors`. |
| M3 | Minor · `src/app/(teacher)/teacher/exams/[examId]/page.tsx:42`, `src/app/(teacher)/teacher/exams/[examId]/results/page.tsx:20` | Xem chi tiết đề/câu và kết quả có nhãn loại câu tiếng Việt, trạng thái lượt đang làm thay cho chuỗi cũ. | **Accepted** — ghi rõ hai thay đổi hiển thị có chủ đích trong phần How của mô tả PR #21. |
| M4 | Minor · `scripts/create-databases.mjs:13`, `scripts/migrate-extra-databases.mjs:15` | Dùng URL có `?sslmode=require`; script xóa query trước khi kết nối. Script tạo DB cũng chưa chặn URL production. | **Accepted** — giữ query params và thêm guard ở follow-up `fix/prisma-review-minors`. |
| M5 | Minor · `prisma/seed.ts:23,63,143` | Tạo `admin`/`SQL` trước bằng ID khác rồi chạy seed; upsert theo ID có thể va chạm unique. Các `update: {}` không sửa drift; ngày đóng demo cố định. | **Accepted** — lên lịch xử lý idempotency, repair drift và ngày đóng trong `fix/prisma-review-minors`; không đổi dữ liệu seed trong lượt guard an toàn này. |
| M6 | Minor · `src/constants/schema.test.ts:15,32` | Đổi thứ tự enum làm test fail dù tập giá trị không đổi; thêm model khiến assertion số lượng fail nhưng không chứng minh schema/migration đồng bộ. | **Accepted** — thay bằng so sánh tập enum và kiểm tra migration drift trong `fix/prisma-review-minors`. |
| M7 | Minor · `src/app/api/health/route.ts:10` | Khi query lỗi, handler cũ không ghi lý do; kết nối chậm không có timeout. | **Accepted** — log tên lỗi, không log URL, trong `d06de4e`; timeout cần cấu hình adapter an toàn và được lên lịch ở `fix/prisma-review-minors`. |
| M8 | Minor · `README.md:42`, `docs/ARCHITECTURE.md:72` | So phiên bản tài liệu với `package.json`; README và Architecture ghi sai phiên bản. | **Accepted** — cập nhật README/Architecture và trạng thái schema/test hiện có trong commit `d06de4e`. |
| M9 | Minor · `src/constants/roles.ts:19`, `src/features/admin/components/UsersTable.tsx:139` | Guard role chưa được dùng trong select; component ép kiểu trực tiếp bằng `as Role`. | **Accepted** — lên lịch dùng guard an toàn khi xử lý giá trị runtime trong `fix/prisma-review-minors`. |

## Không đánh giá

- Runtime health check với PostgreSQL thật và timeout kết nối: môi trường kiểm thử lần này không dùng DB thật.
- `deploy.yml` và quyền production: không thay đổi deploy; không xác nhận pipeline production từ source trong lượt này.
- Visual regression: không có thay đổi UI mới; E2E suite có chạy nhưng không thay cho kiểm tra thiết kế.
- `review.diff` có ký tự mojibake do encoding của bản export; chỉ dùng để định vị hunk, quyết định dựa trên source thật.
- K1-K8: đã đọc quy tắc trong `AGENTS.md`; các thay đổi không chạm attempt payload, clock, state, scoring hay authorization.

## Đối chiếu checklist với bằng chứng

| Tuyên bố | Test hoặc output | Kết quả |
|---|---|---|
| Import health route không ném lỗi khi thiếu `DATABASE_URL`; handler trả 503 và chỉ log tên lỗi | `src/app/api/health/route.test.ts` | đạt |
| Seed chỉ cho phép database local trong allowlist | `prisma/seed-safety.test.ts` | đạt |
| Không có lỗi định dạng hoặc whitespace | `npm run format:check`, `git diff --check` | đạt |
| Clean check set | Toàn bộ output bên dưới | xem mã thoát từng lệnh |

## Output kiểm chứng

Ký hiệu động không thuộc chữ Việt/Anh trong bảng route của Next.js được ghi là `f`; trailing spaces ở ba dòng route table đã bỏ để `git diff --check` sạch.

```text

$ npm ci

added 549 packages, and audited 556 packages in 7m

172 packages are looking for funding
  run `npm fund` for details

4 vulnerabilities (3 high, 1 critical)

To address issues that do not require attention, run:
  npm audit fix

To address all issues (including breaking changes), run:
  npm audit fix --force

Run `npm audit` for details.
(node:11732) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
npm warn deprecated eslint@9.39.5: This version is no longer supported. Please see https://eslint.org/version-support for other options.
EXIT=0

$ npm run db:generate
Loaded Prisma config from prisma.config.ts.

Prisma schema loaded from prisma\schema.prisma.

> test-site@0.1.0 db:generate
> prisma generate


✔ Generated Prisma Client (7.10.1) to .\src\generated\prisma in 502ms

EXIT=0

$ npm run lin
(node:19748) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)

> test-site@0.1.0 lin
> eslin

EXIT=0

$ npm run typecheck
(node:19496) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)

> test-site@0.1.0 typecheck
> next typegen && tsc --noEmi

Generating route types...
✓ Types generated successfully
EXIT=0

$ npm tes

> test-site@0.1.0 tes
> vitest run


 RUN  v5.1.2 C:/Users/Hello/.local/share/opencode/worktree/cd892e/nimble-cabin


 Test Files  10 passed (10)
      Tests  52 passed (52)
   Start at  12:10:56
   Duration  4.01s (transform 48%, import 32%, tests 14%, worker 6%)

    Isolate  10 workers spawned · ~1.29s startup each (spawn + environment, per file)
             at least ~555ms faster with isolate: false — reuses workers across files instead of one per file

(node:2464) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:17500) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:15712) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:5516) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:7696) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:1332) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:10400) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:3444) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:14048) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:18824) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:9932) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
EXIT=0

$ npm run format:check
(node:9028) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)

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
✓ Running next.config.ts took 312ms
- Cache Components enabled
- Partial Prefetching enabled

  Creating an optimized production build ...
✓ Compiled successfully in 24.9s
  Running TypeScript ...
  Finished TypeScript in 11.3s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/15) ...
  Generating static pages using 7 workers (3/15)
  Generating static pages using 7 workers (7/15)
  Generating static pages using 7 workers (11/15)
✓ Generating static pages using 7 workers (15/15) in 2.6s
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
├   /attempts/[attemptId]/resul
│ └ ◐ /attempts/[attemptId]/resul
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


○  (Static)             prerendered as static conten
◐  (Partial Prerender)  prerendered as static HTML with dynamic server-streamed conten
f  (Dynamic)            server-rendered on demand

(node:15068) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:15440) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:15336) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:9620) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:3932) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:11596) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:9016) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:15712) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:2628) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
EXIT=0

$ npm run typecheck after build

> test-site@0.1.0 typecheck
> next typegen && tsc --noEmi

Generating route types...
✓ Types generated successfully
(node:3520) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
EXIT=0

$ npm run test:e2e
(node:13144) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
[WebServer] (node:21360) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
[WebServer] (Use `node --trace-warnings ...` to show where the warning was created)
(node:2676) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:5960) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:19348) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:16248) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:6104) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:17968) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:15920) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:19184) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)

> test-site@0.1.0 test:e2e
> playwright tes


Running 68 tests using 4 workers

  ok  1 [chromium] › e2e\routes.spec.ts:11:3 › /admin/users returns 200 and shows Vietnamese content (8.7s)
  ok  4 [chromium] › e2e\routes.spec.ts:11:3 › /login returns 200 and shows Vietnamese content (8.8s)
  ok  3 [chromium] › e2e\routes.spec.ts:11:3 › /teacher/questions returns 200 and shows Vietnamese content (8.8s)
  ok  2 [chromium] › e2e\routes.spec.ts:11:3 › /exams returns 200 and shows Vietnamese content (9.1s)
  ok  8 [chromium] › e2e\shared-layout.spec.ts:45:1 › /admin/users shows the shared admin navigation (2.8s)
  ok  7 [chromium] › e2e\shared-layout.spec.ts:30:1 › /teacher/questions shows the shared teacher navigation (3.3s)
  ok  6 [chromium] › e2e\shared-layout.spec.ts:3:1 › body dùng Source Sans 3 và heading dùng Lexend (3.5s)
  ok  5 [chromium] › e2e\routes.spec.ts:18:1 › /attempts/unknown shows the generic 404 page (4.7s)
  ok 11 [chromium] › e2e\shared-layout.spec.ts:80:1 › /admin/users?state=error shows the error alert (2.6s)
  ok 10 [chromium] › e2e\shared-layout.spec.ts:69:1 › /admin/users?state=empty shows the empty status (2.7s)
  ok  9 [chromium] › e2e\shared-layout.spec.ts:59:1 › /teacher/exams shows matching desktop and mobile rows (3.0s)
  ok 12 [chromium] › e2e\shared-layout.spec.ts:91:1 › /admin/users?state=empty keeps the query-less nav link active (4.0s)
  ok 15 [chromium] › e2e\shared-layout.spec.ts:138:1 › /attempts/a-1 navigator keeps answer status without a visual check mark (3.6s)
  ok 13 [chromium] › e2e\shared-layout.spec.ts:102:1 › drawer closes and drops dialog semantics when the viewport reaches lg (4.4s)
  ok 14 [chromium] › e2e\shared-layout.spec.ts:124:1 › drawer link click returns focus to the open button (5.1s)
  ok 16 [chromium] › e2e\shared-layout.spec.ts:157:1 › /attempts/e-1 question navigator grid fits at 1000px (4.1s)
  ok 18 [chromium] › e2e\shared-layout.spec.ts:259:1 › /attempts/e-1 toggles the review flag on the current question (4.9s)
  ok 17 [chromium] › e2e\shared-layout.spec.ts:237:1 › /attempts/a-1/result?state=locked shows the locked answer screen (5.5s)
  ok 19 [chromium] › e2e\shared-layout.spec.ts:282:1 › /attempts/e-1 desktop sidebar matches the D2 attempt mockup (4.6s)
  ok 20 [chromium] › e2e\shared-layout.spec.ts:310:1 › /attempts/e-1 question sheet works at Pixel 7 width (3.6s)
  ok 21 [chromium] › e2e\shared-layout.spec.ts:337:1 › /admin/users desktop uses a fixed sidebar with an active link (4.2s)
  ok 23 [chromium] › e2e\shared-layout.spec.ts:463:1 › /teacher/exams marks the query link active after client navigation (3.6s)
  ok 24 [chromium] › e2e\shared-layout.spec.ts:481:1 › /admin/users uses one uppercase h1 and a named table section with badges (3.5s)
  ok 22 [chromium] › e2e\shared-layout.spec.ts:406:1 › /admin/users mobile drawer opens, closes and restores focus (5.9s)
  ok 26 [chromium] › e2e\shared-layout.spec.ts:546:1 › /teacher/exams?mode=create exposes VR-06 and VR-07 input bounds (3.0s)
  ok 27 [chromium] › e2e\shared-layout.spec.ts:557:1 › /teacher/exams?mode=create keeps the title required (2.7s)
  ok 25 [chromium] › e2e\shared-layout.spec.ts:517:1 › /teacher/questions uses one uppercase h1 and a named table section with badges (3.6s)
  ok 28 [chromium] › e2e\shared-layout.spec.ts:565:1 › /teacher/exams?mode=create rejects a duration outside 1-480 (4.9s)
  ok 29 [chromium] › e2e\shared-layout.spec.ts:578:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (3.8s)
  ok 30 [chromium] › e2e\shared-layout.spec.ts:591:1 › /teacher/exams?mode=create marks both time inputs invalid when one is missing (4.3s)
  ok 31 [chromium] › e2e\shared-layout.spec.ts:612:1 › /teacher/exams?mode=create rejects closesAt not after opensAt (5.1s)
  ok 32 [chromium] › e2e\shared-layout.spec.ts:624:1 › /teacher/exams?mode=create accepts a past opensAt with a later closesAt (3.4s)
  ok 33 [chromium] › e2e\shared-layout.spec.ts:639:1 › /admin/users switches between mobile cards and desktop table at md (3.2s)
  ok 34 [chromium] › e2e\shared-layout.spec.ts:653:1 › /teacher/exams?mode=create keeps question checkboxes centered and unshrunk (2.6s)
  ok 37 [pixel7] › e2e\routes.spec.ts:11:3 › /login returns 200 and shows Vietnamese content (7.6s)
  ok 35 [pixel7] › e2e\routes.spec.ts:11:3 › /exams returns 200 and shows Vietnamese content (8.5s)
  ok 36 [pixel7] › e2e\routes.spec.ts:11:3 › /admin/users returns 200 and shows Vietnamese content (8.9s)
  ok 38 [pixel7] › e2e\routes.spec.ts:11:3 › /teacher/questions returns 200 and shows Vietnamese content (9.7s)
  ok 39 [pixel7] › e2e\routes.spec.ts:18:1 › /attempts/unknown shows the generic 404 page (6.0s)
  ok 40 [pixel7] › e2e\shared-layout.spec.ts:3:1 › body dùng Source Sans 3 và heading dùng Lexend (5.6s)
  ok 41 [pixel7] › e2e\shared-layout.spec.ts:30:1 › /teacher/questions shows the shared teacher navigation (5.6s)
  ok 42 [pixel7] › e2e\shared-layout.spec.ts:45:1 › /admin/users shows the shared admin navigation (5.4s)
  ok 44 [pixel7] › e2e\shared-layout.spec.ts:69:1 › /admin/users?state=empty shows the empty status (3.5s)
  ok 45 [pixel7] › e2e\shared-layout.spec.ts:80:1 › /admin/users?state=error shows the error alert (3.5s)
  ok 43 [pixel7] › e2e\shared-layout.spec.ts:59:1 › /teacher/exams shows matching desktop and mobile rows (4.0s)
  ok 46 [pixel7] › e2e\shared-layout.spec.ts:91:1 › /admin/users?state=empty keeps the query-less nav link active (4.4s)
  ok 49 [pixel7] › e2e\shared-layout.spec.ts:138:1 › /attempts/a-1 navigator keeps answer status without a visual check mark (4.0s)
  ok 47 [pixel7] › e2e\shared-layout.spec.ts:102:1 › drawer closes and drops dialog semantics when the viewport reaches lg (6.4s)
  ok 48 [pixel7] › e2e\shared-layout.spec.ts:124:1 › drawer link click returns focus to the open button (8.3s)
  ok 50 [pixel7] › e2e\shared-layout.spec.ts:157:1 › /attempts/e-1 question navigator grid fits at 1000px (6.2s)
  ok 51 [pixel7] › e2e\shared-layout.spec.ts:237:1 › /attempts/a-1/result?state=locked shows the locked answer screen (6.8s)
  ok 52 [pixel7] › e2e\shared-layout.spec.ts:259:1 › /attempts/e-1 toggles the review flag on the current question (6.1s)
  ok 53 [pixel7] › e2e\shared-layout.spec.ts:282:1 › /attempts/e-1 desktop sidebar matches the D2 attempt mockup (5.3s)
  ok 54 [pixel7] › e2e\shared-layout.spec.ts:310:1 › /attempts/e-1 question sheet works at Pixel 7 width (5.4s)
  ok 55 [pixel7] › e2e\shared-layout.spec.ts:337:1 › /admin/users desktop uses a fixed sidebar with an active link (8.4s)
  ok 57 [pixel7] › e2e\shared-layout.spec.ts:463:1 › /teacher/exams marks the query link active after client navigation (7.3s)
  ok 58 [pixel7] › e2e\shared-layout.spec.ts:481:1 › /admin/users uses one uppercase h1 and a named table section with badges (7.8s)
  ok 56 [pixel7] › e2e\shared-layout.spec.ts:406:1 › /admin/users mobile drawer opens, closes and restores focus (10.1s)
  ok 60 [pixel7] › e2e\shared-layout.spec.ts:546:1 › /teacher/exams?mode=create exposes VR-06 and VR-07 input bounds (8.6s)
  ok 61 [pixel7] › e2e\shared-layout.spec.ts:557:1 › /teacher/exams?mode=create keeps the title required (8.4s)
  ok 59 [pixel7] › e2e\shared-layout.spec.ts:517:1 › /teacher/questions uses one uppercase h1 and a named table section with badges (10.1s)
  ok 62 [pixel7] › e2e\shared-layout.spec.ts:565:1 › /teacher/exams?mode=create rejects a duration outside 1-480 (9.1s)
  ok 64 [pixel7] › e2e\shared-layout.spec.ts:591:1 › /teacher/exams?mode=create marks both time inputs invalid when one is missing (4.2s)
  ok 63 [pixel7] › e2e\shared-layout.spec.ts:578:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (4.9s)
  ok 65 [pixel7] › e2e\shared-layout.spec.ts:612:1 › /teacher/exams?mode=create rejects closesAt not after opensAt (4.1s)
  ok 66 [pixel7] › e2e\shared-layout.spec.ts:624:1 › /teacher/exams?mode=create accepts a past opensAt with a later closesAt (5.3s)
  ok 68 [pixel7] › e2e\shared-layout.spec.ts:653:1 › /teacher/exams?mode=create keeps question checkboxes centered and unshrunk (3.6s)
  ok 67 [pixel7] › e2e\shared-layout.spec.ts:639:1 › /admin/users switches between mobile cards and desktop table at md (4.3s)

  68 passed (1.8m)
EXIT=0
```

## Giới hạn

- `npm ci` báo 4 lỗ hổng dependency hiện có (3 high, 1 critical); không chạy `npm audit fix` vì ngoài phạm vi.
- Seed safety được test thuần; chưa chạy seed trên PostgreSQL thật.
- Chưa thêm CHECK constraints, composite FK hoặc FK indexes; các mục này thuộc migration follow-up đã nêu.

Link entry AI_LOG: `AI_LOG.md` mục `2026-12-01 — Sửa review constants và Prisma`.
