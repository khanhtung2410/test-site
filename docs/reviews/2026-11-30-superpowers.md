# Code review — chuẩn hoá font Lexend và Source Sans 3 (2026-11-30)

- **Skill:** requesting-code-review (reviewer độc lập qua subagent `general`, read-only)
- **Phạm vi:** `ec1f099..6bdc031`: token font trong `src/app/globals.css`, Google Fonts `@import`, ba component admin dùng token heading, unit test token và E2E computed font, cùng các tài liệu đi kèm.
- **Base:** `ec1f0998aa3ef0253ca45bf4475d2128e591ecca` | **Head:** `6bdc0312638c29e666ebda5e0008e23be0427aa1`
- **Prompt nguyên văn:** xem `AI_LOG.md` mục `2026-11-30 22:30:00 +07:00 - Chuẩn hoá font Lexend và Source Sans 3`.

## Phương pháp

- Reviewer độc lập (subagent `general`, read-only) đọc `docs/superpowers/plans/2026-11-30-font-standardization.md`, spec cùng ngày, `docs/MOCKUPS.md`, `AGENTS.md`, rồi tự chạy `git diff`, `git show`, grep và đọc bundle CSS đã build (`.next/static/chunks/*.css`) để kiểm tra thứ tự `@import`, thứ tự layer và class `font-[family-name:...]`.
- Reviewer không chạy Playwright vì lệnh sẽ ghi `test-results/`, phạm vi read-only.
- Controller đọc lại từng phát hiện trên source thật trước khi quyết định, tái hiện C1 bằng `git show 3aad27d:e2e/shared-layout.spec.ts` (dòng 482), chạy RED/GREEN cho I2 và chạy lại bộ check từ trạng thái sạch.
- Không có phát hiện nào bị bỏ im lặng: mọi mục dưới đây đều có quyết định Accepted hoặc Rejected kèm lý do.

## Phát hiện và quyết định

| # | Mức độ · file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|---|---|---|
| C1 | Critical · `e2e/shared-layout.spec.ts:482` (tại `3aad27d`) | `git show 3aad27d:e2e/shared-layout.spec.ts` dòng 482 còn `toMatch(/mono/i)`; h1 giờ là `Lexend, ...` nên test phải fail ở commit được review. | **Accepted** — sửa thành `/Lexend/i` trong `bd0f5b3`; focused E2E 4/4 rồi full E2E 68/68 `EXIT=0`. |
| I1 | Important · `e2e/shared-layout.spec.ts:3-16` | `getComputedStyle().fontFamily` trả danh sách khai báo, không chứng minh file font đã tải; Google 404, CSP chặn hoặc offline vẫn pass. | **Accepted một phần** — ghi rõ giới hạn này trong spec (mục Verification) và trong `AI_LOG`; chưa thêm `document.fonts.check` vì phụ thuộc network tới Google và repo chưa có CI, dễ flaky. Việc tải thật đã kiểm tra thủ công trên `next dev`: body `"Source Sans 3", ...`, h1 `Lexend, ...`, console 0 error. |
| I2 | Important · `src/app/globals.css:98-107` | Rule `h1..nav, button` không nằm trong layer nên thắng mọi utility Tailwind; `font-mono` đặt trên button/nav sau này sẽ bị nuốt. | **Accepted** — chuyển `body` và rule heading vào `@layer base` trong `bd0f5b3`; thêm unit test RED (`expected -1 to be >= 0`) rồi GREEN. |
| I3 | Important · `docs/PERFORMANCE.md:69,74` | Ngân sách ghi "preload font chính" nhưng bản này dùng `@import` + `display=swap`, chưa preload; chưa ghi lý do vượt ngân sách. | **Accepted** — ghi lý do và cách xử lý ngay dưới bảng ngân sách trong `6bdc031`; số liệu vẫn chỉ nằm ở `PERFORMANCE.md`. |
| I4 | Important · `AI_LOG.md` | Thiếu entry cho thay đổi này. | **Accepted** — entry mới được prepend trong commit tài liệu review này. |
| I5 | Important · `docs/ARCHITECTURE.md:58` | Câu "chỉ giữ import Tailwind ..., không font Geist" không còn đúng; version Tailwind ghi 4.3.3 trong khi `package.json` là 4.3.5. | **Accepted** — cập nhật cả hai trong `6bdc031`. |
| I6 | Important · nhánh và PR | Commit nằm trên nhánh mới đặt chồng lên nhánh của PR #21, vi phạm AGENTS §8 và tốn budget PR. | **Accepted** — fast-forward `design/admin-teacher-antjewelry` lên head mới và push vào PR #21; không mở PR mới. |
| M1 | Minor · `docs/MOCKUPS.md:32,133` | Tại `3aad27d` tài liệu vẫn nói `globals.css` dùng system font stack. | **Accepted** — cập nhật trong `6bdc031`. |
| M2 | Minor · spec/plan "4 component admin" | `StatusBadge` và `RoleSwitch` không có class font nào; spec liệt kê thừa, dễ hiểu là bỏ sót. | **Accepted** — spec ghi rõ chỉ sửa `PageHeader`, `SectionCard`, `AppShell`, kèm lý do `font-[var(--font-heading)]` bị Tailwind hiểu là `font-weight`. |
| M3 | Minor · `src/features/shared/components/ui.tokens.test.ts:72` | `toContain('system-ui')` pass với bất kỳ lần xuất hiện nào, không bắt được việc mất fallback trong token. | **Accepted** — assert nguyên giá trị `--font-heading`/`--font-body` trong `80a4858`. |
| M4 | Minor · chưa có test cho nửa `nav, button` của rule | Phần rule ảnh hưởng rộng nhất không có assertion nào. | **Accepted** — E2E kiểm thêm computed font của `nav` và button `Chuyển đổi vai trò` trong `80a4858`. |
| M5 | Minor · trùng lặp assertion h1 ở hai test | Font h1 được kiểm ở cả test font toàn cục và test `/teacher/questions`. | **Rejected** — test đầu là guard cho token toàn cục trên một trang, test sau có từ trước và là guard cho trang admin cụ thể; gộp sẽ mất một trong hai phạm vi. |
| M6 | Minor · nên tách `e2e/typography.spec.ts` | Test font nằm trong `shared-layout.spec.ts`. | **Rejected** — font là một phần của layout dùng chung và dùng cùng fixture/viewport của file này; tách file không thêm giá trị và làm suite chậm thêm một lần khởi động. |
| M7 | Minor · `docs/SECURITY.md:51` | Khi thêm CSP phải cho phép hai origin font, nếu không font rơi về fallback mà không báo. | **Accepted** — thêm một câu trong `6bdc031`. |

