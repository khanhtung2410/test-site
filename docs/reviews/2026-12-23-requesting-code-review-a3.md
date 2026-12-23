# Code review ? A3 timer expiry overlay (2026-12-23)

- **Skill:** requesting-code-review
- **Ph?m vi:** S?a A3 sau PR #101: d?ng `expiresAt` m?i nh?t t? `/clock` cho c? header v? sidebar, gi? overlay "?ang ch?t b?i..." ??n khi server x?c nh?n terminal, th?m th? l?i ngay khi flush/m?ng c?n d?, ??t `inert` cho n?n khi overlay hi?n.
- **Base:** 582fb0d2acfa04410c3e989f06da386307afecf0 | **Head:** 51020481abcb8c1a30c1a8dd8e5d95c7a11e7d4b
- **Prompt nguy?n v?n:** xem `AI_LOG.md` m?c `2026-12-23 - A3 timer expiry overlay retry inert`.

## Ph??ng ph?p

Self-review (requesting-code-review). ??c l?i source th?t: `src/features/attempts/components/AttemptView.tsx`, `AttemptHeader.tsx`, `Timer.tsx`, `AttemptView.test.tsx`, `src/app/api/attempts/[attemptId]/clock/route.ts`, `docs/SPEC.md`, `docs/ARCHITECTURE.md`. Ch?y unit test ??/xanh c? m?c ti?u, mutation proof tay m?t guard, r?i ch?y full check set t? tr?ng th?i s?ch.

## Ph?t hi?n v? quy?t ??nh

| # | M?c ?? ? file:line | C?ch t?i hi?n / ?nh h??ng | Quy?t ??nh |
|---|---|---|---|
| 1 | Important ? `src/features/attempts/components/AttemptView.tsx:303-357` | Tr??c s?a, khi `/clock` tr? l?i ho?c flush c?n d? sau khi h?t gi?, code ??t `finishing=false` v? b? overlay; ng??i d?ng c? th? t??ng ch?a h?t gi? v? kh?ng c? ???ng th? l?i ngay. | **Accepted (s?a trong nh?nh n?y):** gi? `finishing=true` khi ch?a terminal, retry m?i 1 gi?y v? n?t "Th? l?i ngay" g?i `resyncClock`. |
| 2 | Important ? `src/features/attempts/components/AttemptHeader.tsx:74-81` | Header d?ng `attempt.expiresAt` g?c n?n c? th? l?ch v?i sidebar khi `/clock` tr? `expiresAt` m?i; hai timer kh?ng c?ng ngu?n. | **Accepted (s?a trong nh?nh n?y):** truy?n `clientExpiresAt` v?o `AttemptHeader` v? d?ng cho `Timer`. |
| 3 | Minor (a11y) ? `src/features/attempts/components/AttemptView.tsx:689-733` | Overlay ch?t b?i tr??c ?? kh?ng ??t `inert` l?n n?n; focus b?n ph?m c? th? ch?m ph?n l?m b?i ph?a sau. | **Accepted (s?a trong nh?nh n?y):** b?c n?n trong `<div inert={backgroundInert}>`, overlay l? sibling kh?ng inert. |
| 4 | Minor ? `src/features/attempts/components/AttemptView.tsx:306-365` | Khi `/clock` ?ang bay v? timer local ch?m 0, `handleTimeUp` c? th? b? b? l? n?u kh?ng c? h?ng ??i. | **Accepted (s?a trong nh?nh n?y):** `clockPendingRef` + ch?y l?i `resyncClock` ? `finally`; `expiryHandledRef` tr?nh b?n l?p. |

## Kh?ng ??nh gi?

- Kh?ng ??i schema DB, API contract, scoring, hay quy?n truy c?p server-side.
- Kh?ng ??nh gi? UX copy ngo?i overlay hi?n c?.

## ??i chi?u checklist v?i b?ng ch?ng

| Tuy?n b? | Test ho?c output | K?t qu? |
|---|---|---|
| M?t ngu?n `expiresAt` m?i nh?t cho header + sidebar + l?ch ch?t | `AttemptView.test.tsx` "d?ng expiresAt m?i nh?t..." | ??t |
| Gi? overlay ??n khi server x?c nh?n terminal | `AttemptView.test.tsx` "gi? tr?ng th?i ch?t b?i t?i khi m?y ch? b?o tr?ng th?i k?t th?c" | ??t |
| Retry ngay khi flush d? / clock l?i | `AttemptView.test.tsx` "gi? overlay v? cho th? l?i ngay khi flush ch?t b?i c?n d?", "gi? tr?ng th?i ch?t b?i v? cho th? l?i khi kh?ng g?i ???c m?y ch?" | ??t |
| N?n inert khi overlay hi?n | `AttemptView.test.tsx` "??t inert cho ph?n n?n..." | ??t |
| Mutation proof (guard clear finishing khi flush ch?a xong) | Log mutation b?n d??i | ??t (test ?? EXIT=1) |

