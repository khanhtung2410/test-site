# Code review — A1-A5 bug-hunt fixes trên PR #111 (2026-12-24)

- **Skill:** requesting-code-review
- **Phạm vi:** hai commit `09a1a0b` (test) và `d407c3b` (fix) trên nhánh `docs/rule-15-bug-hunt`, xử lý finding mentor A1-A5 ở PR #111: `/clock` 404 vĩnh viễn khi đang chốt bài, thống nhất semantics hidden/expired/terminal, test resume `startAttemptAction`, snapshot nhánh denied, hàng rào khóa thật cho P2003, và kỳ vọng xáo độc lập cho K6. Các finding của review được sửa tiếp trong `44de216`, `776ce7f`, `ebf8948`, `378d769`; lỗi cô lập fixture E2E phát hiện lúc kiểm chứng được sửa trong `468194d` và `673c705`.
- **Base:** `1af303e` | **Head đã review:** `d407c3b` | **Head code cho full check:** `673c705`
- **Prompt nguyên văn:** xem `AI_LOG.md` mục `2026-12-24 - A1-A5 bug-hunt fixes PR 111`.

## Phương pháp

Dispatch subagent `general` theo `code-reviewer.md` của skill `requesting-code-review`, chỉ đọc (không sửa working tree), range `1af303e..d407c3b`. Reviewer đọc `attempt-service.ts`, `clock/route.ts`, `AttemptView.tsx`, test files, `SPEC.md`, `SECURITY.md`, `ARCHITECTURE.md`, `AGENTS.md`. Sau review, implementer tự đọc lại source thật, sửa các finding, chạy mutation proof cho hai guard mới (transient 4xx và thứ tự hidden/terminal của `submitAttemptAction`) rồi chạy lại full check set từ trạng thái sạch.

## Phát hiện và quyết định

