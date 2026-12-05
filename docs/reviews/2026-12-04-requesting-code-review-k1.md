# Code review — K1 answer-leak E2E (2026-12-04)

- **Skill:** requesting-code-review
- **Phạm vi:** `e2e/k1-answer-leak.spec.ts`, `e2e/helpers/k1-capture.ts`, `e2e/helpers/attempt-fixture.ts`, phần xóa scan cũ trong `e2e/student-attempt.spec.ts`, và các thay đổi docs K1.
- **Base:** `ed5fefc` | **Head (được review):** `0220b3a`
- **Bản sửa sau review:** `31fed9e` (nhánh `test/k1-answer-leak-e2e`), tiếp theo `695de2a` (ổn định capture khi chạy song song) và `e4a727a` (đồng bộ tài liệu)
- **Head của PR gộp Phase 1 (K8 + docs + K1):** `e4a727a` — đúng commit đã chạy clean-state bên dưới; commit ngay sau chỉ chèn output này vào tài liệu, không đổi code.
- **Prompt nguyên văn:** xem `AI_LOG.md` mục `K1 answer-leak E2E (PR 2)`.

## Phương pháp

Review độc lập bằng subagent `general` theo skill `requesting-code-review`; reviewer chỉ đọc, không sửa cây làm việc, không chạy build/E2E. Reviewer đọc lại source thật: `src/features/attempts/queries.ts:150-216`, `src/features/attempts/components/QuestionOptions.tsx:31`, `src/app/(student)/attempts/[attemptId]/page.tsx`, `AttemptView.tsx`, `e2e/helpers/*`, `docs/PERMISSIONS.md`, `docs/SECURITY.md`, rồi tái hiện bằng `git diff ed5fefc..0220b3a`, `prettier --check`, `eslint`.

Sau review, tôi đọc lại từng file liên quan trước khi sửa, chạy lại spec K1 trên production build, và làm một lần **đỏ có chủ đích**: chèn `correctOptionId` vào DTO (`src/features/attempts/queries.ts`), build lại, xác nhận test đỏ đúng marker, rồi revert.

## Phát hiện và quyết định

