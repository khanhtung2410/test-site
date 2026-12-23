# Code review — siết test A2 cho startAttemptAction (2026-12-22)

- **Skill:** requesting-code-review
- **Phạm vi:** commit `ddde8a9` trên nhánh `fix/a2-start-attempt-action-test` của PR A2. Reviewer độc lập (subagent `general`) đọc diff và toàn bộ `src/features/shared/action-authorization.integration.test.ts`, `src/features/attempts/actions.ts`.
- **Base:** `7eff553` | **Head:** `ddde8a9`
- **Prompt nguyên văn:** xem `AI_LOG.md` mục `2026-12-22 - Sua test A2 cho startAttemptAction`.

## Phương pháp

Load skill `requesting-code-review` bằng id chính xác, dispatch reviewer với BASE_SHA `7eff553`, HEAD_SHA `905a736` (trước khi sửa finding), yêu cầu không sửa file, kiểm tra order-dependency, mutation proof, redirect capture và không suy yếu K8. Reviewer trả 1 finding Important, không có Critical. Sau đó tự đọc lại source thật, sửa finding và chạy lại cả lệnh lọc riêng lẫn toàn file.

## Phát hiện và quyết định

| # | Mức độ · file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|---|---|---|
| 1 | Important · `src/features/shared/action-authorization.integration.test.ts:310` (nguyên nhân `:293-300`) | `startAttemptIdsBefore` được lấy trước khi xoá fixture; toàn file pass chỉ vì các ca `ADMIN`/`TEACHER` bị từ chối xoá fixture trước, còn lọc riêng `-t "STUDENT is allowed"` fail `expected 1 to be 2` (`EXIT=1`). Test phụ thuộc thứ tự và fail vì lệch đếm thay vì vi phạm invariant. | **Accepted (sửa trong PR A2, commit `ddde8a9`):** bỏ biến trước/sau, sau khi xoá fixture assert `after` có đúng 1 lượt `IN_PROGRESS` của `studentId + examId`, id khác fixture cũ, và `nav.lastRedirect === '/attempts/' + created.id`. Chạy lại `-t "STUDENT is allowed"` và toàn file đều `EXIT=0`. |

Reviewer xác nhận không có phát hiện nào khác: `ensureLiveAttempt` không làm suy yếu K8, `nav.lastRedirect` được reset trước mỗi lần gọi nên không rò rỉ giữa các test, và mutation "redirect mà không create/resume" bị bắt.

## Không đánh giá

- Hành vi production của `startAttemptAction`: PR này chỉ siết test K8, không đổi code production.
- CI sau khi mở PR: chưa có kết quả tại thời điểm review; bằng chứng dưới đây là local.

## Đối chiếu checklist với bằng chứng

| Tuyên bố | Test hoặc output | Kết quả |
|---|---|---|
| Ca được phép tạo/resume đúng lượt `IN_PROGRESS` và redirect tới lượt đó | `action-authorization.integration.test.ts` (`STUDENT is allowed`, chạy riêng và toàn file) | `EXIT=0` |
| Mutation "redirect mà không resume" bị bắt | Thay `startAttempt` bằng `attemptId = 'nonexistent-mutant'` → `-t "STUDENT is allowed"` đỏ; hoàn nguyên → xanh | `EXIT=1` → `EXIT=0` |
| Không phụ thuộc thứ tự test | `-t "STUDENT is allowed"` riêng lẻ | `EXIT=0` |
| Không suy yếu K8 (các vai trò bị từ chối vẫn `notFound`) | 31 test trong file | `EXIT=0` |

## Output kiểm chứng