## Không đánh giá

- Google Fonts như request bên thứ ba (lộ IP người học): plan/spec đã chọn phương án A thay vì `next/font`, CSP đang được defer ở `SECURITY.md`; đây là quyết định riêng, không xử lý trong PR này.
- Độ phủ tiếng Việt của Lexend/Source Sans 3: css2 trả `unicode-range` theo subset; không có bằng chứng thiếu glyph và không kiểm chứng được offline.
- Các trang không thuộc admin cũng đổi font: đúng ý định vì thay đổi nằm ở `globals.css` toàn cục, không scope riêng admin.
- Đổi size/line-height/weight theo board: content/layout nằm ngoài phạm vi đã chốt.
- Spec cũ có ngày tháng còn nhắc `font-mono` (`2026-11-30-admin-teacher-antjewelry-design.md`, `2026-11-27-student-mock-pages-design.md`): là bản ghi lịch sử, đã bị spec mới thay thế.
- Self-host font hoặc `next/font`: bị plan loại trừ.
- Xoá `--font-stack-sans`: đã grep sạch, không còn tham chiếu nên không cần alias tương thích.
- Hành vi HMR của `@import` remote trên `next dev`: chỉ kiểm tra bundle production.
- Span đồng hồ dùng `font-mono`: đã xác nhận là `<span>`, không bị rule `button` ảnh hưởng.

## Đối chiếu checklist với bằng chứng

| Tuyên bố | Test hoặc output | Kết quả |
|---|---|---|
| `body` computed font chứa `Source Sans 3` | `e2e/shared-layout.spec.ts:3-24` trong `npm run test:e2e` | đạt/pass |
| `h1` computed font chứa `Lexend` | cùng test trên, cả chromium 1440x900 và Pixel 7 | đạt/pass |
| `nav` và `button` dùng font heading | cùng test, assertion bổ sung trong `80a4858` | đạt/pass |
| Không còn `font-mono` trong component admin | unit `component admin dùng token heading thay vì font-mono`; grep chỉ còn `Timer.tsx` | đạt/pass |
| Google `@import` không làm build fail | `npm run build` `EXIT=0` khi không cần network | đạt/pass |
| Fallback system còn nguyên | unit `khai báo font heading/body với fallback hệ thống` | đạt/pass |
| Rule font cho phép utility ghi đè | unit `quy tắc font toàn cục nằm trong @layer base...` | đạt/pass |
| Ngôn ngữ và hex | `npm run check:language`, grep `#[0-9a-fA-F]` trong `.tsx` | đạt/pass |
| Bộ check từ trạng thái sạch | `rm -rf .next`, `npm ci`, toàn bộ script check, `npm run test:e2e` | đạt/pass |