| # | Mức độ · file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|---|---|---|
| 1 | Important · `src/features/attempts/actions.ts:127-131` | `submitAttemptAction` kiểm tra `hiddenFromStudents` trước trạng thái/hết hạn nên lượt `IN_PROGRESS` quá hạn hoặc terminal trên đề bị ẩn nhận 404, lệch D-23 và service `submitAttempt` | **Accepted (sửa trong PR #111)** — `submitAttemptAction` gọi thẳng `submitAttempt`; thêm test tích hợp cho lượt còn hạn (404), quá hạn (chốt `EXPIRED`, trả terminal), đã nộp (trả terminal). Mutation đưa kiểm tra hidden lên trước terminal: test đỏ `EXIT=1`; hoàn nguyên xanh `EXIT=0`. |
| 2 | Important · `src/features/attempts/components/AttemptView.test.tsx:898` | Ngoại lệ 408/425/429 của `isPermanentClockFailure` không có test; bỏ điều kiện loại trừ vẫn xanh | **Accepted (sửa trong PR #111)** — thêm `it.each([408, 425, 429])`: giữ overlay/câu hỏi, không redirect, không ghi notice, retry sau 1s rồi 200 chuyển trang kết quả. Mutation bỏ loại trừ: 3 test đỏ `EXIT=1`; hoàn nguyên xanh `EXIT=0`. |
| 3 | Important · `e2e/attempt-edge-cases.spec.ts` | Chưa có E2E cho luồng `/clock` 404 → rời trang → thông báo; test cũ chỉ gọi HTTP trực tiếp | **Accepted (sửa trong PR #111)** — thêm helper `hideExam` và E2E ẩn đề giữa lượt, dispatch `focus`, chờ chuyển `/exams`, thấy `role="alert"`, không còn radio câu hỏi, `/clock` trả 404. |
| 4 | Minor · `exams-client.tsx:35-37`, `LoginForm.tsx:17-19` | Đọc/xóa notice trong `useEffect` không chống StrictMode; effect chạy hai lần làm mất thông báo ở `next dev` | **Accepted (sửa trong PR #111)** — thêm hook `useAttemptAccessNotice` dùng `queueMicrotask` + cờ active để chỉ đọc một lần và không gọi setState đồng bộ trong effect; test hai component render dưới `<StrictMode>`. |
| 5 | Minor · `docs/SECURITY.md:20`, `docs/SPEC.md:89` | T-08 còn câu chặn 404 mọi bề mặt, thiếu ngoại lệ terminal/quá hạn; D-23 nói `/clock` chốt `EXPIRED` trong khi route chỉ trả 200 `EXPIRED` và việc chốt là lazy | **Accepted (sửa trong PR #111)** — cập nhật T-08, T-19 và D-23 cho khớp hành vi thật. |
| 6 | Minor · `src/test/pg-barrier.ts:9-21` | Barrier quét `pg_stat_activity` toàn database nên có thể khớp phiên khác cùng mẫu query | **Rejected** — integration project chạy `fileParallelism: false` trên database `exam_test` riêng và mẫu query đã hẹp theo bảng; lọc theo backend của Prisma cần đổi cấu hình connection/application_name ngoài phạm vi đợt này. Đã ghi vào Giới hạn. |
| 7 | Minor · `admin.integration.test.ts:329-330`, `actions.integration.test.ts:322-323` | `connect()` nằm trước `try` nên lỗi connect thứ hai làm rò client; promise action chưa await có thể gây unhandled rejection khi barrier lỗi | **Accepted (sửa trong PR #111)** — đưa connect vào `try/finally`, đóng client bằng `.catch`, gọi `.catch` trên promise action ở `finally`. |
| 8 | Minor · `attempt-service.integration.test.ts:943-946` | Hai seed ngẫu nhiên với 8 câu có xác suất trùng/thứ tự gốc rất nhỏ nhưng khác 0 | **Accepted (sửa trong PR #111)** — tăng lên 12 câu để giảm xác suất trùng tới mức không đáng kể; vẫn giữ seed ngẫu nhiên thật và ghi chú giới hạn xác suất. |
| 9 | Minor · `AI_LOG.md`, `docs/reviews/` | Thiếu entry AI_LOG và review record cho đợt A1-A5 | **Accepted (sửa trong PR #111)** — thêm entry `AI_LOG.md` và file review này. |
| 10 | Important (phát hiện khi kiểm chứng, không phải từ reviewer) · `e2e/helpers/attempt-fixture.ts:363-368`, `e2e/helpers/class-fixture.ts:146-174`, `e2e/teacher-questions.spec.ts:89-92`, `playwright.config.ts`, `e2e/shared-layout.spec.ts:696,712` | Full E2E chạy song song đỏ 3 ca (`keyboard-attempt`, `admin-classes`, E2E clock 404 mới): fixture xoá `Question`/`Exam`/`User` ngay trong `finally` khi test khác đang đọc danh sách đề/lớp/câu hỏi dùng chung nên Prisma trả quan hệ `null` (`exam.questions[].question.points`, `exam.author.name`). Ngoài ra tên lớp tạo bằng `Date.now().slice(-4/-6)` có thể trùng giữa hai project chạy cùng lúc; và test tạo đề qua UI chọn `.first()` có thể vô tình chọn câu hỏi fixture của test khác làm teardown vướng khóa ngoại. | **Accepted (sửa trong PR #111, commit `468194d` và `673c705`)** — ghi cleanup vào file riêng từng worker (`e2e/helpers/fixture-cleanup.ts`) và xoá sau khi toàn bộ test kết thúc bằng `globalTeardown` (`e2e/global-teardown.ts`), giữ đúng thứ tự xoá cũ; tên lớp thêm hậu tố ngẫu nhiên; test tạo đề chọn đúng câu seed `seed_question_single`; teardown gỡ liên kết `ExamQuestion` trước khi xoá câu fixture. 18 test liên quan chạy lại đạt `EXIT=0`; full check dưới đây đạt. |

## Không đánh giá

- Copy/trình bày thông báo `ATTEMPT_UNAVAILABLE_NOTICE`: spec chỉ yêu cầu thông báo `role="alert"`; không chấm câu chữ/UX.
- Full check và mutation proof do reviewer không tự chạy (không có `DATABASE_URL` trong shell review); implementer chạy lại và dán output dưới đây.
- Fallback P2002/P2034 có sẵn của `startAttemptAction` không lọc hidden exam: không đổi trong diff này; trang đích vẫn 404 server-side nên không lộ thông tin.
- Xử lý 404 có sẵn ở client khi `saveAnswerAction`/`/answers` trả 404: không đổi; response server vẫn là 404 không phân biệt.
- `/clock` chưa đăng nhập trả 404 thay vì redirect login: hành vi API cũ, trang vẫn redirect.
- Khuyến nghị bổ sung `AttemptQuestion`/`AttemptOption` vào snapshot denied: ngoài phạm vi A3 của đợt này; ghi nhận là việc tiếp theo nếu muốn khóa thêm rủi ro K5.

## Đối chiếu checklist với bằng chứng

| Tuyên bố | Test hoặc output | Kết quả |
|---|---|---|
| A1 clock 404 vĩnh viễn dừng retry, ẩn câu hỏi, sang `/exams`, hiện alert, không còn timer | `AttemptView.test.tsx` (permanent 4xx + transient 408/425/429/5xx), `LoginForm.test.tsx`, `exams-client.test.tsx`, E2E `attempt-edge-cases.spec.ts` | pass (output đầy đủ dưới đây) |
| A1 `/clock` thống nhất hidden/expired/terminal với result page | `clock/route.test.ts`, `hidden-attempt.integration.test.ts` | pass |
| A1 mọi bề mặt ghi hidden dùng cùng thứ tự terminal/hết hạn/hidden | `hidden-attempt.integration.test.ts` (`saveAnswer`, `submitAttempt`, `submitAttemptAction`) + mutation đỏ/xanh | pass |
| A2 nhánh resume `startAttemptAction` được test, không xóa attempt | `action-authorization.integration.test.ts` resume test | pass |
| A3 snapshot denied chặt (đếm bằng nhau, fixture trước snapshot, Question/Answer/Attempt/passwordHash/counts) | `action-authorization.integration.test.ts` | pass |
| A4 hàng rào khóa thật trước COMMIT, gỡ bắt P2003 làm test đỏ | `admin.integration.test.ts`, `actions.integration.test.ts`; mutation `EXIT=1` đã ghi trong `AI_LOG.md` | pass |
| A5 thứ tự xáo có kỳ vọng độc lập, khác thứ tự gốc | `attempt-service.integration.test.ts` K6 | pass |
| Rule 15(a): test là code, assertion đủ mạnh | mutation transient 4xx (`EXIT=1`) và hidden/terminal (`EXIT=1`), hoàn nguyên (`EXIT=0`) | pass |
| E2E song song không xoá dữ liệu fixture khi test khác đang đọc | `468194d`; 18 test liên quan `EXIT=0`; full E2E `EXIT=0` dưới đây | pass |
| Full check set từ trạng thái sạch (xóa `.next`, `npm ci`) | output dưới đây | xem output |

## Output kiểm chứng

```text
$ npm ci

added 601 packages, and audited 608 packages in 3m

182 packages are looking for funding
  run `npm fund` for details

1 low severity vulnerability

To address all issues, run:
  npm audit fix

Run `npm audit` for details.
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

$ npm run test

> test-site@0.1.0 test
> vitest run


 RUN  v5.1.2 D:/thuc tap/test-site


 Test Files  68 passed (68)
      Tests  563 passed (563)
   Start at  15:53:23
   Duration  78.99s (environment 36%, setup 31%, tests 19%, import 9%, transform 4%, worker 1%)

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

$ npm run build

> test-site@0.1.0 build
> prisma generate && next build


✔ Generated Prisma Client (7.10.1) to .\src\generated\prisma in 418ms

▲ Next.js 16.5.1 (Turbopack)
- Environments: .env.production, .env
✓ Running next.config.ts took 241ms
- Cache Components enabled
- Partial Prefetching enabled

  Creating an optimized production build ...
✓ Compiled successfully in 15.8s
  Running TypeScript ...
  Finished TypeScript in 21.1s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/22) ...
  Generating static pages using 7 workers (5/22) 
  Generating static pages using 7 workers (10/22) 
  Generating static pages using 7 workers (16/22) 
✓ Generating static pages using 7 workers (22/22) in 1502ms
  Finalizing page optimization ...

Route (app)
┌ ○ /
├ ○ /_not-found
├ &#402; /admin/classes
├   /admin/classes/[classId]
│ └ ◐ /admin/classes/[classId]
├ &#402; /admin/users
├   /admin/users/[userId]
│ └ ◐ /admin/users/[userId]
├ &#402; /api/attempts/[attemptId]/answers
├ &#402; /api/attempts/[attemptId]/clock
├ &#402; /api/auth/logout
├ &#402; /api/health
├   /attempts/[attemptId]
│ └ ◐ /attempts/[attemptId]
├   /attempts/[attemptId]/result
│ └ ◐ /attempts/[attemptId]/result
├ &#402; /exams
├ ○ /login
├ &#402; /results
├ &#402; /teacher/classes
├   /teacher/classes/[classId]
│ └ ◐ /teacher/classes/[classId]
├ &#402; /teacher/exams
├   /teacher/exams/[examId]
│ └ ◐ /teacher/exams/[examId]
├   /teacher/exams/[examId]/results
│ └ ◐ /teacher/exams/[examId]/results
├ &#402; /teacher/questions
├   /teacher/questions/[questionId]
│ └ ◐ /teacher/questions/[questionId]
└ &#402; /teacher/questions/new


○  (Static)             prerendered as static content
◐  (Partial Prerender)  prerendered as static HTML with dynamic server-streamed content
&#402;  (Dynamic)            server-rendered on demand

Loaded Prisma config from prisma.config.ts.

Prisma schema loaded from prisma\schema.prisma.
EXIT=0

$ npm run db:migrate:deploy (exam_e2e)

> test-site@0.1.0 db:migrate:deploy
> prisma migrate deploy

Datasource "db": PostgreSQL database "exam_e2e", schema "public" at "localhost:5432"

6 migrations found in prisma/migrations


No pending migrations to apply.
Loaded Prisma config from prisma.config.ts.

Prisma schema loaded from prisma\schema.prisma.
EXIT=0

$ npm run db:seed (exam_e2e)

> test-site@0.1.0 db:seed
> prisma db seed

Running seed command `tsx prisma/seed.ts` ...
{"users":10,"tags":3,"questions":11,"exams":26,"attempts":8,"attemptQuestions":18,"attemptOptions":48,"attemptAnswers":17,"loginAttempts":586}

The seed command has been executed.
Loaded Prisma config from prisma.config.ts.

EXIT=0

$ npm run test:e2e

> test-site@0.1.0 test:e2e
> playwright test


Running 106 tests using 4 workers

  ok   3 [chromium] › e2e\admin-classes.spec.ts:74:1 › giao vien truy cap /admin/classes nhan 404 chung (23.9s)
  ok   1 [chromium] › e2e\attempt-edge-cases.spec.ts:54:1 › đề bị ẩn giữa lượt: vào thẳng URL lượt đang làm nhận 404 (23.9s)
  ok   2 [chromium] › e2e\attempt-edge-cases.spec.ts:6:1 › hai tab nộp cùng lúc: một bản ghi điểm và cùng kết quả (31.4s)
  ok   6 [chromium] › e2e\attempt-edge-cases.spec.ts:69:1 › đề bị ẩn giữa lượt: đồng bộ /clock nhận 404, rời sang /exams và hiện thông báo (18.3s)
  ok   7 [chromium] › e2e\attempt-edge-cases.spec.ts:150:1 › luot da nop tren de bi an: mo URL luot cam sang trang ket qua (11.4s)
  ok   5 [chromium] › e2e\attempt-edge-cases.spec.ts:95:1 › đáp án ngoại tuyến sau hết giờ không được tính và UI báo rõ (19.1s)
  ok   4 [chromium] › e2e\admin-classes.spec.ts:13:1 › admin tao lop, them hoc vien, gan va go de roi xoa lop (52.2s)
  ok  10 [chromium] › e2e\class-management.spec.ts:13:1 › giao vien quan ly lop va thay chan xoa khi lop co de (21.2s)
  ok   9 [chromium] › e2e\class-exam-form.spec.ts:5:1 › form de cho phep gan lop va giu lua chon khi sua (27.7s)
  ok  11 [chromium] › e2e\k1-answer-leak.spec.ts:78:1 › đề còn mở: không marker đáp án trong HTML, RSC và mọi phản hồi (19.7s)
  ok  14 [chromium] › e2e\routes.spec.ts:12:3 › /exams returns 200 and shows Vietnamese content (6.7s)
  ok  12 [chromium] › e2e\k1-answer-leak.spec.ts:220:1 › hết giờ: không marker đáp án trong phản hồi hết hạn (14.6s)
  ok  15 [chromium] › e2e\routes.spec.ts:12:3 › /login returns 200 and shows Vietnamese content (1.5s)
  ok   8 [chromium] › e2e\class-assignment.spec.ts:5:1 › giao vien gan de cho lop, chi thanh vien thay va bi go khoi lop giua luot van lam tiep nop duoc (41.1s)
  ok  16 [chromium] › e2e\routes.spec.ts:12:3 › /teacher/questions returns 200 and shows Vietnamese content (4.6s)
  ok  17 [chromium] › e2e\routes.spec.ts:12:3 › /admin/users returns 200 and shows Vietnamese content (5.0s)
  ok  13 [chromium] › e2e\keyboard-attempt.spec.ts:22:1 › hoc vien co the lam bai bang ban phim (17.4s)
  ok  18 [chromium] › e2e\routes.spec.ts:22:1 › /attempts/unknown shows the generic 404 page (4.4s)
  ok  19 [chromium] › e2e\shared-layout.spec.ts:5:1 › body dùng Source Sans 3 và heading dùng Lexend (4.5s)
  ok  20 [chromium] › e2e\shared-layout.spec.ts:33:1 › /teacher/questions shows the shared teacher navigation (4.4s)
  ok  22 [chromium] › e2e\shared-layout.spec.ts:68:1 › /teacher/exams shows matching desktop and mobile rows (4.4s)
  ok  21 [chromium] › e2e\shared-layout.spec.ts:51:1 › /admin/users shows the shared admin navigation (4.8s)
  ok  23 [chromium] › e2e\shared-layout.spec.ts:79:1 › /admin/users shows the users table or empty state from real data (5.3s)
  ok  24 [chromium] › e2e\shared-layout.spec.ts:94:1 › /admin/users keeps the nav link active (4.5s)
  ok  25 [chromium] › e2e\shared-layout.spec.ts:102:1 › drawer closes and drops dialog semantics when the viewport reaches lg (5.8s)
  ok  26 [chromium] › e2e\shared-layout.spec.ts:125:1 › drawer link click returns focus to the open button (5.9s)
  ok  27 [chromium] › e2e\shared-layout.spec.ts:140:1 › /attempts/[attemptId] navigator keeps answer status without a visual check mark (5.2s)
  ok  28 [chromium] › e2e\shared-layout.spec.ts:168:1 › /attempts/[attemptId] question navigator grid fits at 1000px (4.8s)
  ok  29 [chromium] › e2e\shared-layout.spec.ts:258:1 › /attempts/[attemptId]/result shows the locked answer screen (4.4s)
  ok  30 [chromium] › e2e\shared-layout.spec.ts:297:1 › /attempts/[attemptId] toggles the review flag on the current question (4.5s)
  ok  31 [chromium] › e2e\shared-layout.spec.ts:325:1 › /attempts/[attemptId] desktop sidebar shows the running timer and progress (5.3s)
  ok  32 [chromium] › e2e\shared-layout.spec.ts:365:1 › /attempts/[attemptId] question sheet works at Pixel 7 width (5.1s)
  ok  33 [chromium] › e2e\shared-layout.spec.ts:398:1 › /admin/users desktop uses a fixed sidebar with an active link (6.3s)
  ok  35 [chromium] › e2e\shared-layout.spec.ts:528:1 › /teacher/exams marks the query link active after client navigation (5.1s)
  ok  36 [chromium] › e2e\shared-layout.spec.ts:542:1 › /admin/users uses one uppercase h1 and a named table section with badges (5.4s)
  ok  34 [chromium] › e2e\shared-layout.spec.ts:470:1 › /admin/users mobile drawer opens, closes and restores focus (7.7s)
  ok  37 [chromium] › e2e\shared-layout.spec.ts:579:1 › /teacher/questions uses one uppercase h1 and a named table section with badges (3.1s)
  ok  38 [chromium] › e2e\shared-layout.spec.ts:605:1 › /teacher/exams?mode=create exposes VR-06 and VR-07 input bounds (5.0s)
  ok  39 [chromium] › e2e\shared-layout.spec.ts:617:1 › /teacher/exams?mode=create keeps the title required (5.5s)
  ok  40 [chromium] › e2e\shared-layout.spec.ts:626:1 › /teacher/exams?mode=create rejects a duration outside 1-480 (6.4s)
  ok  41 [chromium] › e2e\shared-layout.spec.ts:640:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (4.9s)
  ok  43 [chromium] › e2e\shared-layout.spec.ts:676:1 › /teacher/exams?mode=create rejects closesAt not after opensAt (5.5s)
  ok  42 [chromium] › e2e\shared-layout.spec.ts:654:1 › /teacher/exams?mode=create marks both time inputs invalid when one is missing (6.7s)
  ok  44 [chromium] › e2e\shared-layout.spec.ts:689:1 › /teacher/exams?mode=create saves a new exam and lists it (9.5s)
  ok  47 [chromium] › e2e\shared-layout.spec.ts:737:1 › /teacher/exams?mode=create keeps question checkboxes centered and unshrunk (5.0s)
  ok  46 [chromium] › e2e\shared-layout.spec.ts:722:1 › /admin/users switches between mobile cards and desktop table at md (6.0s)
  ok  45 [chromium] › e2e\shared-layout.spec.ts:705:1 › a teacher-created exam appears for the student (11.5s)
  ok  49 [chromium] › e2e\student-attempt.spec.ts:37:1 › tải lại trang giữ nguyên đáp án đã lưu (6.3s)
  ok  50 [chromium] › e2e\student-attempt.spec.ts:56:1 › đáp án chọn ngoại tuyến được đẩy lên khi có mạng lại (6.6s)
  ok  48 [chromium] › e2e\student-attempt.spec.ts:10:1 › học viên bắt đầu, trả lời, nộp bài và thấy kết quả thật (7.8s)
  ok  52 [chromium] › e2e\teacher-questions.spec.ts:103:1 › teacher thấy danh sách câu hỏi thật từ seed (2.4s)
  ok  51 [chromium] › e2e\student-attempt.spec.ts:119:1 › hết giờ thì chuyển sang trang kết quả (8.0s)
  ok  53 [chromium] › e2e\teacher-questions.spec.ts:114:1 › teacher mở câu hỏi, sửa và lưu thật vào máy chủ (4.4s)
  ok  55 [pixel7] › e2e\admin-classes.spec.ts:74:1 › giao vien truy cap /admin/classes nhan 404 chung (3.8s)
  ok  57 [pixel7] › e2e\attempt-edge-cases.spec.ts:54:1 › đề bị ẩn giữa lượt: vào thẳng URL lượt đang làm nhận 404 (4.3s)
  ok  58 [pixel7] › e2e\attempt-edge-cases.spec.ts:69:1 › đề bị ẩn giữa lượt: đồng bộ /clock nhận 404, rời sang /exams và hiện thông báo (5.2s)
  ok  56 [pixel7] › e2e\attempt-edge-cases.spec.ts:6:1 › hai tab nộp cùng lúc: một bản ghi điểm và cùng kết quả (8.7s)
  ok  60 [pixel7] › e2e\attempt-edge-cases.spec.ts:150:1 › luot da nop tren de bi an: mo URL luot cam sang trang ket qua (3.5s)
  ok  59 [pixel7] › e2e\attempt-edge-cases.spec.ts:95:1 › đáp án ngoại tuyến sau hết giờ không được tính và UI báo rõ (6.1s)
  ok  54 [pixel7] › e2e\admin-classes.spec.ts:13:1 › admin tao lop, them hoc vien, gan va go de roi xoa lop (15.8s)
  ok  62 [pixel7] › e2e\class-exam-form.spec.ts:5:1 › form de cho phep gan lop va giu lua chon khi sua (9.8s)
  ok  63 [pixel7] › e2e\class-management.spec.ts:13:1 › giao vien quan ly lop va thay chan xoa khi lop co de (13.0s)
  ok  64 [pixel7] › e2e\k1-answer-leak.spec.ts:78:1 › đề còn mở: không marker đáp án trong HTML, RSC và mọi phản hồi (12.3s)
  ok  65 [pixel7] › e2e\k1-answer-leak.spec.ts:220:1 › hết giờ: không marker đáp án trong phản hồi hết hạn (10.3s)
  ok  67 [pixel7] › e2e\routes.spec.ts:12:3 › /exams returns 200 and shows Vietnamese content (5.4s)
  ok  68 [pixel7] › e2e\routes.spec.ts:12:3 › /login returns 200 and shows Vietnamese content (1.2s)
  ok  69 [pixel7] › e2e\routes.spec.ts:12:3 › /teacher/questions returns 200 and shows Vietnamese content (4.3s)
  ok  61 [pixel7] › e2e\class-assignment.spec.ts:5:1 › giao vien gan de cho lop, chi thanh vien thay va bi go khoi lop giua luot van lam tiep nop duoc (28.5s)
  ok  70 [pixel7] › e2e\routes.spec.ts:12:3 › /admin/users returns 200 and shows Vietnamese content (4.7s)
  ok  71 [pixel7] › e2e\routes.spec.ts:22:1 › /attempts/unknown shows the generic 404 page (4.0s)
  ok  66 [pixel7] › e2e\keyboard-attempt.spec.ts:22:1 › hoc vien co the lam bai bang ban phim (16.6s)
  ok  73 [pixel7] › e2e\shared-layout.spec.ts:33:1 › /teacher/questions shows the shared teacher navigation (4.2s)
  ok  72 [pixel7] › e2e\shared-layout.spec.ts:5:1 › body dùng Source Sans 3 và heading dùng Lexend (4.5s)
  ok  74 [pixel7] › e2e\shared-layout.spec.ts:51:1 › /admin/users shows the shared admin navigation (4.8s)
  ok  75 [pixel7] › e2e\shared-layout.spec.ts:68:1 › /teacher/exams shows matching desktop and mobile rows (5.1s)
  ok  76 [pixel7] › e2e\shared-layout.spec.ts:79:1 › /admin/users shows the users table or empty state from real data (5.3s)
  ok  77 [pixel7] › e2e\shared-layout.spec.ts:94:1 › /admin/users keeps the nav link active (5.7s)
  ok  78 [pixel7] › e2e\shared-layout.spec.ts:102:1 › drawer closes and drops dialog semantics when the viewport reaches lg (6.3s)
  ok  79 [pixel7] › e2e\shared-layout.spec.ts:125:1 › drawer link click returns focus to the open button (5.2s)
  ok  80 [pixel7] › e2e\shared-layout.spec.ts:140:1 › /attempts/[attemptId] navigator keeps answer status without a visual check mark (4.8s)
  ok  81 [pixel7] › e2e\shared-layout.spec.ts:168:1 › /attempts/[attemptId] question navigator grid fits at 1000px (6.1s)
  ok  82 [pixel7] › e2e\shared-layout.spec.ts:258:1 › /attempts/[attemptId]/result shows the locked answer screen (6.5s)
  ok  83 [pixel7] › e2e\shared-layout.spec.ts:297:1 › /attempts/[attemptId] toggles the review flag on the current question (6.5s)
  ok  84 [pixel7] › e2e\shared-layout.spec.ts:325:1 › /attempts/[attemptId] desktop sidebar shows the running timer and progress (6.3s)
  ok  85 [pixel7] › e2e\shared-layout.spec.ts:365:1 › /attempts/[attemptId] question sheet works at Pixel 7 width (6.4s)
  ok  88 [pixel7] › e2e\shared-layout.spec.ts:528:1 › /teacher/exams marks the query link active after client navigation (7.2s)
  ok  86 [pixel7] › e2e\shared-layout.spec.ts:398:1 › /admin/users desktop uses a fixed sidebar with an active link (8.2s)
  ok  89 [pixel7] › e2e\shared-layout.spec.ts:542:1 › /admin/users uses one uppercase h1 and a named table section with badges (6.6s)
  ok  87 [pixel7] › e2e\shared-layout.spec.ts:470:1 › /admin/users mobile drawer opens, closes and restores focus (9.2s)
  ok  90 [pixel7] › e2e\shared-layout.spec.ts:579:1 › /teacher/questions uses one uppercase h1 and a named table section with badges (3.6s)
  ok  92 [pixel7] › e2e\shared-layout.spec.ts:617:1 › /teacher/exams?mode=create keeps the title required (4.5s)
  ok  91 [pixel7] › e2e\shared-layout.spec.ts:605:1 › /teacher/exams?mode=create exposes VR-06 and VR-07 input bounds (4.9s)
  ok  93 [pixel7] › e2e\shared-layout.spec.ts:626:1 › /teacher/exams?mode=create rejects a duration outside 1-480 (4.9s)
  ok  94 [pixel7] › e2e\shared-layout.spec.ts:640:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (4.9s)
  ok  96 [pixel7] › e2e\shared-layout.spec.ts:676:1 › /teacher/exams?mode=create rejects closesAt not after opensAt (6.4s)
  ok  95 [pixel7] › e2e\shared-layout.spec.ts:654:1 › /teacher/exams?mode=create marks both time inputs invalid when one is missing (6.6s)
  ok  97 [pixel7] › e2e\shared-layout.spec.ts:689:1 › /teacher/exams?mode=create saves a new exam and lists it (6.6s)
  ok  98 [pixel7] › e2e\shared-layout.spec.ts:705:1 › a teacher-created exam appears for the student (7.5s)
  ok 100 [pixel7] › e2e\shared-layout.spec.ts:737:1 › /teacher/exams?mode=create keeps question checkboxes centered and unshrunk (3.6s)
  ok  99 [pixel7] › e2e\shared-layout.spec.ts:722:1 › /admin/users switches between mobile cards and desktop table at md (5.3s)
  ok 102 [pixel7] › e2e\student-attempt.spec.ts:37:1 › tải lại trang giữ nguyên đáp án đã lưu (4.6s)
  ok 101 [pixel7] › e2e\student-attempt.spec.ts:10:1 › học viên bắt đầu, trả lời, nộp bài và thấy kết quả thật (8.0s)
  ok 105 [pixel7] › e2e\teacher-questions.spec.ts:103:1 › teacher thấy danh sách câu hỏi thật từ seed (2.1s)
  ok 104 [pixel7] › e2e\student-attempt.spec.ts:119:1 › hết giờ thì chuyển sang trang kết quả (6.7s)
  ok 106 [pixel7] › e2e\teacher-questions.spec.ts:114:1 › teacher mở câu hỏi, sửa và lưu thật vào máy chủ (2.9s)
  ok 103 [pixel7] › e2e\student-attempt.spec.ts:56:1 › đáp án chọn ngoại tuyến được đẩy lên khi có mạng lại (20.6s)

  106 passed (4.2m)
(node:19672) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:3192) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:11644) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:20104) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:7348) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:18212) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:7872) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:5708) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
EXIT=0
```

## Giới hạn

- Barrier `waitForLockWait` vẫn quét theo `pg_stat_activity` toàn database; đủ an toàn trong cấu hình integration tuần tự hiện tại nhưng chưa cô lập theo backend của Prisma.
- Test K6 dùng seed ngẫu nhiên 12 câu nên vẫn có xác suất trùng thứ tự cực nhỏ (không cố định nguồn ngẫu nhiên); hành vi production không bị ảnh hưởng.
- E2E mới kiểm chứng luồng clock 404 khi đề bị ẩn; chưa thêm E2E riêng cho lượt hidden đã hết hạn (đã có integration test và component test).
- Fixture E2E giờ được dọn ở `globalTeardown`; nếu tiến trình Playwright bị kill giữa chừng thì các dòng fixture còn lại phải dọn thủ công (chưa có lệnh riêng). Các đề tạo qua UI bởi tài khoản `teacher` seed trong `shared-layout.spec.ts` vẫn không được dọn như trước đợt này.
- Reviewer không chạy full check/mutation; các bước đó do implementer chạy lại từ trạng thái sạch trước khi mở/ cập nhật PR.

Link entry AI_LOG: `AI_LOG.md` mục `2026-12-24 - A1-A5 bug-hunt fixes PR 111`.