| # | Mức độ · file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|---|---|---|
| 1 | Important · `e2e/student-attempt.spec.ts:31` | `npm run format:check` báo `[warn] e2e/student-attempt.spec.ts`, `EXIT=1`; dòng trống còn lại sau khi xóa scan cũ. | **Accepted (sửa trong `2092547`, trước review)** — Prettier đã xóa dòng trống; clean-state xác nhận lại. |
| 2 | Important · `e2e/helpers/k1-capture.ts:36-38,57-64,83-89`; `e2e/k1-answer-leak.spec.ts:195-198,246-254` | Lỗi đọc body bị nuốt nên "không bắt được gì" vẫn xanh; `capturedCount` chỉ là độ dài; không có positive control cho từng surface. | **Accepted (`31fed9e`)** — handle riêng mỗi trang; lỗi đọc body của surface text làm test đỏ; thêm `expectCaptured` (URL) và `expectCapturedBody` (nội dung); asset nhị phân chỉ ghi URL + header. |
| 3 | Important · `e2e/k1-answer-leak.spec.ts:51-60` | Bộ marker thiếu `correctOptionId` (số ít), `"correct":`, `"awarded":` và chưa kiểm giá trị `correctCount`; DTO kết quả có các field này (`queries.ts:189-195`). | **Accepted (`31fed9e`)** — thêm 3 marker; `correctCount` kiểm bằng regex khác `null` vì bản khóa serialize `"correctCount":null`. Lần đỏ có chủ đích chứng minh marker bắt được `correctOptionId`. |
| 4 | Important · `e2e/k1-answer-leak.spec.ts:157-162,244-249` | Scan sau khi đóng đề dùng `includeDocument:false`, bỏ DOM trang kết quả; lý do loại trừ không ghi `file:line`. | **Accepted (`31fed9e`)** — reload rồi quét cả document cho `result-locked`/`result-expired`/`/results`; loại trừ còn lại chỉ là scan payload màn làm bài, ghi rõ `QuestionOptions.tsx:31` và `attempts/[attemptId]/page.tsx` render đủ option. |
| 5 | Important · `AI_LOG.md:1`, `docs/reviews/` | Thiếu entry AI_LOG và file review; docs nói K1 đã có bằng chứng khi chưa có output. | **Accepted (PR này)** — thêm entry AI_LOG, file review này và output clean-state. |
| 6 | Minor · `e2e/k1-answer-leak.spec.ts:34-49,75-77` | `outsideAttempt` chỉ phủ câu đang hiển thị vì `AttemptView` render một câu. | **Accepted (`31fed9e`)** — `readAllCorrectMarkers` đi hết các câu và assert `ids.length === questionIds.length`. |
| 7 | Minor · `e2e/k1-answer-leak.spec.ts:173,183-201` | Cửa sổ hết hạn 6 giây có thể bị login/goto vượt qua mà test vẫn xanh. | **Accepted (`31fed9e`)** — nâng lên 10 giây và assert radio hiển thị trước khi chờ `/result`. Sau đó finding 11 thay hẳn cách chờ. |
| 8 | Minor · `e2e/helpers/k1-capture.ts:3-8,90-97` | Chỉ quét body, không quét header/URL nên claim "mọi network response" chưa đủ. | **Accepted (`31fed9e`)** — metadata gồm URL và toàn bộ header được quét cùng body. |
| 9 | Minor · `e2e/k1-answer-leak.spec.ts:41-43` | Nhãn lấy từ `parentElement.textContent` nên sẽ dài ra nếu label thêm icon/hint, làm marker mất độ nhạy. | **Accepted (`31fed9e`)** — đọc đúng `<span>` bên trong label. |
| 10 | Minor · `e2e/helpers/k1-capture.ts:17-18,24-26`; `e2e/k1-answer-leak.spec.ts:25` | State module-level có thể rò giữa test; probe bị ghi hai lần do vừa listener vừa `recordResponse`. | **Accepted (`31fed9e`)** — collector là handle theo trang; bỏ `recordResponse`, probe dựa vào listener và `expectCaptured`. |
| 11 | Important · `e2e/k1-answer-leak.spec.ts:218-235` | Chạy cả bộ 78 test: test hết hạn đỏ ở cả chromium và pixel7 vì radio chưa hiện trong 10 giây (`expect(locator).toBeVisible()` timeout); cửa sổ 10 giây bị login/goto song song ăn hết. | **Accepted (PR này)** — bỏ chờ thật; thêm `expireAttempt` đẩy `expiresAt` về quá khứ bằng UTC (`timestamp without time zone`, session +07), trang kết quả tự `finalizeAttempt` thành `EXPIRED`. Server vẫn quyết định trạng thái, test không còn phụ thuộc tốc độ máy. |
| 12 | Important · `e2e/helpers/k1-capture.ts:50-80` | Prefetch RSC (`/exams?_rsc=...`, `/results?_rsc=...`) bị điều hướng kế tiếp hủy body, làm `scan` đỏ dù không có rò rỉ. | **Accepted (PR này)** — chặn riêng request GET chứa `_rsc=`, đọc body ngay trong `page.route` rồi trả lại response; listener bỏ qua URL đã buffer để không ghi trùng. |
| 13 | Important · `e2e/helpers/k1-capture.ts:90-120` | JS chunk `/_next/static/*` mất body sau reload/điều hướng, làm test đỏ. | **Accepted (PR này)** — chỉ với asset bất biến `/_next/static/*` GET, tải lại đúng URL và quét body đó; lỗi khác vẫn làm test đỏ. |
| 14 | Important · `e2e/k1-answer-leak.spec.ts:256-275` | Request `clock` đang bay trên tab làm bài bị hủy body khi `goto` sang trang kết quả. | **Accepted (PR này)** — mở trang kết quả ở tab riêng, giữ tab làm bài nguyên vẹn; mỗi tab có capture riêng. |
| 15 | Minor · `e2e/k1-answer-leak.spec.ts:78,90` | pixel7 timeout 30 giây khi 4 worker chạy song song; Server Action "Làm bài" đôi khi quá 20 giây. | **Accepted (PR này)** — `test.setTimeout(120_000)`, chờ URL 45 giây, chờ radio 30 giây; chạy lại 2 lần liên tiếp đều xanh. |