## Output kiểm chứng

Toàn bộ stdout/stderr của bộ check chạy từ trạng thái sạch tại Head `6bdc0312638c29e666ebda5e0008e23be0427aa1`:

```text
# Clean verification for font standardization

$ rm -rf .next
EXIT=0


$ npm ci

added 403 packages, and audited 410 packages in 3m

154 packages are looking for funding
  run `npm fund` for details

found 0 vulnerabilities
npm warn deprecated eslint@9.39.5: This version is no longer supported. Please see https://eslint.org/version-support for other options.

EXIT=0 (166.0s)

$ npm run lint

> test-site@0.1.0 lint
> eslint


EXIT=0 (59.1s)

$ npm run typecheck

> test-site@0.1.0 typecheck
> next typegen && tsc --noEmit

Generating route types...
✓ Types generated successfully

EXIT=0 (10.1s)

$ npm run format:check

> test-site@0.1.0 format:check
> prettier --check .

Checking formatting...
All matched files use Prettier code style!

EXIT=0 (2.8s)

$ npm run check:language

> test-site@0.1.0 check:language
> node scripts/check-language.mjs

All tracked text files use Vietnamese and English letters only.

EXIT=0 (1.6s)

$ npm test

> test-site@0.1.0 test
> vitest run


 RUN  v5.1.2 C:/Users/Hello/.local/share/opencode/worktree/cd892e/nimble-cabin


 Test Files  5 passed (5)
      Tests  27 passed (27)
   Start at  22:30:01
   Duration  1.17s (transform 52%, import 34%, tests 8%, worker 5%)


EXIT=0 (6.4s)

$ npm run build

> test-site@0.1.0 build
> next build

▲ Next.js 16.4.6 (Turbopack)
✓ Running next.config.ts took 59ms
- Cache Components enabled
- Partial Prefetching enabled

  Creating an optimized production build ...
✓ Compiled successfully in 13.1s
  Running TypeScript ...
  Finished TypeScript in 10.3s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/14) ...
  Generating static pages using 7 workers (3/14) 
  Generating static pages using 7 workers (6/14) 
  Generating static pages using 7 workers (10/14) 
✓ Generating static pages using 7 workers (14/14) in 1658ms
  Finalizing page optimization ...

Route (app)
┌ ○ /
├ ○ /_not-found
├ f /admin/users
├   /admin/users/[userId]
│ └ ◐ /admin/users/[userId]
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


EXIT=0 (30.3s)

$ npm run typecheck (sau build)

> test-site@0.1.0 typecheck
> next typegen && tsc --noEmit

Generating route types...
✓ Types generated successfully

EXIT=0 (5.8s)

$ npm run test:e2e

> test-site@0.1.0 test:e2e
> playwright test


Running 68 tests using 4 workers

  ok  2 [chromium] › e2e\routes.spec.ts:11:3 › /login returns 200 and shows Vietnamese content (3.3s)
  ok  3 [chromium] › e2e\routes.spec.ts:11:3 › /admin/users returns 200 and shows Vietnamese content (5.7s)
  ok  1 [chromium] › e2e\routes.spec.ts:11:3 › /exams returns 200 and shows Vietnamese content (5.6s)
  ok  4 [chromium] › e2e\routes.spec.ts:11:3 › /teacher/questions returns 200 and shows Vietnamese content (5.7s)
  ok  5 [chromium] › e2e\routes.spec.ts:18:1 › /attempts/unknown shows the generic 404 page (3.5s)
  ok  7 [chromium] › e2e\shared-layout.spec.ts:30:1 › /teacher/questions shows the shared teacher navigation (2.9s)
  ok  8 [chromium] › e2e\shared-layout.spec.ts:45:1 › /admin/users shows the shared admin navigation (2.8s)
  ok  6 [chromium] › e2e\shared-layout.spec.ts:3:1 › body dùng Source Sans 3 và heading dùng Lexend (3.4s)
  ok  9 [chromium] › e2e\shared-layout.spec.ts:59:1 › /teacher/exams shows matching desktop and mobile rows (2.7s)
  ok 10 [chromium] › e2e\shared-layout.spec.ts:69:1 › /admin/users?state=empty shows the empty status (4.0s)
  ok 11 [chromium] › e2e\shared-layout.spec.ts:80:1 › /admin/users?state=error shows the error alert (4.2s)
  ok 12 [chromium] › e2e\shared-layout.spec.ts:91:1 › /admin/users?state=empty keeps the query-less nav link active (4.3s)
  ok 13 [chromium] › e2e\shared-layout.spec.ts:102:1 › drawer closes and drops dialog semantics when the viewport reaches lg (6.8s)
  ok 15 [chromium] › e2e\shared-layout.spec.ts:138:1 › /attempts/a-1 navigator keeps answer status without a visual check mark (6.1s)
  ok 14 [chromium] › e2e\shared-layout.spec.ts:124:1 › drawer link click returns focus to the open button (7.4s)
  ok 16 [chromium] › e2e\shared-layout.spec.ts:157:1 › /attempts/e-1 question navigator grid fits at 1000px (8.8s)
  ok 18 [chromium] › e2e\shared-layout.spec.ts:259:1 › /attempts/e-1 toggles the review flag on the current question (6.5s)
  ok 17 [chromium] › e2e\shared-layout.spec.ts:237:1 › /attempts/a-1/result?state=locked shows the locked answer screen (9.1s)
  ok 19 [chromium] › e2e\shared-layout.spec.ts:282:1 › /attempts/e-1 desktop sidebar matches the D2 attempt mockup (6.7s)
  ok 20 [chromium] › e2e\shared-layout.spec.ts:310:1 › /attempts/e-1 question sheet works at Pixel 7 width (5.5s)
  ok 21 [chromium] › e2e\shared-layout.spec.ts:337:1 › /admin/users desktop uses a fixed sidebar with an active link (3.8s)
  ok 24 [chromium] › e2e\shared-layout.spec.ts:481:1 › /admin/users uses one uppercase h1 and a named table section with badges (4.0s)
  ok 23 [chromium] › e2e\shared-layout.spec.ts:463:1 › /teacher/exams marks the query link active after client navigation (5.6s)
  ok 22 [chromium] › e2e\shared-layout.spec.ts:406:1 › /admin/users mobile drawer opens, closes and restores focus (6.7s)
  ok 25 [chromium] › e2e\shared-layout.spec.ts:517:1 › /teacher/questions uses one uppercase h1 and a named table section with badges (4.0s)
  ok 26 [chromium] › e2e\shared-layout.spec.ts:546:1 › /teacher/exams?mode=create exposes VR-06 and VR-07 input bounds (3.2s)
  ok 27 [chromium] › e2e\shared-layout.spec.ts:557:1 › /teacher/exams?mode=create keeps the title required (2.2s)
  ok 29 [chromium] › e2e\shared-layout.spec.ts:578:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (5.3s)
  ok 30 [chromium] › e2e\shared-layout.spec.ts:591:1 › /teacher/exams?mode=create marks both time inputs invalid when one is missing (4.5s)
  ok 31 [chromium] › e2e\shared-layout.spec.ts:612:1 › /teacher/exams?mode=create rejects closesAt not after opensAt (4.2s)
  ok 28 [chromium] › e2e\shared-layout.spec.ts:565:1 › /teacher/exams?mode=create rejects a duration outside 1-480 (6.7s)
  ok 32 [chromium] › e2e\shared-layout.spec.ts:624:1 › /teacher/exams?mode=create accepts a past opensAt with a later closesAt (2.6s)
  ok 34 [chromium] › e2e\shared-layout.spec.ts:653:1 › /teacher/exams?mode=create keeps question checkboxes centered and unshrunk (3.2s)
  ok 33 [chromium] › e2e\shared-layout.spec.ts:639:1 › /admin/users switches between mobile cards and desktop table at md (3.5s)
  ok 37 [pixel7] › e2e\routes.spec.ts:11:3 › /exams returns 200 and shows Vietnamese content (3.1s)
  ok 35 [pixel7] › e2e\routes.spec.ts:11:3 › /admin/users returns 200 and shows Vietnamese content (3.8s)
  ok 36 [pixel7] › e2e\routes.spec.ts:11:3 › /teacher/questions returns 200 and shows Vietnamese content (3.8s)
  ok 38 [pixel7] › e2e\routes.spec.ts:11:3 › /login returns 200 and shows Vietnamese content (4.2s)
  ok 41 [pixel7] › e2e\shared-layout.spec.ts:30:1 › /teacher/questions shows the shared teacher navigation (2.2s)
  ok 42 [pixel7] › e2e\shared-layout.spec.ts:45:1 › /admin/users shows the shared admin navigation (1.8s)
  ok 39 [pixel7] › e2e\routes.spec.ts:18:1 › /attempts/unknown shows the generic 404 page (3.9s)
  ok 40 [pixel7] › e2e\shared-layout.spec.ts:3:1 › body dùng Source Sans 3 và heading dùng Lexend (3.7s)
  ok 43 [pixel7] › e2e\shared-layout.spec.ts:59:1 › /teacher/exams shows matching desktop and mobile rows (2.1s)
  ok 44 [pixel7] › e2e\shared-layout.spec.ts:69:1 › /admin/users?state=empty shows the empty status (2.5s)
  ok 45 [pixel7] › e2e\shared-layout.spec.ts:80:1 › /admin/users?state=error shows the error alert (2.3s)
  ok 46 [pixel7] › e2e\shared-layout.spec.ts:91:1 › /admin/users?state=empty keeps the query-less nav link active (2.9s)
  ok 47 [pixel7] › e2e\shared-layout.spec.ts:102:1 › drawer closes and drops dialog semantics when the viewport reaches lg (3.3s)
  ok 49 [pixel7] › e2e\shared-layout.spec.ts:138:1 › /attempts/a-1 navigator keeps answer status without a visual check mark (3.5s)
  ok 50 [pixel7] › e2e\shared-layout.spec.ts:157:1 › /attempts/e-1 question navigator grid fits at 1000px (3.2s)
  ok 48 [pixel7] › e2e\shared-layout.spec.ts:124:1 › drawer link click returns focus to the open button (5.4s)
  ok 51 [pixel7] › e2e\shared-layout.spec.ts:237:1 › /attempts/a-1/result?state=locked shows the locked answer screen (3.0s)
  ok 52 [pixel7] › e2e\shared-layout.spec.ts:259:1 › /attempts/e-1 toggles the review flag on the current question (2.7s)
  ok 53 [pixel7] › e2e\shared-layout.spec.ts:282:1 › /attempts/e-1 desktop sidebar matches the D2 attempt mockup (3.2s)
  ok 55 [pixel7] › e2e\shared-layout.spec.ts:337:1 › /admin/users desktop uses a fixed sidebar with an active link (2.5s)
  ok 54 [pixel7] › e2e\shared-layout.spec.ts:310:1 › /attempts/e-1 question sheet works at Pixel 7 width (2.9s)
  ok 56 [pixel7] › e2e\shared-layout.spec.ts:406:1 › /admin/users mobile drawer opens, closes and restores focus (3.2s)
  ok 59 [pixel7] › e2e\shared-layout.spec.ts:517:1 › /teacher/questions uses one uppercase h1 and a named table section with badges (2.1s)
  ok 58 [pixel7] › e2e\shared-layout.spec.ts:481:1 › /admin/users uses one uppercase h1 and a named table section with badges (2.9s)
  ok 57 [pixel7] › e2e\shared-layout.spec.ts:463:1 › /teacher/exams marks the query link active after client navigation (3.9s)
  ok 60 [pixel7] › e2e\shared-layout.spec.ts:546:1 › /teacher/exams?mode=create exposes VR-06 and VR-07 input bounds (2.8s)
  ok 61 [pixel7] › e2e\shared-layout.spec.ts:557:1 › /teacher/exams?mode=create keeps the title required (2.6s)
  ok 62 [pixel7] › e2e\shared-layout.spec.ts:565:1 › /teacher/exams?mode=create rejects a duration outside 1-480 (2.5s)
  ok 63 [pixel7] › e2e\shared-layout.spec.ts:578:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (3.1s)
  ok 65 [pixel7] › e2e\shared-layout.spec.ts:612:1 › /teacher/exams?mode=create rejects closesAt not after opensAt (3.3s)
  ok 66 [pixel7] › e2e\shared-layout.spec.ts:624:1 › /teacher/exams?mode=create accepts a past opensAt with a later closesAt (2.8s)
  ok 64 [pixel7] › e2e\shared-layout.spec.ts:591:1 › /teacher/exams?mode=create marks both time inputs invalid when one is missing (3.4s)
  ok 67 [pixel7] › e2e\shared-layout.spec.ts:639:1 › /admin/users switches between mobile cards and desktop table at md (2.2s)
  ok 68 [pixel7] › e2e\shared-layout.spec.ts:653:1 › /teacher/exams?mode=create keeps question checkboxes centered and unshrunk (1.3s)

  68 passed (1.3m)
(node:17392) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:16780) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:4440) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:13980) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:5128) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:15516) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:17188) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:9792) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)

EXIT=0 (83.1s)
```