```text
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

$ npm test

> test-site@0.1.0 test
> vitest run


 RUN  v5.1.2 D:/thuc tap/test-site


 Test Files  67 passed (67)
      Tests  540 passed (540)
   Start at  20:33:28
   Duration  92.39s (setup 37%, environment 34%, tests 20%, import 7%, transform 2%, worker 1%)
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

$ npm audit --omit=dev --audit-level=high
found 0 vulnerabilities
EXIT=0

$ npm run build

> test-site@0.1.0 build
> prisma generate && next build


✔ Generated Prisma Client (7.10.1) to .\src\generated\prisma in 357ms

▲ Next.js 16.5.1 (Turbopack)
- Environments: .env.production, .env
✓ Running next.config.ts took 221ms
⚠ No build cache found. Please configure build caching for faster rebuilds. Read more: https://nextjs.org/docs/messages/no-cache
Attention: Next.js now collects completely anonymous telemetry regarding usage.
This information is used to shape Next.js' roadmap and prioritize features.
You can learn more, including how to opt-out if you'd not like to participate in this anonymous program, by visiting the following URL:
https://nextjs.org/telemetry

- Cache Components enabled
- Partial Prefetching enabled

  Creating an optimized production build ...
✓ Compiled successfully in 15.4s
  Running TypeScript ...
  Finished TypeScript in 19.3s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/22) ...
  Generating static pages using 7 workers (5/22) 
  Generating static pages using 7 workers (10/22) 
  Generating static pages using 7 workers (16/22) 
✓ Generating static pages using 7 workers (22/22) in 2.8s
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

$ npm run test:e2e -- --workers=2

> test-site@0.1.0 test:e2e
> playwright test --workers=2


Running 104 tests using 2 workers

  ok   1 [chromium] › e2e\admin-classes.spec.ts:74:1 › giao vien truy cap /admin/classes nhan 404 chung (13.8s)
  ok   3 [chromium] › e2e\attempt-edge-cases.spec.ts:6:1 › hai tab nộp cùng lúc: một bản ghi điểm và cùng kết quả (14.9s)
  ok   4 [chromium] › e2e\attempt-edge-cases.spec.ts:54:1 › đề bị ẩn giữa lượt: vào thẳng URL lượt đang làm nhận 404 (4.7s)
  ok   2 [chromium] › e2e\admin-classes.spec.ts:13:1 › admin tao lop, them hoc vien, gan va go de roi xoa lop (38.6s)
  ok   5 [chromium] › e2e\attempt-edge-cases.spec.ts:69:1 › đáp án ngoại tuyến sau hết giờ không được tính và UI báo rõ (8.2s)
  ok   6 [chromium] › e2e\attempt-edge-cases.spec.ts:124:1 › luot da nop tren de bi an: mo URL luot cam sang trang ket qua (6.4s)
  ok   8 [chromium] › e2e\class-exam-form.spec.ts:5:1 › form de cho phep gan lop va giu lua chon khi sua (18.6s)
  ok   7 [chromium] › e2e\class-assignment.spec.ts:5:1 › giao vien gan de cho lop, chi thanh vien thay va bi go khoi lop giua luot van lam tiep nop duoc (33.3s)
  ok   9 [chromium] › e2e\class-management.spec.ts:13:1 › giao vien quan ly lop va thay chan xoa khi lop co de (22.3s)
  ok  10 [chromium] › e2e\k1-answer-leak.spec.ts:78:1 › đề còn mở: không marker đáp án trong HTML, RSC và mọi phản hồi (15.9s)
  ok  11 [chromium] › e2e\k1-answer-leak.spec.ts:220:1 › hết giờ: không marker đáp án trong phản hồi hết hạn (16.4s)
  ok  13 [chromium] › e2e\routes.spec.ts:12:3 › /exams returns 200 and shows Vietnamese content (6.9s)
  ok  14 [chromium] › e2e\routes.spec.ts:12:3 › /login returns 200 and shows Vietnamese content (1.3s)
  ok  12 [chromium] › e2e\keyboard-attempt.spec.ts:22:1 › hoc vien co the lam bai bang ban phim (21.3s)
  ok  15 [chromium] › e2e\routes.spec.ts:12:3 › /teacher/questions returns 200 and shows Vietnamese content (5.7s)
  ok  16 [chromium] › e2e\routes.spec.ts:12:3 › /admin/users returns 200 and shows Vietnamese content (6.4s)
  ok  17 [chromium] › e2e\routes.spec.ts:22:1 › /attempts/unknown shows the generic 404 page (6.5s)
  ok  18 [chromium] › e2e\shared-layout.spec.ts:5:1 › body dùng Source Sans 3 và heading dùng Lexend (7.6s)
  ok  19 [chromium] › e2e\shared-layout.spec.ts:33:1 › /teacher/questions shows the shared teacher navigation (6.7s)
  ok  20 [chromium] › e2e\shared-layout.spec.ts:51:1 › /admin/users shows the shared admin navigation (6.3s)
  ok  21 [chromium] › e2e\shared-layout.spec.ts:68:1 › /teacher/exams shows matching desktop and mobile rows (7.2s)
  ok  22 [chromium] › e2e\shared-layout.spec.ts:79:1 › /admin/users shows the users table or empty state from real data (5.9s)
  ok  23 [chromium] › e2e\shared-layout.spec.ts:94:1 › /admin/users keeps the nav link active (5.5s)
  ok  24 [chromium] › e2e\shared-layout.spec.ts:102:1 › drawer closes and drops dialog semantics when the viewport reaches lg (7.0s)
  ok  25 [chromium] › e2e\shared-layout.spec.ts:125:1 › drawer link click returns focus to the open button (8.1s)
  ok  26 [chromium] › e2e\shared-layout.spec.ts:140:1 › /attempts/[attemptId] navigator keeps answer status without a visual check mark (5.7s)
  ok  28 [chromium] › e2e\shared-layout.spec.ts:258:1 › /attempts/[attemptId]/result shows the locked answer screen (5.7s)
  ok  27 [chromium] › e2e\shared-layout.spec.ts:168:1 › /attempts/[attemptId] question navigator grid fits at 1000px (6.6s)
  ok  29 [chromium] › e2e\shared-layout.spec.ts:297:1 › /attempts/[attemptId] toggles the review flag on the current question (6.5s)
  ok  30 [chromium] › e2e\shared-layout.spec.ts:325:1 › /attempts/[attemptId] desktop sidebar shows the running timer and progress (6.8s)
  ok  31 [chromium] › e2e\shared-layout.spec.ts:365:1 › /attempts/[attemptId] question sheet works at Pixel 7 width (5.4s)
  ok  32 [chromium] › e2e\shared-layout.spec.ts:398:1 › /admin/users desktop uses a fixed sidebar with an active link (7.6s)
  ok  34 [chromium] › e2e\shared-layout.spec.ts:528:1 › /teacher/exams marks the query link active after client navigation (5.3s)
  ok  33 [chromium] › e2e\shared-layout.spec.ts:470:1 › /admin/users mobile drawer opens, closes and restores focus (8.4s)
  ok  36 [chromium] › e2e\shared-layout.spec.ts:579:1 › /teacher/questions uses one uppercase h1 and a named table section with badges (6.9s)
  ok  35 [chromium] › e2e\shared-layout.spec.ts:542:1 › /admin/users uses one uppercase h1 and a named table section with badges (8.1s)
  ok  38 [chromium] › e2e\shared-layout.spec.ts:617:1 › /teacher/exams?mode=create keeps the title required (4.9s)
  ok  37 [chromium] › e2e\shared-layout.spec.ts:605:1 › /teacher/exams?mode=create exposes VR-06 and VR-07 input bounds (5.7s)
  ok  40 [chromium] › e2e\shared-layout.spec.ts:640:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (7.4s)
  ok  39 [chromium] › e2e\shared-layout.spec.ts:626:1 › /teacher/exams?mode=create rejects a duration outside 1-480 (7.7s)
  ok  42 [chromium] › e2e\shared-layout.spec.ts:676:1 › /teacher/exams?mode=create rejects closesAt not after opensAt (6.6s)
  ok  41 [chromium] › e2e\shared-layout.spec.ts:654:1 › /teacher/exams?mode=create marks both time inputs invalid when one is missing (7.0s)
  ok  43 [chromium] › e2e\shared-layout.spec.ts:689:1 › /teacher/exams?mode=create saves a new exam and lists it (9.2s)
  ok  44 [chromium] › e2e\shared-layout.spec.ts:705:1 › a teacher-created exam appears for the student (10.9s)
  ok  45 [chromium] › e2e\shared-layout.spec.ts:722:1 › /admin/users switches between mobile cards and desktop table at md (7.9s)
  ok  46 [chromium] › e2e\shared-layout.spec.ts:737:1 › /teacher/exams?mode=create keeps question checkboxes centered and unshrunk (7.7s)
  ok  48 [chromium] › e2e\student-attempt.spec.ts:37:1 › tải lại trang giữ nguyên đáp án đã lưu (7.7s)
  ok  47 [chromium] › e2e\student-attempt.spec.ts:10:1 › học viên bắt đầu, trả lời, nộp bài và thấy kết quả thật (10.2s)
  ok  50 [chromium] › e2e\student-attempt.spec.ts:119:1 › hết giờ thì chuyển sang trang kết quả (7.7s)
  ok  51 [chromium] › e2e\teacher-questions.spec.ts:103:1 › teacher thấy danh sách câu hỏi thật từ seed (3.9s)
  ok  52 [chromium] › e2e\teacher-questions.spec.ts:114:1 › teacher mở câu hỏi, sửa và lưu thật vào máy chủ (6.2s)
  ok  49 [chromium] › e2e\student-attempt.spec.ts:56:1 › đáp án chọn ngoại tuyến được đẩy lên khi có mạng lại (24.1s)
  ok  54 [pixel7] › e2e\admin-classes.spec.ts:74:1 › giao vien truy cap /admin/classes nhan 404 chung (5.9s)
  ok  53 [pixel7] › e2e\admin-classes.spec.ts:13:1 › admin tao lop, them hoc vien, gan va go de roi xoa lop (22.7s)
  ok  55 [pixel7] › e2e\attempt-edge-cases.spec.ts:6:1 › hai tab nộp cùng lúc: một bản ghi điểm và cùng kết quả (10.9s)
  ok  56 [pixel7] › e2e\attempt-edge-cases.spec.ts:54:1 › đề bị ẩn giữa lượt: vào thẳng URL lượt đang làm nhận 404 (5.4s)
  ok  57 [pixel7] › e2e\attempt-edge-cases.spec.ts:69:1 › đáp án ngoại tuyến sau hết giờ không được tính và UI báo rõ (6.6s)
  ok  58 [pixel7] › e2e\attempt-edge-cases.spec.ts:124:1 › luot da nop tren de bi an: mo URL luot cam sang trang ket qua (4.1s)
  ok  60 [pixel7] › e2e\class-exam-form.spec.ts:5:1 › form de cho phep gan lop va giu lua chon khi sua (12.4s)
  ok  59 [pixel7] › e2e\class-assignment.spec.ts:5:1 › giao vien gan de cho lop, chi thanh vien thay va bi go khoi lop giua luot van lam tiep nop duoc (25.1s)
  ok  61 [pixel7] › e2e\class-management.spec.ts:13:1 › giao vien quan ly lop va thay chan xoa khi lop co de (17.8s)
  ok  62 [pixel7] › e2e\k1-answer-leak.spec.ts:78:1 › đề còn mở: không marker đáp án trong HTML, RSC và mọi phản hồi (13.1s)
  ok  63 [pixel7] › e2e\k1-answer-leak.spec.ts:220:1 › hết giờ: không marker đáp án trong phản hồi hết hạn (12.9s)
  ok  65 [pixel7] › e2e\routes.spec.ts:12:3 › /exams returns 200 and shows Vietnamese content (4.9s)
  ok  66 [pixel7] › e2e\routes.spec.ts:12:3 › /login returns 200 and shows Vietnamese content (1.3s)
  ok  64 [pixel7] › e2e\keyboard-attempt.spec.ts:22:1 › hoc vien co the lam bai bang ban phim (14.7s)
  ok  67 [pixel7] › e2e\routes.spec.ts:12:3 › /teacher/questions returns 200 and shows Vietnamese content (5.5s)
  ok  68 [pixel7] › e2e\routes.spec.ts:12:3 › /admin/users returns 200 and shows Vietnamese content (5.9s)
  ok  69 [pixel7] › e2e\routes.spec.ts:22:1 › /attempts/unknown shows the generic 404 page (6.2s)
  ok  70 [pixel7] › e2e\shared-layout.spec.ts:5:1 › body dùng Source Sans 3 và heading dùng Lexend (5.6s)
  ok  71 [pixel7] › e2e\shared-layout.spec.ts:33:1 › /teacher/questions shows the shared teacher navigation (6.7s)
  ok  72 [pixel7] › e2e\shared-layout.spec.ts:51:1 › /admin/users shows the shared admin navigation (6.9s)
  ok  73 [pixel7] › e2e\shared-layout.spec.ts:68:1 › /teacher/exams shows matching desktop and mobile rows (5.7s)
  ok  74 [pixel7] › e2e\shared-layout.spec.ts:79:1 › /admin/users shows the users table or empty state from real data (5.8s)
  ok  75 [pixel7] › e2e\shared-layout.spec.ts:94:1 › /admin/users keeps the nav link active (6.6s)
  ok  76 [pixel7] › e2e\shared-layout.spec.ts:102:1 › drawer closes and drops dialog semantics when the viewport reaches lg (7.3s)
  ok  77 [pixel7] › e2e\shared-layout.spec.ts:125:1 › drawer link click returns focus to the open button (6.0s)
  ok  78 [pixel7] › e2e\shared-layout.spec.ts:140:1 › /attempts/[attemptId] navigator keeps answer status without a visual check mark (5.9s)
  ok  79 [pixel7] › e2e\shared-layout.spec.ts:168:1 › /attempts/[attemptId] question navigator grid fits at 1000px (5.7s)
  ok  80 [pixel7] › e2e\shared-layout.spec.ts:258:1 › /attempts/[attemptId]/result shows the locked answer screen (5.3s)
  ok  81 [pixel7] › e2e\shared-layout.spec.ts:297:1 › /attempts/[attemptId] toggles the review flag on the current question (6.5s)
  ok  82 [pixel7] › e2e\shared-layout.spec.ts:325:1 › /attempts/[attemptId] desktop sidebar shows the running timer and progress (7.1s)
  ok  83 [pixel7] › e2e\shared-layout.spec.ts:365:1 › /attempts/[attemptId] question sheet works at Pixel 7 width (6.0s)
  ok  84 [pixel7] › e2e\shared-layout.spec.ts:398:1 › /admin/users desktop uses a fixed sidebar with an active link (8.3s)
  ok  85 [pixel7] › e2e\shared-layout.spec.ts:470:1 › /admin/users mobile drawer opens, closes and restores focus (6.8s)
  ok  86 [pixel7] › e2e\shared-layout.spec.ts:528:1 › /teacher/exams marks the query link active after client navigation (7.1s)
  ok  87 [pixel7] › e2e\shared-layout.spec.ts:542:1 › /admin/users uses one uppercase h1 and a named table section with badges (5.9s)
  ok  88 [pixel7] › e2e\shared-layout.spec.ts:579:1 › /teacher/questions uses one uppercase h1 and a named table section with badges (6.3s)
  ok  89 [pixel7] › e2e\shared-layout.spec.ts:605:1 › /teacher/exams?mode=create exposes VR-06 and VR-07 input bounds (5.3s)
  ok  90 [pixel7] › e2e\shared-layout.spec.ts:617:1 › /teacher/exams?mode=create keeps the title required (6.6s)
  ok  91 [pixel7] › e2e\shared-layout.spec.ts:626:1 › /teacher/exams?mode=create rejects a duration outside 1-480 (8.8s)
  ok  92 [pixel7] › e2e\shared-layout.spec.ts:640:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (11.2s)
  ok  93 [pixel7] › e2e\shared-layout.spec.ts:654:1 › /teacher/exams?mode=create marks both time inputs invalid when one is missing (8.9s)
  ok  94 [pixel7] › e2e\shared-layout.spec.ts:676:1 › /teacher/exams?mode=create rejects closesAt not after opensAt (9.3s)
  ok  95 [pixel7] › e2e\shared-layout.spec.ts:689:1 › /teacher/exams?mode=create saves a new exam and lists it (9.3s)
  ok  97 [pixel7] › e2e\shared-layout.spec.ts:722:1 › /admin/users switches between mobile cards and desktop table at md (6.4s)
  ok  96 [pixel7] › e2e\shared-layout.spec.ts:705:1 › a teacher-created exam appears for the student (11.6s)
  ok  98 [pixel7] › e2e\shared-layout.spec.ts:737:1 › /teacher/exams?mode=create keeps question checkboxes centered and unshrunk (8.8s)
  ok  99 [pixel7] › e2e\student-attempt.spec.ts:10:1 › học viên bắt đầu, trả lời, nộp bài và thấy kết quả thật (10.6s)
  ok 100 [pixel7] › e2e\student-attempt.spec.ts:37:1 › tải lại trang giữ nguyên đáp án đã lưu (6.9s)
  ok 101 [pixel7] › e2e\student-attempt.spec.ts:56:1 › đáp án chọn ngoại tuyến được đẩy lên khi có mạng lại (8.8s)
  ok 102 [pixel7] › e2e\student-attempt.spec.ts:119:1 › hết giờ thì chuyển sang trang kết quả (8.4s)
  ok 103 [pixel7] › e2e\teacher-questions.spec.ts:103:1 › teacher thấy danh sách câu hỏi thật từ seed (9.7s)
  ok 104 [pixel7] › e2e\teacher-questions.spec.ts:114:1 › teacher mở câu hỏi, sửa và lưu thật vào máy chủ (14.2s)

  104 passed (8.3m)
(node:17024) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:11540) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:9248) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:4696) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
EXIT=0
```

## Giới hạn

- Kết quả local chạy trên PostgreSQL `exam_test` và `exam_e2e`; CI trên GitHub là bằng chứng cuối sau khi push.

Link entry AI_LOG: `AI_LOG.md` mục `2026-12-22 - Sua test A2 cho startAttemptAction`.