## Không đánh giá

- Thứ tự/xáo trộn đáp án (suy ra đáp án đúng luôn đứng đầu): thuộc phạm vi K6, K1 chỉ kiểm field/id rò rỉ.
- Nội dung IndexedDB/offline và tính toán phía client: không phải surface server gửi cho trình duyệt; cache K4 chỉ chứa DTO đã quét.
- Service worker/offline shell: phạm vi K4; mọi response đều đi qua network đã ghi.
- Ngữ nghĩa chuyển `EXPIRED`, timer và `router.replace`: phạm vi K2, đã có test riêng.
- Accessibility của radio trong màn làm bài: markup có sẵn, không đổi trong PR này.
- Quy ước comment trong code: code xung quanh đã dùng comment giải thích, không coi comment mới là lỗi.
- Chữ trong AI_LOG lịch sử: rule 9 cấm sửa lịch sử.
- Tạo PR, CI, branch protection, clean-state: thực hiện ở bước sau trong cùng PR.
- `docs/PERFORMANCE.md`: không thêm hay chép số liệu.
- Luồng còn lại của `student-attempt.spec.ts` (kể cả fallback `aria-label`): có sẵn, không thuộc thay đổi này.

## Đối chiếu checklist với bằng chứng

| Tuyên bố | Test hoặc output | Kết quả |
|---|---|---|
| K1: đề còn mở không lộ marker đáp án trong HTML, RSC và mọi response | `e2e/k1-answer-leak.spec.ts` test 1, chromium + pixel7 | đạt (output bên dưới) |
| K1: lượt hết hạn không lộ marker trong `clock`/`answers`/result/`/results` | `e2e/k1-answer-leak.spec.ts` test 2, chromium + pixel7 | đạt (output bên dưới) |
| Scan thực sự bắt được rò rỉ (không rỗng) | Chèn `correctOptionId` vào DTO, build, chạy test 1 | đỏ đúng `attempt-open :: ... chứa marker cấm "correctOptionId"`; đã revert |
| Bộ check sạch | `npm run lint`, `typecheck`, `test`, `format:check`, `check:language`, `build`, `test:e2e` | xem output bên dưới |

## Output kiểm chứng

Tóm tắt lần chạy sạch trên `e4a727a` (xóa `.next` trước `npm ci`): `npm ci`, `db:generate`, `lint`, `typecheck`, `test` (50 file, 281 test), `format:check`, `check:language`, `build` và `test:e2e` (78 test, có cả 2 test K1 ở chromium và pixel7) đều `EXIT=0`. Output nguyên văn (chỉ thay ký tự U+0192 — dấu hiệu route dynamic của Next.js — bằng `(dynamic)` để file này qua `check:language`; bản nguyên văn đầy đủ nằm trong body PR):