## Output ki?m ch?ng

### Mutation proof

```text
$ vitest (mutated) -t overlay

 RUN  v5.1.2 D:/thuc tap/test-site

 ❯ |unit| src/features/attempts/components/AttemptView.test.tsx (21 tests | 1 failed | 19 skipped) 237ms
   ❯ AttemptView (21)
     × giữ overlay và cho thử lại ngay khi flush chốt bài còn dở 150ms

 Test Files  1 failed (1)
      Tests  1 failed | 1 passed | 19 skipped (21)
   Start at  15:06:22
   Duration  2.63s (environment 61%, setup 20%, tests 11%, import 5%, transform 3%)


⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  |unit| src/features/attempts/components/AttemptView.test.tsx > AttemptView > giữ overlay và cho thử lại ngay khi flush chốt bài còn dở
Error: expect(element).toBeInTheDocument()

element could not be found in the document
 ❯ src/features/attempts/components/AttemptView.test.tsx:521:59
    519|       render(<AttemptView attempt={attempt} questions={questions} titl…
    520|
    521|       expect(await screen.findByText('Đang chốt bài...')).toBeInTheDoc…
       |                                                           ^
    522|       const retry = await screen.findByRole('button', { name: 'Thử lại…
    523|       expect(router.replace).not.toHaveBeenCalled();

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯


EXIT=1
```

### Full check set (clean-state: rm -rf .next, npm ci)

