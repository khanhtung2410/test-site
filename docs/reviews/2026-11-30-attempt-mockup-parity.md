# Code review — khớp mockup và E2E hai viewport (2026-11-30)

- **Skill:** requesting-code-review (final whole-plan review trong luồng subagent-driven)
- **Phạm vi:** `d593dba..3aef33a`: sidebar timer/Nộp bài, bỏ "Lưu & thoát", bo góc 8px, E2E desktop 1440×900 + Pixel 7 412×839, AI_LOG.
- **Base:** `d593dbad0b2ceea6b98e0ac225d277e72c6c04d4` | **Head:** `3aef33a`

## Phương pháp

Reviewer độc lập (subagent `general`, read-only), đọc design doc, plan, ledger và review package; kiểm tra thêm ngoài diff các rủi ro có tên (`hint`, `Timer`, caller của `AttemptHeader`/`QuestionNavigator`). Không chạy lại suite, không merge.

## Phát hiện và quyết định

| # | Mức độ · file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|---|---|---|
| C1 | Critical · PR #20 body `## Testing` | Body vẫn ghi HEAD `15b6c53`, 12 E2E; transcript sạch 32/32 chỉ nằm ở temp. | **Accepted** — controller dán nguyên transcript mới vào PR body, đổi HEAD và số liệu. |
| I1 | Important · design doc `:23` | Dòng mục 2 vẫn ghi `412×915`, mâu thuẫn với `:6`, plan và config. AI_LOG lại nói đã sửa. | **Accepted** — đổi thành `412×839` và điều chỉnh AI_LOG cho đúng diễn biến. |
| R1 | Ruling · quy mô PR | PR #20 có 75 file / 3191 insertions; người dùng cho phép split nếu cần. | **Không split** — các commit phụ thuộc tuần tự (UI → navigator → mockup parity dùng chung E2E/state); tách sẽ tạo PR xếp chồng, AGENTS.md §8 cấm. Chi phí nếu sai: PR lớn,review viên phải soi kỹ hơn. |

Không có finding nào bị từ chối.

## Không đánh giá

- Pixel parity tuyệt đối: font không có trong repo; nằm ngoài non-goal của design.
- Hai node `Timer`: quyết định "thêm thay vì dời" đã duyệt.
- K1-K8: không đổi trong phạm vi này.

## Đối chiếu checklist với bằng chứng

| Tuyên bố | Test hoặc output | Kết quả |
|---|---|---|
| E2E 2 viewport | `test:e2e` 32/32 (16 mỗi project), transcript dưới đây | đạt/pass |
| Unit | `npm test` 17/17 | đạt/pass |
| Ngôn ngữ và hex | `check:language` sạch; grep hex trong `.tsx` không kết quả | đạt/pass |
| Không merge | PR #20 vẫn OPEN | đạt/pass |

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


 Test Files  4 passed (4)
      Tests  17 passed (17)
   Start at  14:58:16
   Duration  442ms (import 44%, transform 39%, tests 10%, worker 7%)

EXIT=0

$ npm run build

> test-site@0.1.0 build
> next build

▲ Next.js 16.4.6 (Turbopack)
✓ Running next.config.ts took 39ms
- Cache Components enabled
- Partial Prefetching enabled

  Creating an optimized production build ...
✓ Compiled successfully in 5.8s
  Running TypeScript ...
  Finished TypeScript in 5.8s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/14) ...
  Generating static pages using 7 workers (3/14) 
  Generating static pages using 7 workers (6/14) 
  Generating static pages using 7 workers (10/14) 
✓ Generating static pages using 7 workers (14/14) in 1159ms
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


