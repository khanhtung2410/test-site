# Code review — refactor layout dùng chung (2026-11-30)

- **Skill:** requesting-code-review (final whole-branch review, chạy trong luồng subagent-driven)
- **Phạm vi:** toàn nhánh `refactor/shared-layout-and-tokens` từ merge base `ea129ea` đến Head `67ff681`: `ui.ts`, `AppShell`, `DataTable`, docs governance và mục đối chiếu mockup.
- **Base:** `ea129ea2e46480137822ed13707dff1f46b9d182` | **Head:** `67ff681a0ee28ff12e910947c98488c2d5e4aecd`
- **Prompt nguyên văn:** xem `AI_LOG.md` mục `2026-11-30 10:47:56 +07:00 - Gom layout dùng chung, cập nhật docs và đối chiếu mockup`.

## Phương pháp

Reviewer độc lập (subagent `general`, read-only), đọc design doc, plan, ledger và một review package duy nhất chứa commit list, stat và full diff. Đã kiểm tra thêm ngoài diff cho các rủi ro có tên: `globals.css` (giá trị `--color-surface`), `Timer.tsx` (thông báo sr-only), `ui.ts` (mười hằng), `RoleSwitch.tsx`, và grep các file `.tsx` cho hex cùng export cũ `primary`/`secondary`. Không đẩy, không merge, không sửa working tree.

## Phát hiện và quyết định

| # | Mức độ · file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|---|---|---|
| F1 | Important · `docs/superpowers/plans/2026-11-30-shared-layout-and-tokens.md:182` | Task 4 bước 5 và AGENTS.md §4 yêu cầu file review toàn nhánh; thời điểm review không có file `docs/reviews/2026-11-30-*`. | **Accepted** — lưu ngay file này trên nhánh `refactor/shared-layout-and-tokens`, Head `67ff681` được ghi cố định để tái hiện. |
| F2 | Important · `StudentHeader.tsx:39`, `not-found.tsx:7`, `admin/users/[userId]/page.tsx:21`, `teacher/exams/[examId]/page.tsx:21`, `teacher/exams/[examId]/results/page.tsx:22`, `ResultSummary.tsx:65` | Sáu phần tử còn inline đúng chuỗi `text-2xl font-semibold text-[var(--color-neutral-900)]` mà `ui.ts` đã export. Mục tiêu "gom để tránh lặp" chưa trọn. | **Accepted** — import `pageTitle` ở sáu file, không đổi class hay hành vi; thêm test grep chống tái lặp; sửa trong cùng nhánh. |
| F3 | Important · plan line 20, `CONTRIBUTING.md:268-269` | Diff 796 insertions + 333 deletions / 25 file, vượt mục tiêu dưới 400 dòng. | **Accepted kèm công bố** — giữ design/plan trong cùng PR vì AGENTS.md §10 bắt buộc có trong repo và người dùng yêu cầu cập nhật docs trong cùng việc; không tách thành PR sửa lỗi. Ghi rõ các khu vực cần soi kỹ trong PR body. Rủi ro: diện tích review lớn hơn. |
| F4 | Minor · `e2e/shared-layout.spec.ts` | Plan hứa kiểm tra `aria-current` nhưng test mới chỉ kiểm tra nav hiện diện. | **Accepted** — thêm assertion `button[aria-current="page"]` trong cả hai test. |
| F5 | Minor · `docs/HANDOVER.md:3` | Dòng "Cập nhật lần cuối: 2026-11-28" sai sau khi nội dung được sửa 2026-11-30. | **Accepted** — đổi thành 2026-11-30. |
| F6 | Minor · design doc `§6.2` | Danh sách ghi 8 hằng nhưng `ui.ts` export 10. | **Accepted** — bổ sung `primaryButtonWide` và `pageTitle`. |
| F7 | Minor · `docs/MOCKUPS.md:36` | Chữ "ở hai nút" đếm thiếu: thực tế hai nút `UsersTable` cộng một liên kết `ExamTable`. | **Accepted** — đổi thành "ở hai nút và một liên kết". |

Không có finding nào bị **Rejected** trong vòng review này.

## Không đánh giá

- Pixel parity với Figma (panel `Kết quả gần đây`, thanh tiến độ, grid 30 nút): ngoài phạm vi, `MOCKUPS.md` đã từ chối tuyên bố parity.
- Auth, Prisma, database, Server Action, expiry server, scoring: giai đoạn sau, design §3 loại trừ.
- `MockActionButton` và các biến thể nút riêng trong `ExamCreateForm`/`QuestionDetail`: chuỗi khác thật, gom thêm là abstraction sớm.
- Chuẩn hóa padding `px-3 → px-4`, `key={index}`, prop `children`, sửa `AttemptView.tsx`, header nhỏ inline, `control` không `w-full`: đã có ruling trong ledger.
- Lỗi `npm ci` EPERM cục bộ: đã tắt `next dev` có sự đồng ý và chạy lại sạch; không phải lỗi code.
- Bypass branch protection khi merge PR #19: sự kiện lịch sử, nhánh này chỉ ghi nhận.
- Kiểm tra axe/full browser comparison: không chạy; `AI_LOG.md` ghi là chưa kiểm chứng.