```text
### Clean state
Removed .next before install.
EXIT=0

---

### npm ci
$ npm ci

added 598 packages, and audited 605 packages in 3m

182 packages are looking for funding
  run `npm fund` for details

1 low severity vulnerability

To address all issues, run:
  npm audit fix

Run `npm audit` for details.
npm warn deprecated eslint@9.39.5: This version is no longer supported. Please see https://eslint.org/version-support for other options.
EXIT=0
(197s)

---

### db:generate
$ npm run db:generate

> test-site@0.1.0 db:generate
> prisma generate


✔ Generated Prisma Client (7.10.1) to .\src\generated\prisma in 223ms

Loaded Prisma config from prisma.config.ts.

Prisma schema loaded from prisma\schema.prisma.
┌─────────────────────────────────────────────────────────┐
│  Update available 7.10.1 -> 8.0.0-rc.40                 │
│                                                         │
│  This is a major update - please follow the guide at    │
│  https://pris.ly/d/major-version-upgrade                │
│                                                         │
│  Run the following to update                            │
│    npm i --save-dev prisma@latest                       │
│    npm i @prisma/client@latest                          │
└─────────────────────────────────────────────────────────┘
EXIT=0
(21s)

---

### lint
$ npm run lint

> test-site@0.1.0 lint
> eslint


C:\Users\Hello\AppData\Local\Temp\opencode\worktrees\k8\src\features\shared\action-authorization.integration.test.ts
  161:14  warning  '_ids' is defined but never used  @typescript-eslint/no-unused-vars
  182:14  warning  '_ids' is defined but never used  @typescript-eslint/no-unused-vars
  192:14  warning  '_ids' is defined but never used  @typescript-eslint/no-unused-vars
  197:14  warning  '_ids' is defined but never used  @typescript-eslint/no-unused-vars
  202:14  warning  '_ids' is defined but never used  @typescript-eslint/no-unused-vars
  207:14  warning  '_ids' is defined but never used  @typescript-eslint/no-unused-vars

✖ 6 problems (0 errors, 6 warnings)
EXIT=0
(71s)

---

### typecheck
$ npm run typecheck

> test-site@0.1.0 typecheck
> next typegen && tsc --noEmit

Generating route types...
✓ Types generated successfully
EXIT=0
(13s)

---

### test
$ npm test

> test-site@0.1.0 test
> vitest run


 RUN  v5.1.2 C:/Users/Hello/AppData/Local/Temp/opencode/worktrees/k8


 Test Files  50 passed (50)
      Tests  281 passed (281)
   Start at  11:02:29
   Duration  24.41s (setup 47%, environment 22%, import 16%, tests 11%, transform 4%, worker 1%)

    Isolate  50 workers spawned · ~1.08s startup each (spawn + environment, per file)
             at least ~6.61s faster with isolate: false — reuses workers across files instead of one per file
EXIT=0
(29s)

---

### format:check
$ npm run format:check

> test-site@0.1.0 format:check
> prettier --check .

Checking formatting...
All matched files use Prettier code style!
EXIT=0
(4s)

---

### check:language
$ npm run check:language

> test-site@0.1.0 check:language
> node scripts/check-language.mjs

All tracked text files use Vietnamese and English letters only.
EXIT=0
(2s)

---

### build
$ npm run build

> test-site@0.1.0 build
> next build

▲ Next.js 16.4.6 (Turbopack)
- Environments: .env
✓ Running next.config.ts took 90ms
⚠ No build cache found. Please configure build caching for faster rebuilds. Read more: https://nextjs.org/docs/messages/no-cache
Attention: Next.js now collects completely anonymous telemetry regarding usage.
This information is used to shape Next.js' roadmap and prioritize features.
You can learn more, including how to opt-out if you'd not like to participate in this anonymous program, by visiting the following URL:
https://nextjs.org/telemetry

- Cache Components enabled
- Partial Prefetching enabled

  Creating an optimized production build ...
✓ Compiled successfully in 11.8s
  Running TypeScript ...
  Finished TypeScript in 8.2s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/17) ...
  Generating static pages using 7 workers (4/17) 
  Generating static pages using 7 workers (8/17) 
  Generating static pages using 7 workers (12/17) 
✓ Generating static pages using 7 workers (17/17) in 1094ms
  Finalizing page optimization ...

Route (app)
┌ ○ /
├ ○ /_not-found
├ (dynamic) /admin/users
├   /admin/users/[userId]
│ └ ◐ /admin/users/[userId]
├ (dynamic) /api/attempts/[attemptId]/answers
├ (dynamic) /api/attempts/[attemptId]/clock
├ (dynamic) /api/health
├   /attempts/[attemptId]
│ └ ◐ /attempts/[attemptId]
├   /attempts/[attemptId]/result
│ └ ◐ /attempts/[attemptId]/result
├ (dynamic) /exams
├ ○ /login
├ (dynamic) /results
├ (dynamic) /teacher/exams
├   /teacher/exams/[examId]
│ └ ◐ /teacher/exams/[examId]
├   /teacher/exams/[examId]/results
│ └ ◐ /teacher/exams/[examId]/results
├ (dynamic) /teacher/questions
├   /teacher/questions/[questionId]
│ └ ◐ /teacher/questions/[questionId]
└ (dynamic) /teacher/questions/new


○  (Static)             prerendered as static content
◐  (Partial Prerender)  prerendered as static HTML with dynamic server-streamed content
(dynamic)  (Dynamic)            server-rendered on demand
EXIT=0
(25s)

---

### test:e2e
$ npm run test:e2e

> test-site@0.1.0 test:e2e
> playwright test


Running 78 tests using 4 workers

  ok  1 [chromium] › e2e\routes.spec.ts:12:3 › /login returns 200 and shows Vietnamese content (5.0s)
  ok  2 [chromium] › e2e\routes.spec.ts:12:3 › /exams returns 200 and shows Vietnamese content (9.6s)
  ok  5 [chromium] › e2e\routes.spec.ts:12:3 › /teacher/questions returns 200 and shows Vietnamese content (5.0s)
  ok  7 [chromium] › e2e\routes.spec.ts:22:1 › /attempts/unknown shows the generic 404 page (5.4s)
  ok  6 [chromium] › e2e\routes.spec.ts:12:3 › /admin/users returns 200 and shows Vietnamese content (7.9s)
  ok  3 [chromium] › e2e\k1-answer-leak.spec.ts:219:1 › hết giờ: không marker đáp án trong phản hồi hết hạn (18.1s)
  ok  8 [chromium] › e2e\shared-layout.spec.ts:5:1 › body dùng Source Sans 3 và heading dùng Lexend (5.0s)
  ok  4 [chromium] › e2e\k1-answer-leak.spec.ts:78:1 › đề còn mở: không marker đáp án trong HTML, RSC và mọi phản hồi (20.9s)
  ok  9 [chromium] › e2e\shared-layout.spec.ts:33:1 › /teacher/questions shows the shared teacher navigation (4.7s)
  ok 10 [chromium] › e2e\shared-layout.spec.ts:51:1 › /admin/users shows the shared admin navigation (4.1s)
  ok 11 [chromium] › e2e\shared-layout.spec.ts:68:1 › /teacher/exams shows matching desktop and mobile rows (4.7s)
  ok 12 [chromium] › e2e\shared-layout.spec.ts:79:1 › /admin/users shows the users table or empty state from real data (4.4s)
  ok 13 [chromium] › e2e\shared-layout.spec.ts:94:1 › /admin/users keeps the nav link active (4.0s)
  ok 14 [chromium] › e2e\shared-layout.spec.ts:102:1 › drawer closes and drops dialog semantics when the viewport reaches lg (5.1s)
  ok 16 [chromium] › e2e\shared-layout.spec.ts:140:1 › /attempts/[attemptId] navigator keeps answer status without a visual check mark (3.8s)
  ok 15 [chromium] › e2e\shared-layout.spec.ts:125:1 › drawer link click returns focus to the open button (4.7s)
  ok 18 [chromium] › e2e\shared-layout.spec.ts:258:1 › /attempts/[attemptId]/result shows the locked answer screen (4.6s)
  ok 17 [chromium] › e2e\shared-layout.spec.ts:168:1 › /attempts/[attemptId] question navigator grid fits at 1000px (5.8s)
  ok 19 [chromium] › e2e\shared-layout.spec.ts:297:1 › /attempts/[attemptId] toggles the review flag on the current question (5.5s)
  ok 20 [chromium] › e2e\shared-layout.spec.ts:325:1 › /attempts/[attemptId] desktop sidebar shows the running timer and progress (5.5s)
  ok 21 [chromium] › e2e\shared-layout.spec.ts:365:1 › /attempts/[attemptId] question sheet works at Pixel 7 width (6.0s)
  ok 22 [chromium] › e2e\shared-layout.spec.ts:398:1 › /admin/users desktop uses a fixed sidebar with an active link (6.7s)
  ok 23 [chromium] › e2e\shared-layout.spec.ts:470:1 › /admin/users mobile drawer opens, closes and restores focus (5.8s)
  ok 24 [chromium] › e2e\shared-layout.spec.ts:528:1 › /teacher/exams marks the query link active after client navigation (5.3s)
  ok 25 [chromium] › e2e\shared-layout.spec.ts:542:1 › /admin/users uses one uppercase h1 and a named table section with badges (3.0s)
  ok 26 [chromium] › e2e\shared-layout.spec.ts:579:1 › /teacher/questions uses one uppercase h1 and a named table section with badges (3.6s)
  ok 27 [chromium] › e2e\shared-layout.spec.ts:605:1 › /teacher/exams?mode=create exposes VR-06 and VR-07 input bounds (4.0s)
  ok 28 [chromium] › e2e\shared-layout.spec.ts:617:1 › /teacher/exams?mode=create keeps the title required (4.8s)
  ok 29 [chromium] › e2e\shared-layout.spec.ts:626:1 › /teacher/exams?mode=create rejects a duration outside 1-480 (4.6s)
  ok 31 [chromium] › e2e\shared-layout.spec.ts:654:1 › /teacher/exams?mode=create marks both time inputs invalid when one is missing (4.4s)
  ok 30 [chromium] › e2e\shared-layout.spec.ts:640:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (6.4s)
  ok 32 [chromium] › e2e\shared-layout.spec.ts:676:1 › /teacher/exams?mode=create rejects closesAt not after opensAt (4.3s)
  ok 33 [chromium] › e2e\shared-layout.spec.ts:689:1 › /teacher/exams?mode=create accepts a past opensAt with a later closesAt (4.7s)
  ok 35 [chromium] › e2e\shared-layout.spec.ts:721:1 › /teacher/exams?mode=create keeps question checkboxes centered and unshrunk (2.9s)
  ok 34 [chromium] › e2e\shared-layout.spec.ts:706:1 › /admin/users switches between mobile cards and desktop table at md (4.2s)
  ok 37 [chromium] › e2e\student-attempt.spec.ts:36:1 › tải lại trang giữ nguyên đáp án đã lưu (5.7s)
  ok 38 [chromium] › e2e\student-attempt.spec.ts:55:1 › đáp án chọn ngoại tuyến được đẩy lên khi có mạng lại (6.5s)
  ok 36 [chromium] › e2e\student-attempt.spec.ts:9:1 › học viên bắt đầu, trả lời, nộp bài và thấy kết quả thật (8.5s)
  ok 39 [chromium] › e2e\student-attempt.spec.ts:109:1 › hết giờ thì chuyển sang trang kết quả (6.8s)
  ok 43 [pixel7] › e2e\routes.spec.ts:12:3 › /login returns 200 and shows Vietnamese content (1.8s)
  ok 40 [pixel7] › e2e\routes.spec.ts:12:3 › /exams returns 200 and shows Vietnamese content (5.5s)
  ok 45 [pixel7] › e2e\routes.spec.ts:12:3 › /admin/users returns 200 and shows Vietnamese content (4.0s)
  ok 44 [pixel7] › e2e\routes.spec.ts:12:3 › /teacher/questions returns 200 and shows Vietnamese content (5.3s)
  ok 41 [pixel7] › e2e\k1-answer-leak.spec.ts:219:1 › hết giờ: không marker đáp án trong phản hồi hết hạn (11.4s)
  ok 46 [pixel7] › e2e\routes.spec.ts:22:1 › /attempts/unknown shows the generic 404 page (4.4s)
  ok 42 [pixel7] › e2e\k1-answer-leak.spec.ts:78:1 › đề còn mở: không marker đáp án trong HTML, RSC và mọi phản hồi (14.0s)
  ok 47 [pixel7] › e2e\shared-layout.spec.ts:5:1 › body dùng Source Sans 3 và heading dùng Lexend (4.5s)
  ok 48 [pixel7] › e2e\shared-layout.spec.ts:33:1 › /teacher/questions shows the shared teacher navigation (3.6s)
  ok 50 [pixel7] › e2e\shared-layout.spec.ts:79:1 › /admin/users shows the users table or empty state from real data (3.0s)
  ok 51 [pixel7] › e2e\shared-layout.spec.ts:68:1 › /teacher/exams shows matching desktop and mobile rows (4.0s)
  ok 49 [pixel7] › e2e\shared-layout.spec.ts:51:1 › /admin/users shows the shared admin navigation (4.2s)
  ok 52 [pixel7] › e2e\shared-layout.spec.ts:94:1 › /admin/users keeps the nav link active (4.6s)
  ok 53 [pixel7] › e2e\shared-layout.spec.ts:102:1 › drawer closes and drops dialog semantics when the viewport reaches lg (3.9s)
  ok 55 [pixel7] › e2e\shared-layout.spec.ts:140:1 › /attempts/[attemptId] navigator keeps answer status without a visual check mark (3.9s)
  ok 54 [pixel7] › e2e\shared-layout.spec.ts:125:1 › drawer link click returns focus to the open button (4.1s)
  ok 56 [pixel7] › e2e\shared-layout.spec.ts:168:1 › /attempts/[attemptId] question navigator grid fits at 1000px (3.6s)
  ok 57 [pixel7] › e2e\shared-layout.spec.ts:258:1 › /attempts/[attemptId]/result shows the locked answer screen (3.7s)
  ok 58 [pixel7] › e2e\shared-layout.spec.ts:297:1 › /attempts/[attemptId] toggles the review flag on the current question (3.8s)
  ok 59 [pixel7] › e2e\shared-layout.spec.ts:325:1 › /attempts/[attemptId] desktop sidebar shows the running timer and progress (5.2s)
  ok 60 [pixel7] › e2e\shared-layout.spec.ts:365:1 › /attempts/[attemptId] question sheet works at Pixel 7 width (4.4s)
  ok 61 [pixel7] › e2e\shared-layout.spec.ts:398:1 › /admin/users desktop uses a fixed sidebar with an active link (4.6s)
  ok 62 [pixel7] › e2e\shared-layout.spec.ts:470:1 › /admin/users mobile drawer opens, closes and restores focus (4.2s)
  ok 64 [pixel7] › e2e\shared-layout.spec.ts:542:1 › /admin/users uses one uppercase h1 and a named table section with badges (4.7s)
  ok 63 [pixel7] › e2e\shared-layout.spec.ts:528:1 › /teacher/exams marks the query link active after client navigation (5.0s)
  ok 66 [pixel7] › e2e\shared-layout.spec.ts:605:1 › /teacher/exams?mode=create exposes VR-06 and VR-07 input bounds (2.9s)
  ok 65 [pixel7] › e2e\shared-layout.spec.ts:579:1 › /teacher/questions uses one uppercase h1 and a named table section with badges (4.1s)
  ok 67 [pixel7] › e2e\shared-layout.spec.ts:617:1 › /teacher/exams?mode=create keeps the title required (3.2s)
  ok 69 [pixel7] › e2e\shared-layout.spec.ts:640:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (2.8s)
  ok 68 [pixel7] › e2e\shared-layout.spec.ts:626:1 › /teacher/exams?mode=create rejects a duration outside 1-480 (4.0s)
  ok 70 [pixel7] › e2e\shared-layout.spec.ts:654:1 › /teacher/exams?mode=create marks both time inputs invalid when one is missing (3.9s)
  ok 71 [pixel7] › e2e\shared-layout.spec.ts:676:1 › /teacher/exams?mode=create rejects closesAt not after opensAt (3.8s)
  ok 73 [pixel7] › e2e\shared-layout.spec.ts:706:1 › /admin/users switches between mobile cards and desktop table at md (3.8s)
  ok 72 [pixel7] › e2e\shared-layout.spec.ts:689:1 › /teacher/exams?mode=create accepts a past opensAt with a later closesAt (4.8s)
  ok 74 [pixel7] › e2e\shared-layout.spec.ts:721:1 › /teacher/exams?mode=create keeps question checkboxes centered and unshrunk (4.3s)
  ok 76 [pixel7] › e2e\student-attempt.spec.ts:36:1 › tải lại trang giữ nguyên đáp án đã lưu (4.2s)
  ok 77 [pixel7] › e2e\student-attempt.spec.ts:55:1 › đáp án chọn ngoại tuyến được đẩy lên khi có mạng lại (4.8s)
  ok 75 [pixel7] › e2e\student-attempt.spec.ts:9:1 › học viên bắt đầu, trả lời, nộp bài và thấy kết quả thật (6.7s)
  ok 78 [pixel7] › e2e\student-attempt.spec.ts:109:1 › hết giờ thì chuyển sang trang kết quả (6.6s)

  78 passed (1.9m)
(node:5912) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:19744) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:17952) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:19536) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:10244) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:4840) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:18872) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:1368) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
EXIT=0
(117s)
```