Running 32 tests using 4 workers

  ok  2 [chromium] › e2e\routes.spec.ts:11:3 › /login returns 200 and shows Vietnamese content (3.7s)
  ok  1 [chromium] › e2e\routes.spec.ts:11:3 › /exams returns 200 and shows Vietnamese content (4.0s)
  ok  3 [chromium] › e2e\routes.spec.ts:11:3 › /admin/users returns 200 and shows Vietnamese content (4.0s)
  ok  6 [chromium] › e2e\shared-layout.spec.ts:3:1 › /teacher/questions shows the shared teacher navigation (1.6s)
  ok  4 [chromium] › e2e\routes.spec.ts:11:3 › /teacher/questions returns 200 and shows Vietnamese content (4.2s)
  ok  7 [chromium] › e2e\shared-layout.spec.ts:15:1 › /admin/users shows the shared admin navigation (1.5s)
  ok  5 [chromium] › e2e\routes.spec.ts:18:1 › /attempts/unknown shows the generic 404 page (3.4s)
  ok  9 [chromium] › e2e\shared-layout.spec.ts:36:1 › /admin/users?state=empty shows the empty status (1.5s)
  ok 10 [chromium] › e2e\shared-layout.spec.ts:43:1 › /admin/users?state=error shows the error alert (1.4s)
  ok  8 [chromium] › e2e\shared-layout.spec.ts:26:1 › /teacher/exams shows matching desktop and mobile rows (3.0s)
  ok 11 [chromium] › e2e\shared-layout.spec.ts:50:1 › /attempts/a-1 navigator keeps answer status without a visual check mark (1.6s)
  ok 12 [chromium] › e2e\shared-layout.spec.ts:69:1 › /attempts/e-1 question navigator grid fits at 1000px (2.1s)
  ok 13 [chromium] › e2e\shared-layout.spec.ts:149:1 › /attempts/a-1/result?state=locked shows the locked answer screen (2.0s)
  ok 14 [chromium] › e2e\shared-layout.spec.ts:171:1 › /attempts/e-1 toggles the review flag on the current question (2.3s)
  ok 15 [chromium] › e2e\shared-layout.spec.ts:194:1 › /attempts/e-1 desktop sidebar matches the D2 attempt mockup (2.1s)
  ok 16 [chromium] › e2e\shared-layout.spec.ts:222:1 › /attempts/e-1 question sheet works at Pixel 7 width (1.7s)
  ok 18 [pixel7] › e2e\routes.spec.ts:11:3 › /login returns 200 and shows Vietnamese content (1.1s)
  ok 20 [pixel7] › e2e\routes.spec.ts:11:3 › /exams returns 200 and shows Vietnamese content (1.4s)
  ok 17 [pixel7] › e2e\routes.spec.ts:11:3 › /admin/users returns 200 and shows Vietnamese content (1.7s)
  ok 19 [pixel7] › e2e\routes.spec.ts:11:3 › /teacher/questions returns 200 and shows Vietnamese content (1.3s)
  ok 21 [pixel7] › e2e\routes.spec.ts:18:1 › /attempts/unknown shows the generic 404 page (1.8s)
  ok 23 [pixel7] › e2e\shared-layout.spec.ts:15:1 › /admin/users shows the shared admin navigation (1.3s)
  ok 22 [pixel7] › e2e\shared-layout.spec.ts:3:1 › /teacher/questions shows the shared teacher navigation (1.6s)
  ok 24 [pixel7] › e2e\shared-layout.spec.ts:26:1 › /teacher/exams shows matching desktop and mobile rows (1.5s)
  ok 25 [pixel7] › e2e\shared-layout.spec.ts:43:1 › /admin/users?state=error shows the error alert (1.0s)
  ok 26 [pixel7] › e2e\shared-layout.spec.ts:36:1 › /admin/users?state=empty shows the empty status (1.0s)
  ok 27 [pixel7] › e2e\shared-layout.spec.ts:50:1 › /attempts/a-1 navigator keeps answer status without a visual check mark (1.4s)
  ok 28 [pixel7] › e2e\shared-layout.spec.ts:69:1 › /attempts/e-1 question navigator grid fits at 1000px (1.5s)
  ok 29 [pixel7] › e2e\shared-layout.spec.ts:149:1 › /attempts/a-1/result?state=locked shows the locked answer screen (1.5s)
  ok 30 [pixel7] › e2e\shared-layout.spec.ts:171:1 › /attempts/e-1 toggles the review flag on the current question (2.1s)
  ok 31 [pixel7] › e2e\shared-layout.spec.ts:194:1 › /attempts/e-1 desktop sidebar matches the D2 attempt mockup (1.8s)
  ok 32 [pixel7] › e2e\shared-layout.spec.ts:222:1 › /attempts/e-1 question sheet works at Pixel 7 width (1.6s)

  32 passed (25.3s)
[WebServer] (node:15664) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
[WebServer] (Use `node --trace-warnings ...` to show where the warning was created)
(node:7236) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:20492) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:3884) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:1576) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:22504) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:22452) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:16712) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:19684) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
EXIT=0
$ rg -n "#[0-9a-fA-F]{3,8}" -g "*.tsx" .
EXIT=1 (không có kết quả)
```

Link entry AI_LOG: mục đầu tiên `2026-11-30 13:40:00 +07:00`.
