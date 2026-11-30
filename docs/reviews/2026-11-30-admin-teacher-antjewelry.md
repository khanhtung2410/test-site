# Code review — redesign admin/giáo viên theo ant-jewelry (2026-11-30)

- **Skill:** requesting-code-review (final whole-branch review trong luồng subagent-driven)
- **Phạm vi:** `977b43c..9ae06bd`: PageHeader/SectionCard/StatusBadge, AppShell sidebar/drawer, áp vào trang admin/giáo viên, VR-06/07/08, checkbox, final fix wave.
- **Base:** `977b43c94179337423c2ee3c8e90c4e142b42e79` | **Head:** `9ae06bd60fa79fd0a3653f5408dc5422e6a01881`

## Phương pháp

Reviewer độc lập (subagent `general`, read-only), đọc design doc, plan, ledger và review package; kiểm tra thêm ngoài diff các rủi ro có tên. Không chạy lại suite trong vòng review; bằng chứng cuối là transcript sạch do controller chạy ở Head trên.

## Phát hiện và quyết định

| # | Mức độ · file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|---|---|---|
| I1 | Important · transcript | Không có artifact check sạch trong PR body khi review. | **Accepted** — controller chạy lại từ sạch ở Head cuối và dán nguyên transcript vào PR body. |
| M1 | Minor · `AppShell.tsx:70-74` | `?state=empty/error` không có item active. | **Accepted** — fix trong `9ae06bd`. |
| M2 | Minor · `AppShell.tsx` | Drawer mở khi sang `lg` vẫn là dialog + trap. | **Accepted** — thêm listener `matchMedia`. |
| M3 | Minor · `AppShell.tsx:96` | Bấm link drawer không trả focus. | **Accepted** — trả focus về nút mở. |
| M4 | Minor · `ExamCreateForm.tsx` | Chỉ `Đóng lúc` có `aria-invalid`. | **Accepted** — gắn cho cả hai input thời gian. |
| M5 | Minor · `ExamCreateForm.tsx` | `<p role="alert">` nằm trong `<label>`. | **Accepted** — chuyển ra ngoài label. |
| M6 | Minor · `DataTable.tsx:39` | `children` được bọc `p-4` cả khi empty/error. | **Accepted** — chỉ render trong nhánh default. |
| T1 | Important (Task 2) | Active link hover 1.25:1; drawer đóng vẫn focusable; không đưa focus vào drawer. | **Accepted** — fix round 1, re-review sạch. |
| T2 | Important (Task 3) | Bảng mất `hidden md:table`, mobile hiện cả bảng và thẻ. | **Accepted** — khôi phục + E2E hai chiều, re-review sạch. |

Không có finding nào bị từ chối. Ruling: sửa hết các Minor a11y theo AGENTS.md §11.

## Không đánh giá

- Figma/ảnh mockup: người dùng chọn chỉ web; MCP hết quota.
- Font Lexend/Source Sans 3: không có file font trong repo.
- K1-K8, scoring, timer, auth: ngoài phạm vi; chỉ đổi markup/validation mock.

## Đối chiếu checklist với bằng chứng

| Tuyên bố | Test hoặc output | Kết quả |
|---|---|---|
| E2E 2 viewport | `npm run test:e2e` 66/66 | đạt/pass (report fix wave) |
| Unit | `npm test` 22/22 | đạt/pass |
| Check sạch | transcript dưới đây, `EXIT=0` | đạt/pass |
| Ngôn ngữ/hex | `check:language` sạch; grep hex không kết quả | đạt/pass |

## Output kiểm chứng