## Giới hạn

- Response Server Action (`POST /exams`, `text/x-component`) mã hóa **hai lần** ký tự ngoài ASCII: `â` thành bytes `C3 83 C2 A2` (`Ã¢`), trong khi DOM vẫn đúng. Vì vậy marker nhãn tiếng Việt chỉ đáng tin trên document/response GET; các field và id dạng ASCII (`isCorrect`, `correctOptionId`, id option) vẫn phủ response action, và lần đỏ có chủ đích xác nhận điều đó. Đây là hành vi có sẵn của Next, ngoài phạm vi K1, không sửa trong PR này.
- Bộ marker đã chốt với chủ dự án nằm trong design spec `docs/superpowers/specs/2026-12-04-phase1-security-proofs-design.md`, file chưa được track trên `origin/main` nên không có trong PR gộp này. Bộ cuối cùng được ghi ở đây và trong `AI_LOG.md`; cần đưa spec vào một PR docs sau.
- Chỉ chạy hai project Playwright có trong config (`chromium`, `pixel7`); chưa có webkit/firefox.
- Test hết hạn rút ngắn thời gian bằng `expireAttempt` (UPDATE `expiresAt` về quá khứ) thay vì chờ thật. Đây là seam của test: server vẫn là nơi chốt `EXPIRED` khi đọc `expiresAt`, nhưng hành vi đồng hồ thật thuộc K2 và có test riêng.
- Để không mất body khi điều hướng, helper đọc trước body của request RSC GET qua `page.route` và tải lại asset bất biến `/_next/static/*`; các surface khác vẫn đọc trực tiếp và lỗi đọc body vẫn làm test đỏ. Không có surface nào bị loại khỏi scan.

Link entry AI_LOG: `AI_LOG.md` mục `K1 answer-leak E2E (PR 2)`.
