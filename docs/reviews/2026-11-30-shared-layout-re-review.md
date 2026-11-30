# Code re-review — refactor layout dùng chung, fix wave (2026-11-30)

- **Skill:** requesting-code-review (scoped re-review của fix wave trong luồng subagent-driven)
- **Phạm vi:** phạm vi fix `656cab3..7fc72d7`: bổ sung `pageTitle`, assertion `aria-current`, và các sửa docs theo findings F1-F7.
- **Base:** `656cab3c1b865b5f144a63c9c05564ac6e8c6fbd` | **Head:** `7fc72d7`
- **Prompt nguyên văn:** xem `AI_LOG.md` mục `2026-11-30 10:47:56 +07:00 - Gom layout dùng chung, cập nhật docs và đối chiếu mockup`.

## Phương pháp

Reviewer độc lập (subagent `general`, read-only), đọc review record vòng trước, fix report và một review package duy nhất chứa commit list, stat và full diff fix. Không chạy lại toàn bộ suite; đối chiếu output trong report với diff. Không đẩy, không merge, không sửa working tree.

## Phát hiện và quyết định

| # | Mức độ · file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|---|---|---|
| F1 | Important · `docs/reviews/2026-11-30-shared-layout.md:1` | File review vòng trước đã được commit tại `656cab3`, tồn tại ở Head `7fc72d7`. | **Verified ADDRESSED** — review record hiện là nguồn sự thật cho vòng này. |
| F2 | Important · `StudentHeader.tsx:4,33`, `not-found.tsx:2,9`, `admin/users/[userId]/page.tsx:4,18`, `teacher/exams/[examId]/page.tsx:5,18`, `teacher/exams/[examId]/results/page.tsx:3,20`, `ResultSummary.tsx:5,58` | Sáu file đã import `pageTitle`; literal cũ không còn trong `src/**/*.tsx`; test bảo vệ tại `ui.test.ts:32-40`. | **Verified ADDRESSED** — class rendered không đổi. |
| F3 | Important · PR body nháp `pr-shared-layout-body.md:190-192` | Đã công bố 796 insertions / 333 deletions / 25 file và ba khu vực cần soi kỹ. | **Verified ADDRESSED** — giữ nguyên cấu trúc PR, không tách PR sửa lỗi. |
| F4 | Minor · `e2e/shared-layout.spec.ts:10-12,21-23` | Cả hai test nav đã assert đúng một `button[aria-current="page"]`. | **Verified ADDRESSED**. |
| F5 | Minor · `docs/HANDOVER.md:3` | Ngày cập nhật là `2026-11-30`. | **Verified ADDRESSED**. |
| F6 | Minor · design doc `§6.2` | Danh sách có đủ mười hằng, gồm `primaryButtonWide` và `pageTitle`. | **Verified ADDRESSED**. |
| F7 | Minor · `docs/MOCKUPS.md:36` | Wording thành "ở hai nút và một liên kết". | **Verified ADDRESSED**. |

Không có finding nào bị **Rejected**. Không có breakage mới do fix wave gây ra.

## Không đánh giá

- Pixel parity với Figma và axe/full browser comparison: ngoài phạm vi, đã ghi limitation ở vòng trước.
- Auth, Prisma, database, Server Action, expiry server, scoring: giai đoạn sau, design §3 loại trừ.
- Merge PR: controller chưa merge; quyết định thuộc người dùng.

## Đối chiếu checklist với bằng chứng

| Tuyên bố | Test hoặc output | Kết quả |
|---|---|---|
| Mọi finding được xử lý | verdict ADDRESSED cho F1-F7, không breakage mới | đạt/pass |
| Unit test sau fix | `npm test` 13/13, `EXIT=0` (fix-wave report) | đạt/pass |
| E2E sau fix | `npm run test:e2e` 10/10, `EXIT=0` (fix-wave report) | đạt/pass |
| Bộ check từ sạch ở Head cuối | transcript bên dưới: `npm ci` và 8 lệnh đều `EXIT=0` | đạt/pass |
| Ngôn ngữ và hex | `check:language` sạch; `rg` hex trong `.tsx` không kết quả | đạt/pass |

## Output kiểm chứng

Bộ check chạy lại từ trạng thái sạch ở Head `7fc72d7` (Node `spawnSync`, UTF-8, `NO_COLOR=1`). Toàn bộ stdout/stderr kèm mã thoát:

```text
$ rm -rf .next
EXIT=0
$ npm ci

added 403 packages, and audited 410 packages in 1m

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
      Tests  13 passed (13)
   Start at  11:14:53
   Duration  350ms (import 47%, transform 38%, worker 9%, tests 7%)

EXIT=0

$ npm run build

> test-site@0.1.0 build
> next build

▲ Next.js 16.4.6 (Turbopack)
✓ Running next.config.ts took 36ms
- Cache Components enabled
- Partial Prefetching enabled

  Creating an optimized production build ...
✓ Compiled successfully in 4.9s
  Running TypeScript ...
  Finished TypeScript in 4.8s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/14) ...
  Generating static pages using 7 workers (3/14) 
  Generating static pages using 7 workers (6/14) 
  Generating static pages using 7 workers (10/14) 
✓ Generating static pages using 7 workers (14/14) in 841ms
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

  ok  2 [chromium] › e2e\routes.spec.ts:11:3 › /exams returns 200 and shows Vietnamese content (1.0s)
  ok  4 [chromium] › e2e\routes.spec.ts:11:3 › /login returns 200 and shows Vietnamese content (1.5s)
  ok  3 [chromium] › e2e\routes.spec.ts:11:3 › /admin/users returns 200 and shows Vietnamese content (2.2s)
  ok  1 [chromium] › e2e\routes.spec.ts:11:3 › /teacher/questions returns 200 and shows Vietnamese content (2.3s)
  ok  5 [chromium] › e2e\routes.spec.ts:18:1 › /attempts/unknown shows the generic 404 page (2.6s)
  ok  6 [chromium] › e2e\shared-layout.spec.ts:3:1 › /teacher/questions shows the shared teacher navigation (2.2s)
  ok  7 [chromium] › e2e\shared-layout.spec.ts:15:1 › /admin/users shows the shared admin navigation (2.2s)
  ok  8 [chromium] › e2e\shared-layout.spec.ts:26:1 › /teacher/exams shows matching desktop and mobile rows (2.6s)
  ok  9 [chromium] › e2e\shared-layout.spec.ts:36:1 › /admin/users?state=empty shows the empty status (2.4s)
  ok 10 [chromium] › e2e\shared-layout.spec.ts:43:1 › /admin/users?state=error shows the error alert (2.6s)

  10 passed (10.9s)
[WebServer] (node:14040) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
[WebServer] (Use `node --trace-warnings ...` to show where the warning was created)
(node:18712) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:14588) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:8028) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:19984) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
EXIT=0
```

## Giới hạn

- Fix wave không tự chạy `rm -rf .next && npm ci`; controller đã chạy lại ở Head cuối như transcript trên.
- Công bố kích thước PR nằm trong PR body nháp ngoài repo; controller phải dùng bản nháp đó khi tạo PR.
- Không merge; chờ quyết định của người dùng.

Link entry AI_LOG: `AI_LOG.md` mục `2026-11-30 10:47:56 +07:00 - Gom layout dùng chung, cập nhật docs và đối chiếu mockup`.