## Đối chiếu checklist với bằng chứng

| Tuyên bố | Test hoặc output | Kết quả |
|---|---|---|
| Không có hex trong `.tsx` | `rg -n "#[0-9a-fA-F]{3,8}" -g "*.tsx" .` → `EXIT=1`, không có kết quả | đạt/pass |
| Bộ check từ trạng thái sạch | transcript bên dưới: `rm -rf .next`, `npm ci` và 8 lệnh đều `EXIT=0` | đạt/pass |
| Unit test | `npm test` 3 files / 12 tests, `EXIT=0` | đạt/pass |
| E2E | `npm run test:e2e` 10 passed, `EXIT=0` | đạt/pass |
| Ngôn ngữ | `npm run check:language` sạch, `EXIT=0` | đạt/pass |
| A11y cơ bản | review diff: `aria-label`, `role`, `scope`, `min-h-[44px]` giữ nguyên | đạt/pass (không có axe) |
| Ghi nhận merge #19 | `DEPLOY.md`, `HANDOVER.md`, `AI_LOG.md` tại Head `67ff681` | đạt/pass |

## Output kiểm chứng

Toàn bộ stdout/stderr kèm mã thoát của bộ check chạy từ trạng thái sạch (Node `spawnSync`, UTF-8, `NO_COLOR=1`):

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


 Test Files  3 passed (3)
      Tests  12 passed (12)
   Start at  11:00:47
   Duration  435ms (transform 46%, import 41%, worker 7%, tests 6%)

EXIT=0

$ npm run build

> test-site@0.1.0 build
> next build

▲ Next.js 16.4.6 (Turbopack)
✓ Running next.config.ts took 43ms
- Cache Components enabled
- Partial Prefetching enabled

  Creating an optimized production build ...
✓ Compiled successfully in 4.6s
  Running TypeScript ...
  Finished TypeScript in 4.9s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/14) ...
  Generating static pages using 7 workers (3/14) 
  Generating static pages using 7 workers (6/14) 
  Generating static pages using 7 workers (10/14) 
✓ Generating static pages using 7 workers (14/14) in 889ms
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


Running 10 tests using 4 workers

  ok  4 [chromium] › e2e\routes.spec.ts:11:3 › /login returns 200 and shows Vietnamese content (1.0s)
  ok  1 [chromium] › e2e\routes.spec.ts:11:3 › /exams returns 200 and shows Vietnamese content (1.1s)
  ok  3 [chromium] › e2e\routes.spec.ts:11:3 › /admin/users returns 200 and shows Vietnamese content (2.7s)
  ok  2 [chromium] › e2e\routes.spec.ts:11:3 › /teacher/questions returns 200 and shows Vietnamese content (2.8s)
  ok  6 [chromium] › e2e\shared-layout.spec.ts:3:1 › /teacher/questions shows the shared teacher navigation (1.7s)
  ok  5 [chromium] › e2e\routes.spec.ts:18:1 › /attempts/unknown shows the generic 404 page (3.1s)
  ok  8 [chromium] › e2e\shared-layout.spec.ts:30:1 › /admin/users?state=empty shows the empty status (1.5s)
  ok  7 [chromium] › e2e\shared-layout.spec.ts:12:1 › /admin/users shows the shared admin navigation (1.6s)
  ok  9 [chromium] › e2e\shared-layout.spec.ts:20:1 › /teacher/exams shows matching desktop and mobile rows (1.7s)
  ok 10 [chromium] › e2e\shared-layout.spec.ts:37:1 › /admin/users?state=error shows the error alert (623ms)

  10 passed (7.8s)
[WebServer] (node:9652) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
[WebServer] (Use `node --trace-warnings ...` to show where the warning was created)
(node:13804) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:9492) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:16708) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:2848) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
EXIT=0
```

## Giới hạn

- Không chạy axe hoặc so sánh pixel bằng browser; đối chiếu mockup dựa trên đọc mã nguồn và nội dung board.
- Không có GitHub Actions run URL cho chính nhánh refactor này; run `46122988347` là của PR #19.
- Không merge; review chỉ đọc và ghi file review theo yêu cầu AGENTS.md §4.

Link entry AI_LOG: `AI_LOG.md` mục `2026-11-30 10:47:56 +07:00 - Gom layout dùng chung, cập nhật docs và đối chiếu mockup`.