```text
$ npm.cmd run lint

> test-site@0.1.0 lint
> eslint


EXIT=0

$ npm.cmd run typecheck

> test-site@0.1.0 typecheck
> next typegen && tsc --noEmit

Generating route types...
✓ Types generated successfully

EXIT=0

$ test

> test-site@0.1.0 test
> vitest run


 RUN  v5.1.2 D:/thuc tap/test-site


 Test Files  67 passed (67)
      Tests  544 passed (544)
   Start at  14:41:12
   Duration  107.48s (setup 37%, environment 31%, tests 21%, import 8%, transform 2%, worker 1%)


EXIT=0

$ npm.cmd run format:check

> test-site@0.1.0 format:check
> prettier --check .

Checking formatting...
All matched files use Prettier code style!

EXIT=0

$ npm.cmd run check:language

> test-site@0.1.0 check:language
> node scripts/check-language.mjs

All tracked text files use Vietnamese and English letters only.

EXIT=0

$ npm.cmd audit --audit-level=high
# npm audit report

minimatch  11.0.6 - 11.0.9
minimatch: Proto Key Bypasses Cache-Key Weighting in minimatch's Shared Matcher Cache - https://github.com/advisories/GHSA-3924-r96c-gp9w
fix available via `npm audit fix`
node_modules/minimatch

1 low severity vulnerability

To address all issues, run:
  npm audit fix

EXIT=0

$ npm.cmd run build

> test-site@0.1.0 build
> prisma generate && next build


✔ Generated Prisma Client (7.10.1) to .\src\generated\prisma in 327ms

▲ Next.js 16.5.1 (Turbopack)
- Environments: .env.production, .env
✓ Running next.config.ts took 269ms
- Cache Components enabled
- Partial Prefetching enabled

  Creating an optimized production build ...
✓ Compiled successfully in 10.7s
  Running TypeScript ...
  Finished TypeScript in 17.6s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/22) ...
  Generating static pages using 7 workers (5/22) 
  Generating static pages using 7 workers (10/22) 
  Generating static pages using 7 workers (16/22) 
✓ Generating static pages using 7 workers (22/22) in 1664ms
  Finalizing page optimization ...

Route (app)
┌ ○ /
├ ○ /_not-found
├ f /admin/classes
├   /admin/classes/[classId]
│ └ ◐ /admin/classes/[classId]
├ f /admin/users
├   /admin/users/[userId]
│ └ ◐ /admin/users/[userId]
├ f /api/attempts/[attemptId]/answers
├ f /api/attempts/[attemptId]/clock
├ f /api/auth/logout
├ f /api/health
├   /attempts/[attemptId]
│ └ ◐ /attempts/[attemptId]
├   /attempts/[attemptId]/result
│ └ ◐ /attempts/[attemptId]/result
├ f /exams
├ ○ /login
├ f /results
├ f /teacher/classes
├   /teacher/classes/[classId]
│ └ ◐ /teacher/classes/[classId]
├ f /teacher/exams
├   /teacher/exams/[examId]
│ └ ◐ /teacher/exams/[examId]
├   /teacher/exams/[examId]/results
│ └ ◐ /teacher/exams/[examId]/results
├ f /teacher/questions
├   /teacher/questions/[questionId]
│ └ ◐ /teacher/questions/[questionId]
└ f /teacher/questions/new


○  (Static)             prerendered as static content
◐  (Partial Prerender)  prerendered as static HTML with dynamic server-streamed content
f  (Dynamic)            server-rendered on demand

Loaded Prisma config from prisma.config.ts.

Prisma schema loaded from prisma\schema.prisma.

EXIT=0

$ npm run test:e2e

> test-site@0.1.0 test:e2e
> playwright test


Running 104 tests using 4 workers

  ok   2 [chromium] › e2e\attempt-edge-cases.spec.ts:54:1 › đề bị ẩn giữa lượt: vào thẳng URL lượt đang làm nhận 404 (8.7s)
  ok   3 [chromium] › e2e\admin-classes.spec.ts:74:1 › giao vien truy cap /admin/classes nhan 404 chung (10.6s)
  ok   1 [chromium] › e2e\attempt-edge-cases.spec.ts:6:1 › hai tab nộp cùng lúc: một bản ghi điểm và cùng kết quả (15.1s)
  ok   6 [chromium] › e2e\attempt-edge-cases.spec.ts:124:1 › luot da nop tren de bi an: mo URL luot cam sang trang ket qua (6.3s)
  ok   5 [chromium] › e2e\attempt-edge-cases.spec.ts:69:1 › đáp án ngoại tuyến sau hết giờ không được tính và UI báo rõ (10.2s)
  ok   4 [chromium] › e2e\admin-classes.spec.ts:13:1 › admin tao lop, them hoc vien, gan va go de roi xoa lop (23.9s)
  ok   8 [chromium] › e2e\class-exam-form.spec.ts:5:1 › form de cho phep gan lop va giu lua chon khi sua (15.7s)
  ok   9 [chromium] › e2e\class-management.spec.ts:13:1 › giao vien quan ly lop va thay chan xoa khi lop co de (17.1s)
  ok  10 [chromium] › e2e\k1-answer-leak.spec.ts:78:1 › đề còn mở: không marker đáp án trong HTML, RSC và mọi phản hồi (14.0s)
  ok  13 [chromium] › e2e\routes.spec.ts:12:3 › /exams returns 200 and shows Vietnamese content (6.6s)
  ok  14 [chromium] › e2e\routes.spec.ts:12:3 › /login returns 200 and shows Vietnamese content (1.4s)
  ok  11 [chromium] › e2e\k1-answer-leak.spec.ts:220:1 › hết giờ: không marker đáp án trong phản hồi hết hạn (13.3s)
  ok   7 [chromium] › e2e\class-assignment.spec.ts:5:1 › giao vien gan de cho lop, chi thanh vien thay va bi go khoi lop giua luot van lam tiep nop duoc (32.8s)
  ok  15 [chromium] › e2e\routes.spec.ts:12:3 › /teacher/questions returns 200 and shows Vietnamese content (4.9s)
  ok  16 [chromium] › e2e\routes.spec.ts:12:3 › /admin/users returns 200 and shows Vietnamese content (5.0s)
  ok  17 [chromium] › e2e\routes.spec.ts:22:1 › /attempts/unknown shows the generic 404 page (4.8s)
  ok  12 [chromium] › e2e\keyboard-attempt.spec.ts:22:1 › hoc vien co the lam bai bang ban phim (18.5s)
  ok  19 [chromium] › e2e\shared-layout.spec.ts:33:1 › /teacher/questions shows the shared teacher navigation (4.3s)
  ok  18 [chromium] › e2e\shared-layout.spec.ts:5:1 › body dùng Source Sans 3 và heading dùng Lexend (4.8s)
  ok  20 [chromium] › e2e\shared-layout.spec.ts:51:1 › /admin/users shows the shared admin navigation (5.0s)
  ok  22 [chromium] › e2e\shared-layout.spec.ts:79:1 › /admin/users shows the users table or empty state from real data (5.5s)
  ok  21 [chromium] › e2e\shared-layout.spec.ts:68:1 › /teacher/exams shows matching desktop and mobile rows (7.0s)
  ok  23 [chromium] › e2e\shared-layout.spec.ts:94:1 › /admin/users keeps the nav link active (7.3s)
  ok  24 [chromium] › e2e\shared-layout.spec.ts:102:1 › drawer closes and drops dialog semantics when the viewport reaches lg (8.0s)
  ok  26 [chromium] › e2e\shared-layout.spec.ts:140:1 › /attempts/[attemptId] navigator keeps answer status without a visual check mark (4.8s)
  ok  25 [chromium] › e2e\shared-layout.spec.ts:125:1 › drawer link click returns focus to the open button (6.3s)
  ok  27 [chromium] › e2e\shared-layout.spec.ts:168:1 › /attempts/[attemptId] question navigator grid fits at 1000px (5.2s)
  ok  28 [chromium] › e2e\shared-layout.spec.ts:258:1 › /attempts/[attemptId]/result shows the locked answer screen (4.0s)
  ok  29 [chromium] › e2e\shared-layout.spec.ts:297:1 › /attempts/[attemptId] toggles the review flag on the current question (4.7s)
  ok  30 [chromium] › e2e\shared-layout.spec.ts:325:1 › /attempts/[attemptId] desktop sidebar shows the running timer and progress (4.9s)
  ok  31 [chromium] › e2e\shared-layout.spec.ts:365:1 › /attempts/[attemptId] question sheet works at Pixel 7 width (5.5s)
  ok  32 [chromium] › e2e\shared-layout.spec.ts:398:1 › /admin/users desktop uses a fixed sidebar with an active link (6.0s)
  ok  34 [chromium] › e2e\shared-layout.spec.ts:528:1 › /teacher/exams marks the query link active after client navigation (5.1s)
  ok  33 [chromium] › e2e\shared-layout.spec.ts:470:1 › /admin/users mobile drawer opens, closes and restores focus (6.7s)
  ok  35 [chromium] › e2e\shared-layout.spec.ts:542:1 › /admin/users uses one uppercase h1 and a named table section with badges (5.0s)
  ok  36 [chromium] › e2e\shared-layout.spec.ts:579:1 › /teacher/questions uses one uppercase h1 and a named table section with badges (4.2s)
  ok  37 [chromium] › e2e\shared-layout.spec.ts:605:1 › /teacher/exams?mode=create exposes VR-06 and VR-07 input bounds (4.8s)
  ok  38 [chromium] › e2e\shared-layout.spec.ts:617:1 › /teacher/exams?mode=create keeps the title required (4.8s)
  ok  39 [chromium] › e2e\shared-layout.spec.ts:626:1 › /teacher/exams?mode=create rejects a duration outside 1-480 (6.8s)
  ok  40 [chromium] › e2e\shared-layout.spec.ts:640:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (6.3s)
  ok  41 [chromium] › e2e\shared-layout.spec.ts:654:1 › /teacher/exams?mode=create marks both time inputs invalid when one is missing (6.1s)
  ok  42 [chromium] › e2e\shared-layout.spec.ts:676:1 › /teacher/exams?mode=create rejects closesAt not after opensAt (6.2s)
  ok  43 [chromium] › e2e\shared-layout.spec.ts:689:1 › /teacher/exams?mode=create saves a new exam and lists it (6.4s)
  ok  46 [chromium] › e2e\shared-layout.spec.ts:737:1 › /teacher/exams?mode=create keeps question checkboxes centered and unshrunk (3.8s)
  ok  45 [chromium] › e2e\shared-layout.spec.ts:722:1 › /admin/users switches between mobile cards and desktop table at md (5.4s)
  ok  44 [chromium] › e2e\shared-layout.spec.ts:705:1 › a teacher-created exam appears for the student (8.7s)
  ok  48 [chromium] › e2e\student-attempt.spec.ts:37:1 › tải lại trang giữ nguyên đáp án đã lưu (6.8s)
  ok  47 [chromium] › e2e\student-attempt.spec.ts:10:1 › học viên bắt đầu, trả lời, nộp bài và thấy kết quả thật (8.6s)
  ok  50 [chromium] › e2e\student-attempt.spec.ts:119:1 › hết giờ thì chuyển sang trang kết quả (6.8s)
  ok  51 [chromium] › e2e\teacher-questions.spec.ts:103:1 › teacher thấy danh sách câu hỏi thật từ seed (2.4s)
  ok  52 [chromium] › e2e\teacher-questions.spec.ts:114:1 › teacher mở câu hỏi, sửa và lưu thật vào máy chủ (3.5s)
  ok  54 [pixel7] › e2e\admin-classes.spec.ts:74:1 › giao vien truy cap /admin/classes nhan 404 chung (3.0s)
  ok  56 [pixel7] › e2e\attempt-edge-cases.spec.ts:54:1 › đề bị ẩn giữa lượt: vào thẳng URL lượt đang làm nhận 404 (3.1s)
  ok  55 [pixel7] › e2e\attempt-edge-cases.spec.ts:6:1 › hai tab nộp cùng lúc: một bản ghi điểm và cùng kết quả (6.3s)
  ok  58 [pixel7] › e2e\attempt-edge-cases.spec.ts:124:1 › luot da nop tren de bi an: mo URL luot cam sang trang ket qua (2.9s)
  ok  57 [pixel7] › e2e\attempt-edge-cases.spec.ts:69:1 › đáp án ngoại tuyến sau hết giờ không được tính và UI báo rõ (4.3s)
  ok  49 [chromium] › e2e\student-attempt.spec.ts:56:1 › đáp án chọn ngoại tuyến được đẩy lên khi có mạng lại (23.1s)
  ok  53 [pixel7] › e2e\admin-classes.spec.ts:13:1 › admin tao lop, them hoc vien, gan va go de roi xoa lop (11.8s)
  ok  60 [pixel7] › e2e\class-exam-form.spec.ts:5:1 › form de cho phep gan lop va giu lua chon khi sua (9.2s)
  ok  61 [pixel7] › e2e\k1-answer-leak.spec.ts:78:1 › đề còn mở: không marker đáp án trong HTML, RSC và mọi phản hồi (11.7s)
  ok  63 [pixel7] › e2e\k1-answer-leak.spec.ts:220:1 › hết giờ: không marker đáp án trong phản hồi hết hạn (10.2s)
  ok  62 [pixel7] › e2e\class-management.spec.ts:13:1 › giao vien quan ly lop va thay chan xoa khi lop co de (16.8s)
  ok  59 [pixel7] › e2e\class-assignment.spec.ts:5:1 › giao vien gan de cho lop, chi thanh vien thay va bi go khoi lop giua luot van lam tiep nop duoc (22.7s)
  ok  65 [pixel7] › e2e\routes.spec.ts:12:3 › /exams returns 200 and shows Vietnamese content (3.7s)
  ok  66 [pixel7] › e2e\routes.spec.ts:12:3 › /login returns 200 and shows Vietnamese content (1.1s)
  ok  64 [pixel7] › e2e\keyboard-attempt.spec.ts:22:1 › hoc vien co the lam bai bang ban phim (13.2s)
  ok  67 [pixel7] › e2e\routes.spec.ts:12:3 › /teacher/questions returns 200 and shows Vietnamese content (4.1s)
  ok  68 [pixel7] › e2e\routes.spec.ts:12:3 › /admin/users returns 200 and shows Vietnamese content (3.8s)
  ok  69 [pixel7] › e2e\routes.spec.ts:22:1 › /attempts/unknown shows the generic 404 page (3.6s)
  ok  70 [pixel7] › e2e\shared-layout.spec.ts:5:1 › body dùng Source Sans 3 và heading dùng Lexend (4.9s)
  ok  71 [pixel7] › e2e\shared-layout.spec.ts:33:1 › /teacher/questions shows the shared teacher navigation (4.2s)
  ok  73 [pixel7] › e2e\shared-layout.spec.ts:68:1 › /teacher/exams shows matching desktop and mobile rows (4.2s)
  ok  72 [pixel7] › e2e\shared-layout.spec.ts:51:1 › /admin/users shows the shared admin navigation (4.7s)
  ok  75 [pixel7] › e2e\shared-layout.spec.ts:94:1 › /admin/users keeps the nav link active (4.0s)
  ok  74 [pixel7] › e2e\shared-layout.spec.ts:79:1 › /admin/users shows the users table or empty state from real data (4.9s)
  ok  76 [pixel7] › e2e\shared-layout.spec.ts:102:1 › drawer closes and drops dialog semantics when the viewport reaches lg (4.9s)
  ok  77 [pixel7] › e2e\shared-layout.spec.ts:125:1 › drawer link click returns focus to the open button (5.4s)
  ok  78 [pixel7] › e2e\shared-layout.spec.ts:140:1 › /attempts/[attemptId] navigator keeps answer status without a visual check mark (3.5s)
  ok  79 [pixel7] › e2e\shared-layout.spec.ts:168:1 › /attempts/[attemptId] question navigator grid fits at 1000px (4.1s)
  ok  80 [pixel7] › e2e\shared-layout.spec.ts:258:1 › /attempts/[attemptId]/result shows the locked answer screen (4.5s)
  ok  81 [pixel7] › e2e\shared-layout.spec.ts:297:1 › /attempts/[attemptId] toggles the review flag on the current question (3.9s)
  ok  82 [pixel7] › e2e\shared-layout.spec.ts:325:1 › /attempts/[attemptId] desktop sidebar shows the running timer and progress (4.1s)
  ok  83 [pixel7] › e2e\shared-layout.spec.ts:365:1 › /attempts/[attemptId] question sheet works at Pixel 7 width (4.6s)
  ok  84 [pixel7] › e2e\shared-layout.spec.ts:398:1 › /admin/users desktop uses a fixed sidebar with an active link (5.0s)
  ok  85 [pixel7] › e2e\shared-layout.spec.ts:470:1 › /admin/users mobile drawer opens, closes and restores focus (5.6s)
  ok  86 [pixel7] › e2e\shared-layout.spec.ts:528:1 › /teacher/exams marks the query link active after client navigation (5.4s)
  ok  87 [pixel7] › e2e\shared-layout.spec.ts:542:1 › /admin/users uses one uppercase h1 and a named table section with badges (4.0s)
  ok  88 [pixel7] › e2e\shared-layout.spec.ts:579:1 › /teacher/questions uses one uppercase h1 and a named table section with badges (3.8s)
  ok  89 [pixel7] › e2e\shared-layout.spec.ts:605:1 › /teacher/exams?mode=create exposes VR-06 and VR-07 input bounds (4.2s)
  ok  90 [pixel7] › e2e\shared-layout.spec.ts:617:1 › /teacher/exams?mode=create keeps the title required (5.2s)
  ok  91 [pixel7] › e2e\shared-layout.spec.ts:626:1 › /teacher/exams?mode=create rejects a duration outside 1-480 (5.1s)
  ok  92 [pixel7] › e2e\shared-layout.spec.ts:640:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (5.0s)
  ok  93 [pixel7] › e2e\shared-layout.spec.ts:654:1 › /teacher/exams?mode=create marks both time inputs invalid when one is missing (4.1s)
  ok  94 [pixel7] › e2e\shared-layout.spec.ts:676:1 › /teacher/exams?mode=create rejects closesAt not after opensAt (4.9s)
  ok  95 [pixel7] › e2e\shared-layout.spec.ts:689:1 › /teacher/exams?mode=create saves a new exam and lists it (5.5s)
  ok  97 [pixel7] › e2e\shared-layout.spec.ts:722:1 › /admin/users switches between mobile cards and desktop table at md (4.6s)
  ok  98 [pixel7] › e2e\shared-layout.spec.ts:737:1 › /teacher/exams?mode=create keeps question checkboxes centered and unshrunk (3.8s)
  ok  96 [pixel7] › e2e\shared-layout.spec.ts:705:1 › a teacher-created exam appears for the student (8.3s)
  ok 100 [pixel7] › e2e\student-attempt.spec.ts:37:1 › tải lại trang giữ nguyên đáp án đã lưu (4.0s)
  ok 103 [pixel7] › e2e\teacher-questions.spec.ts:103:1 › teacher thấy danh sách câu hỏi thật từ seed (2.9s)
  ok  99 [pixel7] › e2e\student-attempt.spec.ts:10:1 › học viên bắt đầu, trả lời, nộp bài và thấy kết quả thật (7.9s)
  ok 101 [pixel7] › e2e\student-attempt.spec.ts:56:1 › đáp án chọn ngoại tuyến được đẩy lên khi có mạng lại (5.5s)
  ok 104 [pixel7] › e2e\teacher-questions.spec.ts:114:1 › teacher mở câu hỏi, sửa và lưu thật vào máy chủ (2.5s)
  ok 102 [pixel7] › e2e\student-attempt.spec.ts:119:1 › hết giờ thì chuyển sang trang kết quả (7.4s)

  104 passed (3.2m)
[WebServer] (node:20412) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
[WebServer] (Use `node --trace-warnings ...` to show where the warning was created)
(node:14672) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:6896) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:20132) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:13600) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:9220) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:19824) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:6284) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:11704) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)

EXIT=0
```