```text
$ rm -rf .next
EXIT=0
$ npm ci

added 403 packages, and audited 410 packages in 2m

154 packages are looking for funding
  run `npm fund` for details

found 0 vulnerabilities
npm warn deprecated eslint@9.39.5: This version is no longer supported. Please see https://eslint.org/version-support for other options.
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

$ npm test

> test-site@0.1.0 test
> vitest run


 RUN  v5.1.2 D:/thuc tap/test-site


 Test Files  5 passed (5)
      Tests  22 passed (22)
   Start at  17:10:22
   Duration  808ms (import 46%, transform 37%, tests 10%, worker 7%)

EXIT=0

$ npm run build

> test-site@0.1.0 build
> next build

▲ Next.js 16.4.6 (Turbopack)
✓ Running next.config.ts took 36ms
- Cache Components enabled
- Partial Prefetching enabled

  Creating an optimized production build ...
✓ Compiled successfully in 5.3s
  Running TypeScript ...
  Finished TypeScript in 4.5s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/14) ...
  Generating static pages using 7 workers (3/14) 
  Generating static pages using 7 workers (6/14) 
  Generating static pages using 7 workers (10/14) 
✓ Generating static pages using 7 workers (14/14) in 1031ms
  Finalizing page optimization ...

Route (app)
┌ ○ /
├ ○ /_not-found
├ - /admin/users
├   /admin/users/[userId]
│ └ ◐ /admin/users/[userId]
├   /attempts/[attemptId]
│ └ ◐ /attempts/[attemptId]
├   /attempts/[attemptId]/result
│ └ ◐ /attempts/[attemptId]/result
├ ○ /exams
├ ○ /login
├ - /teacher/exams
├   /teacher/exams/[examId]
│ └ ◐ /teacher/exams/[examId]
├   /teacher/exams/[examId]/results
│ └ ◐ /teacher/exams/[examId]/results
├ - /teacher/questions
└   /teacher/questions/[questionId]
  └ ◐ /teacher/questions/[questionId]


○  (Static)             prerendered as static content
◐  (Partial Prerender)  prerendered as static HTML with dynamic server-streamed content
-  (Dynamic)            server-rendered on demand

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


Running 66 tests using 4 workers

  ok  1 [chromium] › e2e\routes.spec.ts:11:3 › /login returns 200 and shows Vietnamese content (1.1s)
  ok  4 [chromium] › e2e\routes.spec.ts:11:3 › /exams returns 200 and shows Vietnamese content (1.8s)
  ok  3 [chromium] › e2e\routes.spec.ts:11:3 › /admin/users returns 200 and shows Vietnamese content (2.1s)
  ok  2 [chromium] › e2e\routes.spec.ts:11:3 › /teacher/questions returns 200 and shows Vietnamese content (2.2s)
  ok  5 [chromium] › e2e\routes.spec.ts:18:1 › /attempts/unknown shows the generic 404 page (1.8s)
  ok  6 [chromium] › e2e\shared-layout.spec.ts:3:1 › /teacher/questions shows the shared teacher navigation (1.1s)
  ok  8 [chromium] › e2e\shared-layout.spec.ts:32:1 › /teacher/exams shows matching desktop and mobile rows (1.3s)
  ok  7 [chromium] › e2e\shared-layout.spec.ts:18:1 › /admin/users shows the shared admin navigation (1.4s)
  ok 10 [chromium] › e2e\shared-layout.spec.ts:53:1 › /admin/users?state=error shows the error alert (1.5s)
  ok  9 [chromium] › e2e\shared-layout.spec.ts:42:1 › /admin/users?state=empty shows the empty status (1.5s)
  ok 11 [chromium] › e2e\shared-layout.spec.ts:64:1 › /admin/users?state=empty keeps the query-less nav link active (2.2s)
  ok 12 [chromium] › e2e\shared-layout.spec.ts:75:1 › drawer closes and drops dialog semantics when the viewport reaches lg (2.4s)
  ok 14 [chromium] › e2e\shared-layout.spec.ts:111:1 › /attempts/a-1 navigator keeps answer status without a visual check mark (1.8s)
  ok 13 [chromium] › e2e\shared-layout.spec.ts:97:1 › drawer link click returns focus to the open button (2.3s)
  ok 15 [chromium] › e2e\shared-layout.spec.ts:130:1 › /attempts/e-1 question navigator grid fits at 1000px (2.2s)
  ok 17 [chromium] › e2e\shared-layout.spec.ts:232:1 › /attempts/e-1 toggles the review flag on the current question (1.9s)
  ok 18 [chromium] › e2e\shared-layout.spec.ts:255:1 › /attempts/e-1 desktop sidebar matches the D2 attempt mockup (1.6s)
  ok 16 [chromium] › e2e\shared-layout.spec.ts:210:1 › /attempts/a-1/result?state=locked shows the locked answer screen (2.2s)
  ok 19 [chromium] › e2e\shared-layout.spec.ts:283:1 › /attempts/e-1 question sheet works at Pixel 7 width (1.7s)
  ok 20 [chromium] › e2e\shared-layout.spec.ts:310:1 › /admin/users desktop uses a fixed sidebar with an active link (2.0s)
  ok 22 [chromium] › e2e\shared-layout.spec.ts:436:1 › /teacher/exams marks the query link active after client navigation (2.4s)
  ok 23 [chromium] › e2e\shared-layout.spec.ts:454:1 › /admin/users uses one uppercase h1 and a named table section with badges (1.5s)
  ok 21 [chromium] › e2e\shared-layout.spec.ts:379:1 › /admin/users mobile drawer opens, closes and restores focus (3.2s)
  ok 24 [chromium] › e2e\shared-layout.spec.ts:490:1 › /teacher/questions uses one uppercase h1 and a named table section with badges (1.5s)
  ok 25 [chromium] › e2e\shared-layout.spec.ts:519:1 › /teacher/exams?mode=create exposes VR-06 and VR-07 input bounds (999ms)
  ok 26 [chromium] › e2e\shared-layout.spec.ts:530:1 › /teacher/exams?mode=create keeps the title required (1.5s)
  ok 28 [chromium] › e2e\shared-layout.spec.ts:551:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (2.2s)
  ok 29 [chromium] › e2e\shared-layout.spec.ts:564:1 › /teacher/exams?mode=create marks both time inputs invalid when one is missing (2.2s)
  ok 27 [chromium] › e2e\shared-layout.spec.ts:538:1 › /teacher/exams?mode=create rejects a duration outside 1-480 (2.5s)
  ok 30 [chromium] › e2e\shared-layout.spec.ts:585:1 › /teacher/exams?mode=create rejects closesAt not after opensAt (1.6s)
  ok 32 [chromium] › e2e\shared-layout.spec.ts:612:1 › /admin/users switches between mobile cards and desktop table at md (1.9s)
  ok 33 [chromium] › e2e\shared-layout.spec.ts:626:1 › /teacher/exams?mode=create keeps question checkboxes centered and unshrunk (2.0s)
  ok 31 [chromium] › e2e\shared-layout.spec.ts:597:1 › /teacher/exams?mode=create accepts a past opensAt with a later closesAt (2.7s)
  ok 36 [pixel7] › e2e\routes.spec.ts:11:3 › /login returns 200 and shows Vietnamese content (1.6s)
  ok 35 [pixel7] › e2e\routes.spec.ts:11:3 › /exams returns 200 and shows Vietnamese content (1.6s)
  ok 34 [pixel7] › e2e\routes.spec.ts:11:3 › /teacher/questions returns 200 and shows Vietnamese content (2.1s)
  ok 37 [pixel7] › e2e\routes.spec.ts:11:3 › /admin/users returns 200 and shows Vietnamese content (1.9s)
  ok 38 [pixel7] › e2e\routes.spec.ts:18:1 › /attempts/unknown shows the generic 404 page (1.7s)
  ok 39 [pixel7] › e2e\shared-layout.spec.ts:3:1 › /teacher/questions shows the shared teacher navigation (2.0s)
  ok 40 [pixel7] › e2e\shared-layout.spec.ts:18:1 › /admin/users shows the shared admin navigation (2.0s)
  ok 41 [pixel7] › e2e\shared-layout.spec.ts:32:1 › /teacher/exams shows matching desktop and mobile rows (1.7s)
  ok 42 [pixel7] › e2e\shared-layout.spec.ts:42:1 › /admin/users?state=empty shows the empty status (1.5s)
  ok 43 [pixel7] › e2e\shared-layout.spec.ts:53:1 › /admin/users?state=error shows the error alert (1.4s)
  ok 44 [pixel7] › e2e\shared-layout.spec.ts:64:1 › /admin/users?state=empty keeps the query-less nav link active (1.8s)
  ok 47 [pixel7] › e2e\shared-layout.spec.ts:111:1 › /attempts/a-1 navigator keeps answer status without a visual check mark (1.7s)
  ok 45 [pixel7] › e2e\shared-layout.spec.ts:75:1 › drawer closes and drops dialog semantics when the viewport reaches lg (2.3s)
  ok 46 [pixel7] › e2e\shared-layout.spec.ts:97:1 › drawer link click returns focus to the open button (2.3s)
  ok 48 [pixel7] › e2e\shared-layout.spec.ts:130:1 › /attempts/e-1 question navigator grid fits at 1000px (1.7s)
  ok 49 [pixel7] › e2e\shared-layout.spec.ts:210:1 › /attempts/a-1/result?state=locked shows the locked answer screen (1.9s)
  ok 50 [pixel7] › e2e\shared-layout.spec.ts:232:1 › /attempts/e-1 toggles the review flag on the current question (2.0s)
  ok 51 [pixel7] › e2e\shared-layout.spec.ts:255:1 › /attempts/e-1 desktop sidebar matches the D2 attempt mockup (1.9s)
  ok 52 [pixel7] › e2e\shared-layout.spec.ts:283:1 › /attempts/e-1 question sheet works at Pixel 7 width (1.4s)
  ok 53 [pixel7] › e2e\shared-layout.spec.ts:310:1 › /admin/users desktop uses a fixed sidebar with an active link (1.7s)
  ok 55 [pixel7] › e2e\shared-layout.spec.ts:436:1 › /teacher/exams marks the query link active after client navigation (2.0s)
  ok 56 [pixel7] › e2e\shared-layout.spec.ts:454:1 › /admin/users uses one uppercase h1 and a named table section with badges (1.8s)
  ok 54 [pixel7] › e2e\shared-layout.spec.ts:379:1 › /admin/users mobile drawer opens, closes and restores focus (2.8s)
  ok 57 [pixel7] › e2e\shared-layout.spec.ts:490:1 › /teacher/questions uses one uppercase h1 and a named table section with badges (1.3s)
  ok 58 [pixel7] › e2e\shared-layout.spec.ts:519:1 › /teacher/exams?mode=create exposes VR-06 and VR-07 input bounds (882ms)
  ok 59 [pixel7] › e2e\shared-layout.spec.ts:530:1 › /teacher/exams?mode=create keeps the title required (1.1s)
  ok 61 [pixel7] › e2e\shared-layout.spec.ts:551:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (2.1s)
  ok 62 [pixel7] › e2e\shared-layout.spec.ts:564:1 › /teacher/exams?mode=create marks both time inputs invalid when one is missing (1.9s)
  ok 60 [pixel7] › e2e\shared-layout.spec.ts:538:1 › /teacher/exams?mode=create rejects a duration outside 1-480 (2.3s)
  ok 63 [pixel7] › e2e\shared-layout.spec.ts:585:1 › /teacher/exams?mode=create rejects closesAt not after opensAt (1.6s)
  ok 66 [pixel7] › e2e\shared-layout.spec.ts:626:1 › /teacher/exams?mode=create keeps question checkboxes centered and unshrunk (1.1s)
  ok 64 [pixel7] › e2e\shared-layout.spec.ts:597:1 › /teacher/exams?mode=create accepts a past opensAt with a later closesAt (1.3s)
  ok 65 [pixel7] › e2e\shared-layout.spec.ts:612:1 › /admin/users switches between mobile cards and desktop table at md (1.2s)

  66 passed (37.4s)
[WebServer] (node:22084) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
[WebServer] (Use `node --trace-warnings ...` to show where the warning was created)
(node:12896) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:8988) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:15732) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:21092) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:13192) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:14716) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:21016) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:8276) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
EXIT=0
$ rg -n "#[0-9a-fA-F]{3,8}" -g "*.tsx" .
EXIT=1 (không có kết quả)
```

Link entry AI_LOG: mục đầu tiên `2026-11-30 15:45:00 +07:00`.
