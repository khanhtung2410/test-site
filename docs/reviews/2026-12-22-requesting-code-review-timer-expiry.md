# Code review — sửa đồng hồ hết giờ và trạng thái chốt bài (2026-12-22)

- **Skill:** requesting-code-review
- **Phạm vi:** commit `c6e3cd9` (test đỏ), `932caeb` (sửa), `b4ea9b3` (docs) trên nhánh `chore/demo-recording-script` của PR #101. Reviewer độc lập (subagent `general`) đọc toàn bộ diff và file nguồn, chạy 3 file unit test liên quan.
- **Base:** `fb89626` | **Head:** `b4ea9b3`
- **Prompt nguyên văn:** xem `AI_LOG.md` mục `2026-12-22 - Sua dong ho het gio trong PR video`.

## Phương pháp

Load skill `requesting-code-review` bằng id chính xác, dispatch reviewer với BASE_SHA `fb89626` và HEAD_SHA `b4ea9b3`, yêu cầu không sửa file, đọc toàn bộ file thay vì snippet, kiểm tra K2/K4, a11y và test. Reviewer trả 3 finding Minor, không có Critical/Important. Sau đó tự đọc lại source thật (`Timer.tsx`, `AttemptView.tsx`, `timer.ts`, test files, e2e liên quan) trước khi quyết định. Cả ba finding đều được xử lý trong PR này; không có finding bị bỏ qua.

## Phát hiện và quyết định

| # | Mức độ · file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|---|---|---|
| 1 | Minor · `src/features/attempts/components/Timer.tsx:42-50`, `src/features/attempts/components/AttemptView.tsx:299-304` | Khi `/clock` trả `IN_PROGRESS` với chưa đầy 1 giây sau khi đồng hồ đã chạm 0, `expireFired.current` vẫn là `true`: đồng hồ tính lại từ `serverNow` mới nhưng khi về 0 không gọi lại `onExpire`, phải đợi fallback `untilExpiry + 1500 ms`. UI đứng ở `00:00:00` thêm một khoảng trước fallback — chính triệu chứng PR muốn sửa. K2 vẫn đúng vì server quyết định hạn. | **Accepted (sửa trong PR #101):** `Timer` đặt lại `expireFired` khi `remaining > 0`; test `bắn lại onExpire khi server cấp thêm thời gian sau khi đã chạm 0` chạy đỏ ở commit `c6e3cd9` và xanh ở `932caeb`. |
| 2 | Minor (quy trình) · test files trong commit test cũ | Các test cho đường không bị kẹt trạng thái chốt bài ban đầu được thêm ở commit implementation, không nằm trong commit test đỏ; AGENTS.md §7 yêu cầu K2-K7 có commit test đỏ riêng. | **Accepted (sửa trong PR #101):** sắp xếp lại 3 commit trên nhánh (chưa push): `c6e3cd9` chỉ chứa test, `932caeb` chỉ chứa code, `b4ea9b3` chỉ chứa docs. Checkout detached `c6e3cd9` và chạy 3 file unit test cho `RED_EXIT=1` với 8 test fail; quay lại nhánh chạy cùng lệnh cho `EXIT=0` với 33 test pass. |
| 3 | Minor (a11y) · `AttemptView.tsx:327-353`, `SubmitDialog.tsx:44`, `ModalDialog.tsx:30-68` | Mở hộp thoại "Nộp bài?" rồi để đồng hồ về 0: overlay "Đang chốt bài..." render sau dialog nhưng `submitOpen` vẫn true, nút "Nộp bài" trong dialog vẫn có thể kích hoạt bằng bàn phím dù dialog đã bị che. Ảnh hưởng hẹp, server vẫn từ chối sau hạn. | **Accepted (sửa trong PR #101):** `handleTimeUp` và nhánh server báo đã quá hạn đều `setSubmitOpen(false)` trước khi hiện overlay; test `đóng hộp thoại nộp bài khi đồng hồ về 0` đỏ ở `c6e3cd9`, xanh ở `932caeb`. |

Ngoài ba finding trên, reviewer không tìm thấy Critical hay Important. Một lỗi lint `react-hooks/set-state-in-effect` xuất hiện khi chạy bộ kiểm tra lần đầu do `setRemaining(300)` trong effect nhánh `state === 'near'`; đã bỏ lời gọi đó (giá trị ban đầu đã có từ initializer) và lint pass ở lần chạy lại.

## Không đánh giá

- Độ trễ mạng/SSR trên production khi chuyển trang kết quả: đây là đặc tính môi trường quay video, không phải logic timer; chưa đo được từng phần trên production trong PR này.
- Video MP4 đã được quay lại từ production build tại local có bản sửa đồng hồ (site production công khai vẫn chưa deploy PR này), link mới trong `README.md` mục 6.1; khung giây 74,6/74,8 cho thấy overlay `Đang chốt bài...`. Chi tiết ở entry AI_LOG `2026-12-22 - Quay lai video demo sau khi sua dong ho`.
- Flake E2E khi chạy song song trên máy local: ba lần fail ở ba test khác nhau, đều không liên quan đến đồng hồ (`class-assignment`, `class-exam-form`, `shared-layout` nav link-active; mỗi lần 99/100 pass), và có một lần 100/100 pass với 2 worker. Test `class-assignment` chạy riêng với 1 worker pass. Để có bằng chứng ổn định, bộ kiểm tra cuối cùng chạy E2E tuần tự (`--workers=1`) và 100/100 pass. Đây là vấn đề tách biệt với đồng hồ, không sửa trong PR này; không đổi timeout để che race.
- CI sau khi push các commit mới: chưa có kết quả tại thời điểm review; bằng chứng trong file này là kết quả local từ trạng thái sạch.

## Đối chiếu checklist với bằng chứng

| Tuyên bố | Test hoặc output | Kết quả |
|---|---|---|
| Đồng hồ không hiện `00:00:00` khi server còn thời gian | `remainingSeconds`, `remainingSecondsFromOffset`, `Timer` unit tests tại commit `c6e3cd9` / `932caeb` | đỏ → xanh |
| Không bắn lặp `/clock` do remount | bỏ `key={serverNow}`, cập nhật tại chỗ; test rerender `serverNow` | đạt/pass |
| Trạng thái chốt bài không bị kẹt và dialog đóng khi hết giờ | 4 test trong `AttemptView.test.tsx` | đỏ → xanh |
| K2: server quyết định hạn, K4: flush hàng đợi trước khi chuyển trang | Reviewer đọc `resyncClock`, `/clock` route, `submit()`; E2E expiry/offline trong bộ `npm run test:e2e` | đạt/pass theo output bên dưới |
| TDD có commit test đỏ riêng | `git checkout --detach c6e3cd9` + vitest | `RED_EXIT=1` (8 fail), sau đó `EXIT=0` (33 pass) |
| Docs theo dõi hành vi mới | `docs/SPEC.md` D-16/mục 6, `docs/ARCHITECTURE.md` mục 8 | đạt/pass |

## Output kiểm chứng

### Bộ kiểm tra đầy đủ từ trạng thái sạch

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


 Test Files  66 passed (66)
      Tests  529 passed (529)
   Start at  10:12:17
   Duration  58.69s (setup 33%, tests 26%, environment 25%, import 12%, transform 3%, worker 1%)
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


✔ Generated Prisma Client (7.10.1) to .\src\generated\prisma in 175ms

▲ Next.js 16.5.1 (Turbopack)
- Environments: .env.production, .env
✓ Running next.config.ts took 211ms
⚠ No build cache found. Please configure build caching for faster rebuilds. Read more: https://nextjs.org/docs/messages/no-cache
Attention: Next.js now collects completely anonymous telemetry regarding usage.
This information is used to shape Next.js' roadmap and prioritize features.
You can learn more, including how to opt-out if you'd not like to participate in this anonymous program, by visiting the following URL:
https://nextjs.org/telemetry

- Cache Components enabled
- Partial Prefetching enabled

  Creating an optimized production build ...
✓ Compiled successfully in 9.2s
  Running TypeScript ...
  Finished TypeScript in 7.6s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/22) ...
  Generating static pages using 7 workers (5/22) 
  Generating static pages using 7 workers (10/22) 
  Generating static pages using 7 workers (16/22) 
✓ Generating static pages using 7 workers (22/22) in 1039ms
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


Running 100 tests using 4 workers

  ok   3 [chromium] › e2e\admin-classes.spec.ts:74:1 › giao vien truy cap /admin/classes nhan 404 chung (9.7s)
  ok   2 [chromium] › e2e\attempt-edge-cases.spec.ts:6:1 › hai tab nộp cùng lúc: một bản ghi điểm và cùng kết quả (11.1s)
  ok   1 [chromium] › e2e\attempt-edge-cases.spec.ts:54:1 › đáp án ngoại tuyến sau hết giờ không được tính và UI báo rõ (11.4s)
  ok   4 [chromium] › e2e\admin-classes.spec.ts:13:1 › admin tao lop, them hoc vien, gan va go de roi xoa lop (21.7s)
  ok   7 [chromium] › e2e\class-management.spec.ts:13:1 › giao vien quan ly lop va thay chan xoa khi lop co de (18.2s)
  ok   6 [chromium] › e2e\class-exam-form.spec.ts:5:1 › form de cho phep gan lop va giu lua chon khi sua (19.4s)
  ok   8 [chromium] › e2e\k1-answer-leak.spec.ts:78:1 › đề còn mở: không marker đáp án trong HTML, RSC và mọi phản hồi (30.6s)
  ok   9 [chromium] › e2e\k1-answer-leak.spec.ts:220:1 › hết giờ: không marker đáp án trong phản hồi hết hạn (24.6s)
  ok  12 [chromium] › e2e\routes.spec.ts:12:3 › /login returns 200 and shows Vietnamese content (1.3s)
  ok  11 [chromium] › e2e\routes.spec.ts:12:3 › /exams returns 200 and shows Vietnamese content (5.2s)
  ok  13 [chromium] › e2e\routes.spec.ts:12:3 › /teacher/questions returns 200 and shows Vietnamese content (4.5s)
  x    5 [chromium] › e2e\class-assignment.spec.ts:5:1 › giao vien gan de cho lop, chi thanh vien thay va bi go khoi lop giua luot van lam tiep nop duoc (48.8s)
  ok  14 [chromium] › e2e\routes.spec.ts:12:3 › /admin/users returns 200 and shows Vietnamese content (3.8s)
  ok  15 [chromium] › e2e\routes.spec.ts:22:1 › /attempts/unknown shows the generic 404 page (4.2s)
  ok  16 [chromium] › e2e\shared-layout.spec.ts:33:1 › /teacher/questions shows the shared teacher navigation (5.7s)
  ok  17 [chromium] › e2e\shared-layout.spec.ts:5:1 › body dùng Source Sans 3 và heading dùng Lexend (5.3s)
  ok  18 [chromium] › e2e\shared-layout.spec.ts:51:1 › /admin/users shows the shared admin navigation (4.8s)
  ok  19 [chromium] › e2e\shared-layout.spec.ts:68:1 › /teacher/exams shows matching desktop and mobile rows (4.9s)
  ok  21 [chromium] › e2e\shared-layout.spec.ts:94:1 › /admin/users keeps the nav link active (3.8s)
  ok  20 [chromium] › e2e\shared-layout.spec.ts:79:1 › /admin/users shows the users table or empty state from real data (4.5s)
  ok  10 [chromium] › e2e\keyboard-attempt.spec.ts:22:1 › hoc vien co the lam bai bang ban phim (44.8s)
  ok  22 [chromium] › e2e\shared-layout.spec.ts:102:1 › drawer closes and drops dialog semantics when the viewport reaches lg (4.4s)
  ok  24 [chromium] › e2e\shared-layout.spec.ts:140:1 › /attempts/[attemptId] navigator keeps answer status without a visual check mark (5.1s)
  ok  23 [chromium] › e2e\shared-layout.spec.ts:125:1 › drawer link click returns focus to the open button (6.3s)
  ok  25 [chromium] › e2e\shared-layout.spec.ts:168:1 › /attempts/[attemptId] question navigator grid fits at 1000px (5.4s)
  ok  26 [chromium] › e2e\shared-layout.spec.ts:258:1 › /attempts/[attemptId]/result shows the locked answer screen (4.9s)
  ok  27 [chromium] › e2e\shared-layout.spec.ts:297:1 › /attempts/[attemptId] toggles the review flag on the current question (4.3s)
  ok  28 [chromium] › e2e\shared-layout.spec.ts:325:1 › /attempts/[attemptId] desktop sidebar shows the running timer and progress (4.8s)
  ok  29 [chromium] › e2e\shared-layout.spec.ts:365:1 › /attempts/[attemptId] question sheet works at Pixel 7 width (5.5s)
  ok  30 [chromium] › e2e\shared-layout.spec.ts:398:1 › /admin/users desktop uses a fixed sidebar with an active link (6.2s)
  ok  31 [chromium] › e2e\shared-layout.spec.ts:470:1 › /admin/users mobile drawer opens, closes and restores focus (6.9s)
  ok  32 [chromium] › e2e\shared-layout.spec.ts:528:1 › /teacher/exams marks the query link active after client navigation (7.0s)
  ok  33 [chromium] › e2e\shared-layout.spec.ts:542:1 › /admin/users uses one uppercase h1 and a named table section with badges (5.8s)
  ok  34 [chromium] › e2e\shared-layout.spec.ts:579:1 › /teacher/questions uses one uppercase h1 and a named table section with badges (4.5s)
  ok  35 [chromium] › e2e\shared-layout.spec.ts:605:1 › /teacher/exams?mode=create exposes VR-06 and VR-07 input bounds (3.9s)
  ok  37 [chromium] › e2e\shared-layout.spec.ts:626:1 › /teacher/exams?mode=create rejects a duration outside 1-480 (5.4s)
  ok  36 [chromium] › e2e\shared-layout.spec.ts:617:1 › /teacher/exams?mode=create keeps the title required (5.9s)
  ok  38 [chromium] › e2e\shared-layout.spec.ts:640:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (5.0s)
  ok  39 [chromium] › e2e\shared-layout.spec.ts:654:1 › /teacher/exams?mode=create marks both time inputs invalid when one is missing (6.1s)
  ok  40 [chromium] › e2e\shared-layout.spec.ts:676:1 › /teacher/exams?mode=create rejects closesAt not after opensAt (5.7s)
  ok  43 [chromium] › e2e\shared-layout.spec.ts:722:1 › /admin/users switches between mobile cards and desktop table at md (4.4s)
  ok  41 [chromium] › e2e\shared-layout.spec.ts:689:1 › /teacher/exams?mode=create saves a new exam and lists it (8.2s)
  ok  44 [chromium] › e2e\shared-layout.spec.ts:737:1 › /teacher/exams?mode=create keeps question checkboxes centered and unshrunk (3.9s)
  ok  42 [chromium] › e2e\shared-layout.spec.ts:705:1 › a teacher-created exam appears for the student (10.3s)
  ok  46 [chromium] › e2e\student-attempt.spec.ts:37:1 › tải lại trang giữ nguyên đáp án đã lưu (5.7s)
  ok  47 [chromium] › e2e\student-attempt.spec.ts:56:1 › đáp án chọn ngoại tuyến được đẩy lên khi có mạng lại (6.7s)
  ok  45 [chromium] › e2e\student-attempt.spec.ts:10:1 › học viên bắt đầu, trả lời, nộp bài và thấy kết quả thật (9.9s)
  ok  49 [chromium] › e2e\teacher-questions.spec.ts:103:1 › teacher thấy danh sách câu hỏi thật từ seed (3.3s)
  ok  48 [chromium] › e2e\student-attempt.spec.ts:119:1 › hết giờ thì chuyển sang trang kết quả (7.8s)
  ok  50 [chromium] › e2e\teacher-questions.spec.ts:114:1 › teacher mở câu hỏi, sửa và lưu thật vào máy chủ (3.1s)
  ok  51 [pixel7] › e2e\admin-classes.spec.ts:74:1 › giao vien truy cap /admin/classes nhan 404 chung (3.1s)
  ok  54 [pixel7] › e2e\attempt-edge-cases.spec.ts:54:1 › đáp án ngoại tuyến sau hết giờ không được tính và UI báo rõ (5.7s)
  ok  53 [pixel7] › e2e\attempt-edge-cases.spec.ts:6:1 › hai tab nộp cùng lúc: một bản ghi điểm và cùng kết quả (8.2s)
  ok  52 [pixel7] › e2e\admin-classes.spec.ts:13:1 › admin tao lop, them hoc vien, gan va go de roi xoa lop (13.6s)
  ok  57 [pixel7] › e2e\class-management.spec.ts:13:1 › giao vien quan ly lop va thay chan xoa khi lop co de (12.1s)
  ok  56 [pixel7] › e2e\class-exam-form.spec.ts:5:1 › form de cho phep gan lop va giu lua chon khi sua (13.7s)
  ok  58 [pixel7] › e2e\k1-answer-leak.spec.ts:78:1 › đề còn mở: không marker đáp án trong HTML, RSC và mọi phản hồi (14.8s)
  ok  61 [pixel7] › e2e\routes.spec.ts:12:3 › /exams returns 200 and shows Vietnamese content (5.6s)
  ok  59 [pixel7] › e2e\k1-answer-leak.spec.ts:220:1 › hết giờ: không marker đáp án trong phản hồi hết hạn (13.2s)
  ok  55 [pixel7] › e2e\class-assignment.spec.ts:5:1 › giao vien gan de cho lop, chi thanh vien thay va bi go khoi lop giua luot van lam tiep nop duoc (31.9s)
  ok  62 [pixel7] › e2e\routes.spec.ts:12:3 › /login returns 200 and shows Vietnamese content (1.3s)
  ok  63 [pixel7] › e2e\routes.spec.ts:12:3 › /teacher/questions returns 200 and shows Vietnamese content (4.1s)
  ok  65 [pixel7] › e2e\routes.spec.ts:22:1 › /attempts/unknown shows the generic 404 page (4.0s)
  ok  64 [pixel7] › e2e\routes.spec.ts:12:3 › /admin/users returns 200 and shows Vietnamese content (4.5s)
  ok  60 [pixel7] › e2e\keyboard-attempt.spec.ts:22:1 › hoc vien co the lam bai bang ban phim (20.2s)
  ok  68 [pixel7] › e2e\shared-layout.spec.ts:51:1 › /admin/users shows the shared admin navigation (3.2s)
  ok  66 [pixel7] › e2e\shared-layout.spec.ts:5:1 › body dùng Source Sans 3 và heading dùng Lexend (3.9s)
  ok  67 [pixel7] › e2e\shared-layout.spec.ts:33:1 › /teacher/questions shows the shared teacher navigation (4.0s)
  ok  69 [pixel7] › e2e\shared-layout.spec.ts:68:1 › /teacher/exams shows matching desktop and mobile rows (3.5s)
  ok  70 [pixel7] › e2e\shared-layout.spec.ts:79:1 › /admin/users shows the users table or empty state from real data (4.8s)
  ok  71 [pixel7] › e2e\shared-layout.spec.ts:94:1 › /admin/users keeps the nav link active (4.9s)
  ok  72 [pixel7] › e2e\shared-layout.spec.ts:102:1 › drawer closes and drops dialog semantics when the viewport reaches lg (4.6s)
  ok  73 [pixel7] › e2e\shared-layout.spec.ts:125:1 › drawer link click returns focus to the open button (5.0s)
  ok  74 [pixel7] › e2e\shared-layout.spec.ts:140:1 › /attempts/[attemptId] navigator keeps answer status without a visual check mark (4.0s)
  ok  76 [pixel7] › e2e\shared-layout.spec.ts:258:1 › /attempts/[attemptId]/result shows the locked answer screen (4.8s)
  ok  75 [pixel7] › e2e\shared-layout.spec.ts:168:1 › /attempts/[attemptId] question navigator grid fits at 1000px (5.3s)
  ok  77 [pixel7] › e2e\shared-layout.spec.ts:297:1 › /attempts/[attemptId] toggles the review flag on the current question (4.4s)
  ok  79 [pixel7] › e2e\shared-layout.spec.ts:365:1 › /attempts/[attemptId] question sheet works at Pixel 7 width (4.6s)
  ok  78 [pixel7] › e2e\shared-layout.spec.ts:325:1 › /attempts/[attemptId] desktop sidebar shows the running timer and progress (6.3s)
  ok  80 [pixel7] › e2e\shared-layout.spec.ts:398:1 › /admin/users desktop uses a fixed sidebar with an active link (5.1s)
  ok  81 [pixel7] › e2e\shared-layout.spec.ts:470:1 › /admin/users mobile drawer opens, closes and restores focus (5.4s)
  ok  84 [pixel7] › e2e\shared-layout.spec.ts:579:1 › /teacher/questions uses one uppercase h1 and a named table section with badges (3.8s)
  ok  82 [pixel7] › e2e\shared-layout.spec.ts:528:1 › /teacher/exams marks the query link active after client navigation (4.7s)
  ok  83 [pixel7] › e2e\shared-layout.spec.ts:542:1 › /admin/users uses one uppercase h1 and a named table section with badges (4.5s)
  ok  85 [pixel7] › e2e\shared-layout.spec.ts:605:1 › /teacher/exams?mode=create exposes VR-06 and VR-07 input bounds (3.6s)
  ok  86 [pixel7] › e2e\shared-layout.spec.ts:617:1 › /teacher/exams?mode=create keeps the title required (3.9s)
  ok  87 [pixel7] › e2e\shared-layout.spec.ts:626:1 › /teacher/exams?mode=create rejects a duration outside 1-480 (4.5s)
  ok  88 [pixel7] › e2e\shared-layout.spec.ts:640:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (4.4s)
  ok  89 [pixel7] › e2e\shared-layout.spec.ts:654:1 › /teacher/exams?mode=create marks both time inputs invalid when one is missing (4.3s)
  ok  90 [pixel7] › e2e\shared-layout.spec.ts:676:1 › /teacher/exams?mode=create rejects closesAt not after opensAt (5.0s)
  ok  93 [pixel7] › e2e\shared-layout.spec.ts:722:1 › /admin/users switches between mobile cards and desktop table at md (4.3s)
  ok  91 [pixel7] › e2e\shared-layout.spec.ts:689:1 › /teacher/exams?mode=create saves a new exam and lists it (7.2s)
  ok  92 [pixel7] › e2e\shared-layout.spec.ts:705:1 › a teacher-created exam appears for the student (8.7s)
  ok  94 [pixel7] › e2e\shared-layout.spec.ts:737:1 › /teacher/exams?mode=create keeps question checkboxes centered and unshrunk (5.2s)
  ok  96 [pixel7] › e2e\student-attempt.spec.ts:37:1 › tải lại trang giữ nguyên đáp án đã lưu (6.9s)
  ok  97 [pixel7] › e2e\student-attempt.spec.ts:56:1 › đáp án chọn ngoại tuyến được đẩy lên khi có mạng lại (7.5s)
  ok  98 [pixel7] › e2e\student-attempt.spec.ts:119:1 › hết giờ thì chuyển sang trang kết quả (7.2s)
  ok  95 [pixel7] › e2e\student-attempt.spec.ts:10:1 › học viên bắt đầu, trả lời, nộp bài và thấy kết quả thật (11.3s)
  ok  99 [pixel7] › e2e\teacher-questions.spec.ts:103:1 › teacher thấy danh sách câu hỏi thật từ seed (3.0s)
  ok 100 [pixel7] › e2e\teacher-questions.spec.ts:114:1 › teacher mở câu hỏi, sửa và lưu thật vào máy chủ (2.8s)


  1) [chromium] › e2e\class-assignment.spec.ts:5:1 › giao vien gan de cho lop, chi thanh vien thay va bi go khoi lop giua luot van lam tiep nop duoc 

    Error: expect(locator).toBeVisible() failed

    Locator: getByRole('article').filter({ hasText: 'Lop E2E e2e_cls_mxy4r2a4_cmxipm' }).getByRole('link', { name: 'Làm tiếp' })
    Expected: visible
    Timeout: 5000ms
    Error: element(s) not found

    Call log:
      - Expect "toBeVisible" getByRole('article').filter({ hasText: 'Lop E2E e2e_cls_mxy4r2a4_cmxipm' }).getByRole('link', { name: 'Làm tiếp' }) with timeout 5000ms
      - waiting for getByRole('article').filter({ hasText: 'Lop E2E e2e_cls_mxy4r2a4_cmxipm' }).getByRole('link', { name: 'Làm tiếp' })


      64 |     await loginAsUsername(page, fixture.studentInUsername);
      65 |     const resumeCard = page.getByRole('article').filter({ hasText: fixture.className });
    > 66 |     await expect(resumeCard.getByRole('link', { name: 'Làm tiếp' })).toBeVisible();
         |                                                                      ^
      67 |     await resumeCard.getByRole('link', { name: 'Làm tiếp' }).click();
      68 |     await expect(page).toHaveURL(/\/attempts\/[^/]+$/, { timeout: 20_000 });
      69 |     await page.getByRole('radio').first().click();
        at D:\thuc tap\test-site\e2e\class-assignment.spec.ts:66:70

    Error Context: test-results\class-assignment-giao-vien-b6588--luot-van-lam-tiep-nop-duoc-chromium\error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results\class-assignment-giao-vien-b6588--luot-van-lam-tiep-nop-duoc-chromium\trace.zip
    Usage:

        npx playwright show-trace test-results\class-assignment-giao-vien-b6588--luot-van-lam-tiep-nop-duoc-chromium\trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  1 failed
    [chromium] › e2e\class-assignment.spec.ts:5:1 › giao vien gan de cho lop, chi thanh vien thay va bi go khoi lop giua luot van lam tiep nop duoc 
  99 passed (3.5m)
(node:11880) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:17132) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:16208) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:15844) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:9780) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
[WebServer] ⨯ TypeError: Cannot read properties of null (reading 'points')
[WebServer]     at D:\thuc tap\test-site\.next\server\chunks\ssr\src_features_attempts_queries_ts_1yly5ipiop-0p._.js:1:2237
[WebServer]     at Array.reduce (<anonymous>)
[WebServer]     at D:\thuc tap\test-site\.next\server\chunks\ssr\src_features_attempts_queries_ts_1yly5ipiop-0p._.js:1:2210
[WebServer]     at Array.map (<anonymous>)
[WebServer]     at D:\thuc tap\test-site\.next\server\chunks\ssr\src_features_attempts_queries_ts_1yly5ipiop-0p._.js:1:2012
[WebServer]     at process.processTicksAndRejections (node:internal/process/task_queues:103:5)
[WebServer]     at async D:\thuc tap\test-site\.next\server\chunks\ssr\[root-of-the-server]__17nx8vkbax7mj._.js:1:678 {
[WebServer]   digest: '2591732211'
[WebServer] }
(node:18856) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:16464) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:18384) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:14620) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
EXIT=1
```

### Chạy riêng test class-assignment bị fail trong lần đầu (workers=1)

```text
$ npx playwright test e2e/class-assignment.spec.ts --project=chromium --workers=1

Running 1 test using 1 worker

  ok 1 [chromium] › e2e\class-assignment.spec.ts:5:1 › giao vien gan de cho lop, chi thanh vien thay va bi go khoi lop giua luot van lam tiep nop duoc (18.5s)

  1 passed (24.0s)
EXIT=0
```

### Chạy lại toàn bộ E2E lần hai với 4 worker (fail ở một test class khác)

```text
$ npx playwright test 

Running 100 tests using 4 workers

  ok   3 [chromium] › e2e\admin-classes.spec.ts:74:1 › giao vien truy cap /admin/classes nhan 404 chung (11.9s)
  ok   1 [chromium] › e2e\attempt-edge-cases.spec.ts:6:1 › hai tab nộp cùng lúc: một bản ghi điểm và cùng kết quả (24.4s)
  ok   2 [chromium] › e2e\attempt-edge-cases.spec.ts:54:1 › đáp án ngoại tuyến sau hết giờ không được tính và UI báo rõ (24.7s)
  ok   4 [chromium] › e2e\admin-classes.spec.ts:13:1 › admin tao lop, them hoc vien, gan va go de roi xoa lop (38.2s)
  ok   7 [chromium] › e2e\class-management.spec.ts:13:1 › giao vien quan ly lop va thay chan xoa khi lop co de (26.5s)
  ok   6 [chromium] › e2e\class-exam-form.spec.ts:5:1 › form de cho phep gan lop va giu lua chon khi sua (27.9s)
  ok   8 [chromium] › e2e\k1-answer-leak.spec.ts:78:1 › đề còn mở: không marker đáp án trong HTML, RSC và mọi phản hồi (33.0s)
  ok   9 [chromium] › e2e\k1-answer-leak.spec.ts:220:1 › hết giờ: không marker đáp án trong phản hồi hết hạn (25.2s)
  ok   5 [chromium] › e2e\class-assignment.spec.ts:5:1 › giao vien gan de cho lop, chi thanh vien thay va bi go khoi lop giua luot van lam tiep nop duoc (1.1m)
  ok  12 [chromium] › e2e\routes.spec.ts:12:3 › /login returns 200 and shows Vietnamese content (2.4s)
  ok  11 [chromium] › e2e\routes.spec.ts:12:3 › /exams returns 200 and shows Vietnamese content (7.4s)
  ok  13 [chromium] › e2e\routes.spec.ts:12:3 › /teacher/questions returns 200 and shows Vietnamese content (6.7s)
  ok  14 [chromium] › e2e\routes.spec.ts:12:3 › /admin/users returns 200 and shows Vietnamese content (7.6s)
  ok  15 [chromium] › e2e\routes.spec.ts:22:1 › /attempts/unknown shows the generic 404 page (7.8s)
  ok  16 [chromium] › e2e\shared-layout.spec.ts:5:1 › body dùng Source Sans 3 và heading dùng Lexend (5.5s)
  ok  17 [chromium] › e2e\shared-layout.spec.ts:33:1 › /teacher/questions shows the shared teacher navigation (4.7s)
  ok  18 [chromium] › e2e\shared-layout.spec.ts:51:1 › /admin/users shows the shared admin navigation (4.4s)
  ok  19 [chromium] › e2e\shared-layout.spec.ts:68:1 › /teacher/exams shows matching desktop and mobile rows (4.9s)
  ok  20 [chromium] › e2e\shared-layout.spec.ts:79:1 › /admin/users shows the users table or empty state from real data (3.9s)
  ok  21 [chromium] › e2e\shared-layout.spec.ts:94:1 › /admin/users keeps the nav link active (5.3s)
  ok  22 [chromium] › e2e\shared-layout.spec.ts:102:1 › drawer closes and drops dialog semantics when the viewport reaches lg (4.6s)
  ok  24 [chromium] › e2e\shared-layout.spec.ts:140:1 › /attempts/[attemptId] navigator keeps answer status without a visual check mark (4.6s)
  ok  10 [chromium] › e2e\keyboard-attempt.spec.ts:22:1 › hoc vien co the lam bai bang ban phim (51.8s)
  ok  23 [chromium] › e2e\shared-layout.spec.ts:125:1 › drawer link click returns focus to the open button (8.6s)
  ok  26 [chromium] › e2e\shared-layout.spec.ts:258:1 › /attempts/[attemptId]/result shows the locked answer screen (6.5s)
  ok  25 [chromium] › e2e\shared-layout.spec.ts:168:1 › /attempts/[attemptId] question navigator grid fits at 1000px (10.1s)
  ok  28 [chromium] › e2e\shared-layout.spec.ts:325:1 › /attempts/[attemptId] desktop sidebar shows the running timer and progress (9.2s)
  ok  27 [chromium] › e2e\shared-layout.spec.ts:297:1 › /attempts/[attemptId] toggles the review flag on the current question (9.8s)
  ok  29 [chromium] › e2e\shared-layout.spec.ts:365:1 › /attempts/[attemptId] question sheet works at Pixel 7 width (8.3s)
  ok  30 [chromium] › e2e\shared-layout.spec.ts:398:1 › /admin/users desktop uses a fixed sidebar with an active link (7.1s)
  ok  31 [chromium] › e2e\shared-layout.spec.ts:470:1 › /admin/users mobile drawer opens, closes and restores focus (7.2s)
  ok  32 [chromium] › e2e\shared-layout.spec.ts:528:1 › /teacher/exams marks the query link active after client navigation (8.1s)
  ok  33 [chromium] › e2e\shared-layout.spec.ts:542:1 › /admin/users uses one uppercase h1 and a named table section with badges (6.4s)
  ok  34 [chromium] › e2e\shared-layout.spec.ts:579:1 › /teacher/questions uses one uppercase h1 and a named table section with badges (5.8s)
  ok  35 [chromium] › e2e\shared-layout.spec.ts:605:1 › /teacher/exams?mode=create exposes VR-06 and VR-07 input bounds (4.6s)
  ok  36 [chromium] › e2e\shared-layout.spec.ts:617:1 › /teacher/exams?mode=create keeps the title required (5.9s)
  ok  37 [chromium] › e2e\shared-layout.spec.ts:626:1 › /teacher/exams?mode=create rejects a duration outside 1-480 (5.0s)
  ok  38 [chromium] › e2e\shared-layout.spec.ts:640:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (5.9s)
  ok  39 [chromium] › e2e\shared-layout.spec.ts:654:1 › /teacher/exams?mode=create marks both time inputs invalid when one is missing (4.9s)
  ok  40 [chromium] › e2e\shared-layout.spec.ts:676:1 › /teacher/exams?mode=create rejects closesAt not after opensAt (5.9s)
  ok  43 [chromium] › e2e\shared-layout.spec.ts:722:1 › /admin/users switches between mobile cards and desktop table at md (5.5s)
  ok  41 [chromium] › e2e\shared-layout.spec.ts:689:1 › /teacher/exams?mode=create saves a new exam and lists it (8.3s)
  ok  44 [chromium] › e2e\shared-layout.spec.ts:737:1 › /teacher/exams?mode=create keeps question checkboxes centered and unshrunk (4.4s)
  ok  42 [chromium] › e2e\shared-layout.spec.ts:705:1 › a teacher-created exam appears for the student (15.1s)
  ok  46 [chromium] › e2e\student-attempt.spec.ts:37:1 › tải lại trang giữ nguyên đáp án đã lưu (18.6s)
  ok  47 [chromium] › e2e\student-attempt.spec.ts:56:1 › đáp án chọn ngoại tuyến được đẩy lên khi có mạng lại (20.3s)
  ok  48 [chromium] › e2e\student-attempt.spec.ts:119:1 › hết giờ thì chuyển sang trang kết quả (15.5s)
  ok  45 [chromium] › e2e\student-attempt.spec.ts:10:1 › học viên bắt đầu, trả lời, nộp bài và thấy kết quả thật (24.9s)
  ok  49 [chromium] › e2e\teacher-questions.spec.ts:103:1 › teacher thấy danh sách câu hỏi thật từ seed (5.7s)
  ok  50 [chromium] › e2e\teacher-questions.spec.ts:114:1 › teacher mở câu hỏi, sửa và lưu thật vào máy chủ (4.7s)
  ok  53 [pixel7] › e2e\admin-classes.spec.ts:74:1 › giao vien truy cap /admin/classes nhan 404 chung (5.0s)
  ok  52 [pixel7] › e2e\attempt-edge-cases.spec.ts:6:1 › hai tab nộp cùng lúc: một bản ghi điểm và cùng kết quả (9.4s)
  ok  54 [pixel7] › e2e\attempt-edge-cases.spec.ts:54:1 › đáp án ngoại tuyến sau hết giờ không được tính và UI báo rõ (7.9s)
  ok  51 [pixel7] › e2e\admin-classes.spec.ts:13:1 › admin tao lop, them hoc vien, gan va go de roi xoa lop (18.2s)
  ok  57 [pixel7] › e2e\class-management.spec.ts:13:1 › giao vien quan ly lop va thay chan xoa khi lop co de (33.3s)
  ok  58 [pixel7] › e2e\k1-answer-leak.spec.ts:78:1 › đề còn mở: không marker đáp án trong HTML, RSC và mọi phản hồi (36.3s)
  x   56 [pixel7] › e2e\class-exam-form.spec.ts:5:1 › form de cho phep gan lop va giu lua chon khi sua (33.8s)
  ok  59 [pixel7] › e2e\k1-answer-leak.spec.ts:220:1 › hết giờ: không marker đáp án trong phản hồi hết hạn (16.2s)
  ok  55 [pixel7] › e2e\class-assignment.spec.ts:5:1 › giao vien gan de cho lop, chi thanh vien thay va bi go khoi lop giua luot van lam tiep nop duoc (59.0s)
  ok  61 [pixel7] › e2e\routes.spec.ts:12:3 › /login returns 200 and shows Vietnamese content (2.5s)
  ok  62 [pixel7] › e2e\routes.spec.ts:12:3 › /teacher/questions returns 200 and shows Vietnamese content (6.4s)
  ok  63 [pixel7] › e2e\routes.spec.ts:12:3 › /admin/users returns 200 and shows Vietnamese content (6.7s)
  ok  64 [pixel7] › e2e\routes.spec.ts:12:3 › /exams returns 200 and shows Vietnamese content (5.9s)
  ok  65 [pixel7] › e2e\routes.spec.ts:22:1 › /attempts/unknown shows the generic 404 page (4.6s)
  ok  66 [pixel7] › e2e\shared-layout.spec.ts:5:1 › body dùng Source Sans 3 và heading dùng Lexend (4.0s)
  ok  60 [pixel7] › e2e\keyboard-attempt.spec.ts:22:1 › hoc vien co the lam bai bang ban phim (22.2s)
  ok  67 [pixel7] › e2e\shared-layout.spec.ts:33:1 › /teacher/questions shows the shared teacher navigation (5.0s)
  ok  68 [pixel7] › e2e\shared-layout.spec.ts:51:1 › /admin/users shows the shared admin navigation (4.4s)
  ok  69 [pixel7] › e2e\shared-layout.spec.ts:68:1 › /teacher/exams shows matching desktop and mobile rows (4.3s)
  ok  70 [pixel7] › e2e\shared-layout.spec.ts:79:1 › /admin/users shows the users table or empty state from real data (4.4s)
  ok  71 [pixel7] › e2e\shared-layout.spec.ts:94:1 › /admin/users keeps the nav link active (4.9s)
  ok  72 [pixel7] › e2e\shared-layout.spec.ts:102:1 › drawer closes and drops dialog semantics when the viewport reaches lg (5.1s)
  ok  74 [pixel7] › e2e\shared-layout.spec.ts:140:1 › /attempts/[attemptId] navigator keeps answer status without a visual check mark (4.6s)
  ok  73 [pixel7] › e2e\shared-layout.spec.ts:125:1 › drawer link click returns focus to the open button (5.7s)
  ok  75 [pixel7] › e2e\shared-layout.spec.ts:168:1 › /attempts/[attemptId] question navigator grid fits at 1000px (5.1s)
  ok  77 [pixel7] › e2e\shared-layout.spec.ts:297:1 › /attempts/[attemptId] toggles the review flag on the current question (3.3s)
  ok  76 [pixel7] › e2e\shared-layout.spec.ts:258:1 › /attempts/[attemptId]/result shows the locked answer screen (5.0s)
  ok  78 [pixel7] › e2e\shared-layout.spec.ts:325:1 › /attempts/[attemptId] desktop sidebar shows the running timer and progress (6.0s)
  ok  79 [pixel7] › e2e\shared-layout.spec.ts:365:1 › /attempts/[attemptId] question sheet works at Pixel 7 width (5.3s)
  ok  80 [pixel7] › e2e\shared-layout.spec.ts:398:1 › /admin/users desktop uses a fixed sidebar with an active link (5.6s)
  ok  81 [pixel7] › e2e\shared-layout.spec.ts:470:1 › /admin/users mobile drawer opens, closes and restores focus (6.6s)
  ok  83 [pixel7] › e2e\shared-layout.spec.ts:542:1 › /admin/users uses one uppercase h1 and a named table section with badges (5.0s)
  ok  82 [pixel7] › e2e\shared-layout.spec.ts:528:1 › /teacher/exams marks the query link active after client navigation (6.7s)
  ok  84 [pixel7] › e2e\shared-layout.spec.ts:579:1 › /teacher/questions uses one uppercase h1 and a named table section with badges (5.3s)
  ok  85 [pixel7] › e2e\shared-layout.spec.ts:605:1 › /teacher/exams?mode=create exposes VR-06 and VR-07 input bounds (5.0s)
  ok  86 [pixel7] › e2e\shared-layout.spec.ts:617:1 › /teacher/exams?mode=create keeps the title required (4.4s)
  ok  87 [pixel7] › e2e\shared-layout.spec.ts:626:1 › /teacher/exams?mode=create rejects a duration outside 1-480 (4.7s)
  ok  88 [pixel7] › e2e\shared-layout.spec.ts:640:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (4.8s)
  ok  89 [pixel7] › e2e\shared-layout.spec.ts:654:1 › /teacher/exams?mode=create marks both time inputs invalid when one is missing (5.9s)
  ok  90 [pixel7] › e2e\shared-layout.spec.ts:676:1 › /teacher/exams?mode=create rejects closesAt not after opensAt (5.6s)
  ok  91 [pixel7] › e2e\shared-layout.spec.ts:689:1 › /teacher/exams?mode=create saves a new exam and lists it (9.5s)
  ok  94 [pixel7] › e2e\shared-layout.spec.ts:737:1 › /teacher/exams?mode=create keeps question checkboxes centered and unshrunk (6.5s)
  ok  93 [pixel7] › e2e\shared-layout.spec.ts:722:1 › /admin/users switches between mobile cards and desktop table at md (6.7s)
  ok  92 [pixel7] › e2e\shared-layout.spec.ts:705:1 › a teacher-created exam appears for the student (13.0s)
  ok  96 [pixel7] › e2e\student-attempt.spec.ts:37:1 › tải lại trang giữ nguyên đáp án đã lưu (10.5s)
  ok  97 [pixel7] › e2e\student-attempt.spec.ts:56:1 › đáp án chọn ngoại tuyến được đẩy lên khi có mạng lại (11.6s)
  ok  98 [pixel7] › e2e\student-attempt.spec.ts:119:1 › hết giờ thì chuyển sang trang kết quả (9.3s)
  ok  95 [pixel7] › e2e\student-attempt.spec.ts:10:1 › học viên bắt đầu, trả lời, nộp bài và thấy kết quả thật (15.0s)
  ok  99 [pixel7] › e2e\teacher-questions.spec.ts:103:1 › teacher thấy danh sách câu hỏi thật từ seed (3.7s)
  ok 100 [pixel7] › e2e\teacher-questions.spec.ts:114:1 › teacher mở câu hỏi, sửa và lưu thật vào máy chủ (4.5s)


  1) [pixel7] › e2e\class-exam-form.spec.ts:5:1 › form de cho phep gan lop va giu lua chon khi sua ─

    Error: expect(locator).toBeVisible() failed

    Locator: getByText('Lớp: Lop E2E e2e_cls_mxy50nk2_6h13d6')
    Expected: visible
    Timeout: 5000ms
    Error: element(s) not found

    Call log:
      - Expect "toBeVisible" getByText('Lớp: Lop E2E e2e_cls_mxy50nk2_6h13d6') with timeout 5000ms
      - waiting for getByText('Lớp: Lop E2E e2e_cls_mxy50nk2_6h13d6')


      33 |     await page.goto('/teacher/exams');
      34 |     await page.getByRole('link', { name: fixture.className }).first().click();
    > 35 |     await expect(page.getByText(`Lớp: ${fixture.className}`)).toBeVisible();
         |                                                               ^
      36 |     await page.getByRole('link', { name: 'Sửa' }).click();
      37 |
      38 |     const checked = page.getByRole('checkbox', { name: fixture.className, exact: true });
        at D:\thuc tap\test-site\e2e\class-exam-form.spec.ts:35:63

    Error Context: test-results\class-exam-form-form-de-ch-336ee-lop-va-giu-lua-chon-khi-sua-pixel7\error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results\class-exam-form-form-de-ch-336ee-lop-va-giu-lua-chon-khi-sua-pixel7\trace.zip
    Usage:

        npx playwright show-trace test-results\class-exam-form-form-de-ch-336ee-lop-va-giu-lua-chon-khi-sua-pixel7\trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  1 failed
    [pixel7] › e2e\class-exam-form.spec.ts:5:1 › form de cho phep gan lop va giu lua chon khi sua ──
  99 passed (5.0m)
(node:2088) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:4696) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:9944) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:19428) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:18764) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:8464) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:5932) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:9316) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:18308) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
EXIT=1
```

### Chạy lại toàn bộ E2E với 2 worker như môi trường CI

```text
$ npx playwright test --workers=2

Running 100 tests using 2 workers

  ok   1 [chromium] › e2e\admin-classes.spec.ts:74:1 › giao vien truy cap /admin/classes nhan 404 chung (4.9s)
  ok   3 [chromium] › e2e\attempt-edge-cases.spec.ts:6:1 › hai tab nộp cùng lúc: một bản ghi điểm và cùng kết quả (5.8s)
  ok   4 [chromium] › e2e\attempt-edge-cases.spec.ts:54:1 › đáp án ngoại tuyến sau hết giờ không được tính và UI báo rõ (2.4s)
  ok   2 [chromium] › e2e\admin-classes.spec.ts:13:1 › admin tao lop, them hoc vien, gan va go de roi xoa lop (14.4s)
  ok   6 [chromium] › e2e\class-exam-form.spec.ts:5:1 › form de cho phep gan lop va giu lua chon khi sua (7.9s)
  ok   5 [chromium] › e2e\class-assignment.spec.ts:5:1 › giao vien gan de cho lop, chi thanh vien thay va bi go khoi lop giua luot van lam tiep nop duoc (17.8s)
  ok   7 [chromium] › e2e\class-management.spec.ts:13:1 › giao vien quan ly lop va thay chan xoa khi lop co de (10.0s)
  ok   9 [chromium] › e2e\k1-answer-leak.spec.ts:220:1 › hết giờ: không marker đáp án trong phản hồi hết hạn (6.5s)
  ok   8 [chromium] › e2e\k1-answer-leak.spec.ts:78:1 › đề còn mở: không marker đáp án trong HTML, RSC và mọi phản hồi (8.7s)
  ok  11 [chromium] › e2e\routes.spec.ts:12:3 › /exams returns 200 and shows Vietnamese content (2.2s)
  ok  12 [chromium] › e2e\routes.spec.ts:12:3 › /login returns 200 and shows Vietnamese content (421ms)
  ok  13 [chromium] › e2e\routes.spec.ts:12:3 › /teacher/questions returns 200 and shows Vietnamese content (1.9s)
  ok  14 [chromium] › e2e\routes.spec.ts:12:3 › /admin/users returns 200 and shows Vietnamese content (2.3s)
  ok  10 [chromium] › e2e\keyboard-attempt.spec.ts:22:1 › hoc vien co the lam bai bang ban phim (11.0s)
  ok  15 [chromium] › e2e\routes.spec.ts:22:1 › /attempts/unknown shows the generic 404 page (3.4s)
  ok  16 [chromium] › e2e\shared-layout.spec.ts:5:1 › body dùng Source Sans 3 và heading dùng Lexend (4.8s)
  ok  17 [chromium] › e2e\shared-layout.spec.ts:33:1 › /teacher/questions shows the shared teacher navigation (4.6s)
  ok  18 [chromium] › e2e\shared-layout.spec.ts:51:1 › /admin/users shows the shared admin navigation (3.6s)
  ok  19 [chromium] › e2e\shared-layout.spec.ts:68:1 › /teacher/exams shows matching desktop and mobile rows (4.5s)
  ok  20 [chromium] › e2e\shared-layout.spec.ts:79:1 › /admin/users shows the users table or empty state from real data (4.0s)
  ok  21 [chromium] › e2e\shared-layout.spec.ts:94:1 › /admin/users keeps the nav link active (3.5s)
  ok  22 [chromium] › e2e\shared-layout.spec.ts:102:1 › drawer closes and drops dialog semantics when the viewport reaches lg (3.6s)
  ok  23 [chromium] › e2e\shared-layout.spec.ts:125:1 › drawer link click returns focus to the open button (3.5s)
  ok  24 [chromium] › e2e\shared-layout.spec.ts:140:1 › /attempts/[attemptId] navigator keeps answer status without a visual check mark (1.8s)
  ok  25 [chromium] › e2e\shared-layout.spec.ts:168:1 › /attempts/[attemptId] question navigator grid fits at 1000px (2.9s)
  ok  26 [chromium] › e2e\shared-layout.spec.ts:258:1 › /attempts/[attemptId]/result shows the locked answer screen (2.3s)
  ok  27 [chromium] › e2e\shared-layout.spec.ts:297:1 › /attempts/[attemptId] toggles the review flag on the current question (2.6s)
  ok  28 [chromium] › e2e\shared-layout.spec.ts:325:1 › /attempts/[attemptId] desktop sidebar shows the running timer and progress (3.1s)
  ok  29 [chromium] › e2e\shared-layout.spec.ts:365:1 › /attempts/[attemptId] question sheet works at Pixel 7 width (2.9s)
  ok  30 [chromium] › e2e\shared-layout.spec.ts:398:1 › /admin/users desktop uses a fixed sidebar with an active link (2.3s)
  ok  31 [chromium] › e2e\shared-layout.spec.ts:470:1 › /admin/users mobile drawer opens, closes and restores focus (3.3s)
  ok  32 [chromium] › e2e\shared-layout.spec.ts:528:1 › /teacher/exams marks the query link active after client navigation (2.6s)
  ok  34 [chromium] › e2e\shared-layout.spec.ts:579:1 › /teacher/questions uses one uppercase h1 and a named table section with badges (2.0s)
  ok  33 [chromium] › e2e\shared-layout.spec.ts:542:1 › /admin/users uses one uppercase h1 and a named table section with badges (3.0s)
  ok  35 [chromium] › e2e\shared-layout.spec.ts:605:1 › /teacher/exams?mode=create exposes VR-06 and VR-07 input bounds (1.8s)
  ok  36 [chromium] › e2e\shared-layout.spec.ts:617:1 › /teacher/exams?mode=create keeps the title required (2.4s)
  ok  37 [chromium] › e2e\shared-layout.spec.ts:626:1 › /teacher/exams?mode=create rejects a duration outside 1-480 (2.5s)
  ok  38 [chromium] › e2e\shared-layout.spec.ts:640:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (2.6s)
  ok  39 [chromium] › e2e\shared-layout.spec.ts:654:1 › /teacher/exams?mode=create marks both time inputs invalid when one is missing (2.0s)
  ok  40 [chromium] › e2e\shared-layout.spec.ts:676:1 › /teacher/exams?mode=create rejects closesAt not after opensAt (2.2s)
  ok  41 [chromium] › e2e\shared-layout.spec.ts:689:1 › /teacher/exams?mode=create saves a new exam and lists it (3.5s)
  ok  43 [chromium] › e2e\shared-layout.spec.ts:722:1 › /admin/users switches between mobile cards and desktop table at md (3.1s)
  ok  42 [chromium] › e2e\shared-layout.spec.ts:705:1 › a teacher-created exam appears for the student (5.0s)
  ok  44 [chromium] › e2e\shared-layout.spec.ts:737:1 › /teacher/exams?mode=create keeps question checkboxes centered and unshrunk (2.2s)
  ok  45 [chromium] › e2e\student-attempt.spec.ts:10:1 › học viên bắt đầu, trả lời, nộp bài và thấy kết quả thật (6.3s)
  ok  46 [chromium] › e2e\student-attempt.spec.ts:37:1 › tải lại trang giữ nguyên đáp án đã lưu (4.3s)
  ok  47 [chromium] › e2e\student-attempt.spec.ts:56:1 › đáp án chọn ngoại tuyến được đẩy lên khi có mạng lại (3.0s)
  ok  49 [chromium] › e2e\teacher-questions.spec.ts:103:1 › teacher thấy danh sách câu hỏi thật từ seed (1.7s)
  ok  50 [chromium] › e2e\teacher-questions.spec.ts:114:1 › teacher mở câu hỏi, sửa và lưu thật vào máy chủ (2.3s)
  ok  48 [chromium] › e2e\student-attempt.spec.ts:119:1 › hết giờ thì chuyển sang trang kết quả (7.5s)
  ok  51 [pixel7] › e2e\admin-classes.spec.ts:74:1 › giao vien truy cap /admin/classes nhan 404 chung (2.8s)
  ok  53 [pixel7] › e2e\attempt-edge-cases.spec.ts:6:1 › hai tab nộp cùng lúc: một bản ghi điểm và cùng kết quả (4.6s)
  ok  54 [pixel7] › e2e\attempt-edge-cases.spec.ts:54:1 › đáp án ngoại tuyến sau hết giờ không được tính và UI báo rõ (2.4s)
  ok  52 [pixel7] › e2e\admin-classes.spec.ts:13:1 › admin tao lop, them hoc vien, gan va go de roi xoa lop (10.8s)
  ok  56 [pixel7] › e2e\class-exam-form.spec.ts:5:1 › form de cho phep gan lop va giu lua chon khi sua (4.6s)
  ok  57 [pixel7] › e2e\class-management.spec.ts:13:1 › giao vien quan ly lop va thay chan xoa khi lop co de (7.1s)
  ok  55 [pixel7] › e2e\class-assignment.spec.ts:5:1 › giao vien gan de cho lop, chi thanh vien thay va bi go khoi lop giua luot van lam tiep nop duoc (12.7s)
  ok  59 [pixel7] › e2e\k1-answer-leak.spec.ts:220:1 › hết giờ: không marker đáp án trong phản hồi hết hạn (8.4s)
  ok  58 [pixel7] › e2e\k1-answer-leak.spec.ts:78:1 › đề còn mở: không marker đáp án trong HTML, RSC và mọi phản hồi (11.0s)
  ok  61 [pixel7] › e2e\routes.spec.ts:12:3 › /exams returns 200 and shows Vietnamese content (2.5s)
  ok  62 [pixel7] › e2e\routes.spec.ts:12:3 › /login returns 200 and shows Vietnamese content (485ms)
  ok  63 [pixel7] › e2e\routes.spec.ts:12:3 › /teacher/questions returns 200 and shows Vietnamese content (1.7s)
  ok  60 [pixel7] › e2e\keyboard-attempt.spec.ts:22:1 › hoc vien co the lam bai bang ban phim (7.3s)
  ok  65 [pixel7] › e2e\routes.spec.ts:22:1 › /attempts/unknown shows the generic 404 page (1.8s)
  ok  64 [pixel7] › e2e\routes.spec.ts:12:3 › /admin/users returns 200 and shows Vietnamese content (2.4s)
  ok  66 [pixel7] › e2e\shared-layout.spec.ts:5:1 › body dùng Source Sans 3 và heading dùng Lexend (1.7s)
  ok  67 [pixel7] › e2e\shared-layout.spec.ts:33:1 › /teacher/questions shows the shared teacher navigation (2.4s)
  ok  68 [pixel7] › e2e\shared-layout.spec.ts:51:1 › /admin/users shows the shared admin navigation (2.1s)
  ok  69 [pixel7] › e2e\shared-layout.spec.ts:68:1 › /teacher/exams shows matching desktop and mobile rows (2.3s)
  ok  70 [pixel7] › e2e\shared-layout.spec.ts:79:1 › /admin/users shows the users table or empty state from real data (2.1s)
  ok  71 [pixel7] › e2e\shared-layout.spec.ts:94:1 › /admin/users keeps the nav link active (2.3s)
  ok  72 [pixel7] › e2e\shared-layout.spec.ts:102:1 › drawer closes and drops dialog semantics when the viewport reaches lg (2.5s)
  ok  74 [pixel7] › e2e\shared-layout.spec.ts:140:1 › /attempts/[attemptId] navigator keeps answer status without a visual check mark (1.7s)
  ok  73 [pixel7] › e2e\shared-layout.spec.ts:125:1 › drawer link click returns focus to the open button (3.2s)
  ok  75 [pixel7] › e2e\shared-layout.spec.ts:168:1 › /attempts/[attemptId] question navigator grid fits at 1000px (1.2s)
  ok  76 [pixel7] › e2e\shared-layout.spec.ts:258:1 › /attempts/[attemptId]/result shows the locked answer screen (1.8s)
  ok  77 [pixel7] › e2e\shared-layout.spec.ts:297:1 › /attempts/[attemptId] toggles the review flag on the current question (2.0s)
  ok  78 [pixel7] › e2e\shared-layout.spec.ts:325:1 › /attempts/[attemptId] desktop sidebar shows the running timer and progress (2.1s)
  ok  79 [pixel7] › e2e\shared-layout.spec.ts:365:1 › /attempts/[attemptId] question sheet works at Pixel 7 width (2.0s)
  ok  80 [pixel7] › e2e\shared-layout.spec.ts:398:1 › /admin/users desktop uses a fixed sidebar with an active link (2.4s)
  ok  81 [pixel7] › e2e\shared-layout.spec.ts:470:1 › /admin/users mobile drawer opens, closes and restores focus (3.1s)
  ok  82 [pixel7] › e2e\shared-layout.spec.ts:528:1 › /teacher/exams marks the query link active after client navigation (2.6s)
  ok  83 [pixel7] › e2e\shared-layout.spec.ts:542:1 › /admin/users uses one uppercase h1 and a named table section with badges (2.0s)
  ok  84 [pixel7] › e2e\shared-layout.spec.ts:579:1 › /teacher/questions uses one uppercase h1 and a named table section with badges (2.1s)
  ok  85 [pixel7] › e2e\shared-layout.spec.ts:605:1 › /teacher/exams?mode=create exposes VR-06 and VR-07 input bounds (1.8s)
  ok  86 [pixel7] › e2e\shared-layout.spec.ts:617:1 › /teacher/exams?mode=create keeps the title required (2.1s)
  ok  87 [pixel7] › e2e\shared-layout.spec.ts:626:1 › /teacher/exams?mode=create rejects a duration outside 1-480 (2.4s)
  ok  88 [pixel7] › e2e\shared-layout.spec.ts:640:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (2.4s)
  ok  89 [pixel7] › e2e\shared-layout.spec.ts:654:1 › /teacher/exams?mode=create marks both time inputs invalid when one is missing (2.3s)
  ok  90 [pixel7] › e2e\shared-layout.spec.ts:676:1 › /teacher/exams?mode=create rejects closesAt not after opensAt (2.3s)
  ok  91 [pixel7] › e2e\shared-layout.spec.ts:689:1 › /teacher/exams?mode=create saves a new exam and lists it (3.4s)
  ok  93 [pixel7] › e2e\shared-layout.spec.ts:722:1 › /admin/users switches between mobile cards and desktop table at md (3.1s)
  ok  92 [pixel7] › e2e\shared-layout.spec.ts:705:1 › a teacher-created exam appears for the student (4.9s)
  ok  94 [pixel7] › e2e\shared-layout.spec.ts:737:1 › /teacher/exams?mode=create keeps question checkboxes centered and unshrunk (2.1s)
  ok  96 [pixel7] › e2e\student-attempt.spec.ts:37:1 › tải lại trang giữ nguyên đáp án đã lưu (1.8s)
  ok  95 [pixel7] › e2e\student-attempt.spec.ts:10:1 › học viên bắt đầu, trả lời, nộp bài và thấy kết quả thật (4.7s)
  ok  97 [pixel7] › e2e\student-attempt.spec.ts:56:1 › đáp án chọn ngoại tuyến được đẩy lên khi có mạng lại (2.6s)
  ok  99 [pixel7] › e2e\teacher-questions.spec.ts:103:1 › teacher thấy danh sách câu hỏi thật từ seed (1.6s)
  ok 100 [pixel7] › e2e\teacher-questions.spec.ts:114:1 › teacher mở câu hỏi, sửa và lưu thật vào máy chủ (2.1s)
  ok  98 [pixel7] › e2e\student-attempt.spec.ts:119:1 › hết giờ thì chuyển sang trang kết quả (7.0s)

  100 passed (3.4m)
(node:17948) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:12340) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:2872) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:4912) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
[WebServer] ⨯ TypeError: Cannot read properties of null (reading 'name')
[WebServer]     at D:\thuc tap\test-site\.next\server\chunks\ssr\src_1hkjbagxezgo1._.js:1:2260
[WebServer]     at Array.map (<anonymous>)
[WebServer]     at D:\thuc tap\test-site\.next\server\chunks\ssr\src_1hkjbagxezgo1._.js:1:2210
[WebServer]     at process.processTicksAndRejections (node:internal/process/task_queues:103:5)
[WebServer]     at async Promise.all (index 1)
[WebServer]     at async D:\thuc tap\test-site\.next\server\chunks\ssr\src_1hkjbagxezgo1._.js:1:398 {
[WebServer]   digest: '869758779'
[WebServer] }
EXIT=0
```


### Bộ kiểm tra trên HEAD cuối với 2 worker (fail ở test layout không liên quan)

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


 Test Files  66 passed (66)
      Tests  529 passed (529)
   Start at  10:29:24
   Duration  54.86s (setup 46%, environment 22%, tests 21%, import 6%, transform 3%, worker 1%)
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


✔ Generated Prisma Client (7.10.1) to .\src\generated\prisma in 314ms

▲ Next.js 16.5.1 (Turbopack)
- Environments: .env.production, .env
✓ Running next.config.ts took 162ms
- Cache Components enabled
- Partial Prefetching enabled

  Creating an optimized production build ...
✓ Compiled successfully in 4.7s
  Running TypeScript ...
  Finished TypeScript in 4.2s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/22) ...
  Generating static pages using 7 workers (5/22) 
  Generating static pages using 7 workers (10/22) 
  Generating static pages using 7 workers (16/22) 
✓ Generating static pages using 7 workers (22/22) in 1515ms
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


Running 100 tests using 2 workers

  ok   1 [chromium] › e2e\admin-classes.spec.ts:74:1 › giao vien truy cap /admin/classes nhan 404 chung (5.3s)
  ok   3 [chromium] › e2e\attempt-edge-cases.spec.ts:6:1 › hai tab nộp cùng lúc: một bản ghi điểm và cùng kết quả (6.3s)
  ok   4 [chromium] › e2e\attempt-edge-cases.spec.ts:54:1 › đáp án ngoại tuyến sau hết giờ không được tính và UI báo rõ (3.3s)
  ok   2 [chromium] › e2e\admin-classes.spec.ts:13:1 › admin tao lop, them hoc vien, gan va go de roi xoa lop (16.3s)
  ok   6 [chromium] › e2e\class-exam-form.spec.ts:5:1 › form de cho phep gan lop va giu lua chon khi sua (7.9s)
  ok   7 [chromium] › e2e\class-management.spec.ts:13:1 › giao vien quan ly lop va thay chan xoa khi lop co de (9.6s)
  ok   5 [chromium] › e2e\class-assignment.spec.ts:5:1 › giao vien gan de cho lop, chi thanh vien thay va bi go khoi lop giua luot van lam tiep nop duoc (18.9s)
  ok   9 [chromium] › e2e\k1-answer-leak.spec.ts:220:1 › hết giờ: không marker đáp án trong phản hồi hết hạn (7.3s)
  ok   8 [chromium] › e2e\k1-answer-leak.spec.ts:78:1 › đề còn mở: không marker đáp án trong HTML, RSC và mọi phản hồi (10.4s)
  ok  11 [chromium] › e2e\routes.spec.ts:12:3 › /exams returns 200 and shows Vietnamese content (2.8s)
  ok  12 [chromium] › e2e\routes.spec.ts:12:3 › /login returns 200 and shows Vietnamese content (592ms)
  ok  13 [chromium] › e2e\routes.spec.ts:12:3 › /teacher/questions returns 200 and shows Vietnamese content (2.1s)
  ok  14 [chromium] › e2e\routes.spec.ts:12:3 › /admin/users returns 200 and shows Vietnamese content (2.3s)
  ok  10 [chromium] › e2e\keyboard-attempt.spec.ts:22:1 › hoc vien co the lam bai bang ban phim (10.9s)
  ok  15 [chromium] › e2e\routes.spec.ts:22:1 › /attempts/unknown shows the generic 404 page (2.8s)
  ok  16 [chromium] › e2e\shared-layout.spec.ts:5:1 › body dùng Source Sans 3 và heading dùng Lexend (3.0s)
  ok  17 [chromium] › e2e\shared-layout.spec.ts:33:1 › /teacher/questions shows the shared teacher navigation (2.7s)
  ok  18 [chromium] › e2e\shared-layout.spec.ts:51:1 › /admin/users shows the shared admin navigation (3.1s)
  ok  19 [chromium] › e2e\shared-layout.spec.ts:68:1 › /teacher/exams shows matching desktop and mobile rows (2.7s)
  ok  20 [chromium] › e2e\shared-layout.spec.ts:79:1 › /admin/users shows the users table or empty state from real data (2.6s)
  ok  21 [chromium] › e2e\shared-layout.spec.ts:94:1 › /admin/users keeps the nav link active (2.7s)
  ok  22 [chromium] › e2e\shared-layout.spec.ts:102:1 › drawer closes and drops dialog semantics when the viewport reaches lg (3.9s)
  ok  23 [chromium] › e2e\shared-layout.spec.ts:125:1 › drawer link click returns focus to the open button (2.8s)
  ok  24 [chromium] › e2e\shared-layout.spec.ts:140:1 › /attempts/[attemptId] navigator keeps answer status without a visual check mark (2.0s)
  ok  25 [chromium] › e2e\shared-layout.spec.ts:168:1 › /attempts/[attemptId] question navigator grid fits at 1000px (2.6s)
  ok  26 [chromium] › e2e\shared-layout.spec.ts:258:1 › /attempts/[attemptId]/result shows the locked answer screen (3.0s)
  ok  27 [chromium] › e2e\shared-layout.spec.ts:297:1 › /attempts/[attemptId] toggles the review flag on the current question (2.8s)
  ok  28 [chromium] › e2e\shared-layout.spec.ts:325:1 › /attempts/[attemptId] desktop sidebar shows the running timer and progress (3.4s)
  ok  29 [chromium] › e2e\shared-layout.spec.ts:365:1 › /attempts/[attemptId] question sheet works at Pixel 7 width (4.1s)
  ok  30 [chromium] › e2e\shared-layout.spec.ts:398:1 › /admin/users desktop uses a fixed sidebar with an active link (2.5s)
  ok  32 [chromium] › e2e\shared-layout.spec.ts:528:1 › /teacher/exams marks the query link active after client navigation (3.2s)
  ok  31 [chromium] › e2e\shared-layout.spec.ts:470:1 › /admin/users mobile drawer opens, closes and restores focus (3.6s)
  ok  34 [chromium] › e2e\shared-layout.spec.ts:579:1 › /teacher/questions uses one uppercase h1 and a named table section with badges (2.8s)
  ok  33 [chromium] › e2e\shared-layout.spec.ts:542:1 › /admin/users uses one uppercase h1 and a named table section with badges (2.9s)
  ok  35 [chromium] › e2e\shared-layout.spec.ts:605:1 › /teacher/exams?mode=create exposes VR-06 and VR-07 input bounds (2.7s)
  ok  36 [chromium] › e2e\shared-layout.spec.ts:617:1 › /teacher/exams?mode=create keeps the title required (2.7s)
  ok  38 [chromium] › e2e\shared-layout.spec.ts:640:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (2.9s)
  ok  37 [chromium] › e2e\shared-layout.spec.ts:626:1 › /teacher/exams?mode=create rejects a duration outside 1-480 (3.2s)
  ok  40 [chromium] › e2e\shared-layout.spec.ts:676:1 › /teacher/exams?mode=create rejects closesAt not after opensAt (2.1s)
  ok  39 [chromium] › e2e\shared-layout.spec.ts:654:1 › /teacher/exams?mode=create marks both time inputs invalid when one is missing (2.7s)
  ok  41 [chromium] › e2e\shared-layout.spec.ts:689:1 › /teacher/exams?mode=create saves a new exam and lists it (3.4s)
  ok  42 [chromium] › e2e\shared-layout.spec.ts:705:1 › a teacher-created exam appears for the student (4.8s)
  ok  43 [chromium] › e2e\shared-layout.spec.ts:722:1 › /admin/users switches between mobile cards and desktop table at md (2.7s)
  ok  44 [chromium] › e2e\shared-layout.spec.ts:737:1 › /teacher/exams?mode=create keeps question checkboxes centered and unshrunk (2.5s)
  ok  45 [chromium] › e2e\student-attempt.spec.ts:10:1 › học viên bắt đầu, trả lời, nộp bài và thấy kết quả thật (5.5s)
  ok  46 [chromium] › e2e\student-attempt.spec.ts:37:1 › tải lại trang giữ nguyên đáp án đã lưu (3.8s)
  ok  47 [chromium] › e2e\student-attempt.spec.ts:56:1 › đáp án chọn ngoại tuyến được đẩy lên khi có mạng lại (3.4s)
  ok  49 [chromium] › e2e\teacher-questions.spec.ts:103:1 › teacher thấy danh sách câu hỏi thật từ seed (1.6s)
  ok  48 [chromium] › e2e\student-attempt.spec.ts:119:1 › hết giờ thì chuyển sang trang kết quả (7.0s)
  ok  50 [chromium] › e2e\teacher-questions.spec.ts:114:1 › teacher mở câu hỏi, sửa và lưu thật vào máy chủ (3.3s)
  ok  52 [pixel7] › e2e\admin-classes.spec.ts:74:1 › giao vien truy cap /admin/classes nhan 404 chung (2.1s)
  ok  53 [pixel7] › e2e\attempt-edge-cases.spec.ts:6:1 › hai tab nộp cùng lúc: một bản ghi điểm và cùng kết quả (3.5s)
  ok  54 [pixel7] › e2e\attempt-edge-cases.spec.ts:54:1 › đáp án ngoại tuyến sau hết giờ không được tính và UI báo rõ (2.3s)
  ok  51 [pixel7] › e2e\admin-classes.spec.ts:13:1 › admin tao lop, them hoc vien, gan va go de roi xoa lop (9.9s)
  ok  56 [pixel7] › e2e\class-exam-form.spec.ts:5:1 › form de cho phep gan lop va giu lua chon khi sua (5.1s)
  ok  55 [pixel7] › e2e\class-assignment.spec.ts:5:1 › giao vien gan de cho lop, chi thanh vien thay va bi go khoi lop giua luot van lam tiep nop duoc (12.1s)
  ok  57 [pixel7] › e2e\class-management.spec.ts:13:1 › giao vien quan ly lop va thay chan xoa khi lop co de (6.3s)
  ok  59 [pixel7] › e2e\k1-answer-leak.spec.ts:220:1 › hết giờ: không marker đáp án trong phản hồi hết hạn (4.7s)
  ok  58 [pixel7] › e2e\k1-answer-leak.spec.ts:78:1 › đề còn mở: không marker đáp án trong HTML, RSC và mọi phản hồi (7.3s)
  ok  61 [pixel7] › e2e\routes.spec.ts:12:3 › /exams returns 200 and shows Vietnamese content (2.2s)
  ok  62 [pixel7] › e2e\routes.spec.ts:12:3 › /login returns 200 and shows Vietnamese content (423ms)
  ok  63 [pixel7] › e2e\routes.spec.ts:12:3 › /teacher/questions returns 200 and shows Vietnamese content (1.7s)
  ok  60 [pixel7] › e2e\keyboard-attempt.spec.ts:22:1 › hoc vien co the lam bai bang ban phim (7.8s)
  ok  64 [pixel7] › e2e\routes.spec.ts:12:3 › /admin/users returns 200 and shows Vietnamese content (1.8s)
  ok  65 [pixel7] › e2e\routes.spec.ts:22:1 › /attempts/unknown shows the generic 404 page (2.3s)
  ok  66 [pixel7] › e2e\shared-layout.spec.ts:5:1 › body dùng Source Sans 3 và heading dùng Lexend (2.2s)
  ok  67 [pixel7] › e2e\shared-layout.spec.ts:33:1 › /teacher/questions shows the shared teacher navigation (2.4s)
  ok  68 [pixel7] › e2e\shared-layout.spec.ts:51:1 › /admin/users shows the shared admin navigation (2.6s)
  ok  69 [pixel7] › e2e\shared-layout.spec.ts:68:1 › /teacher/exams shows matching desktop and mobile rows (2.4s)
  ok  70 [pixel7] › e2e\shared-layout.spec.ts:79:1 › /admin/users shows the users table or empty state from real data (2.2s)
  ok  72 [pixel7] › e2e\shared-layout.spec.ts:102:1 › drawer closes and drops dialog semantics when the viewport reaches lg (2.4s)
  x   71 [pixel7] › e2e\shared-layout.spec.ts:94:1 › /admin/users keeps the nav link active (2.4s)
  ok  73 [pixel7] › e2e\shared-layout.spec.ts:125:1 › drawer link click returns focus to the open button (2.3s)
  ok  74 [pixel7] › e2e\shared-layout.spec.ts:140:1 › /attempts/[attemptId] navigator keeps answer status without a visual check mark (2.7s)
  ok  75 [pixel7] › e2e\shared-layout.spec.ts:168:1 › /attempts/[attemptId] question navigator grid fits at 1000px (2.6s)
  ok  76 [pixel7] › e2e\shared-layout.spec.ts:258:1 › /attempts/[attemptId]/result shows the locked answer screen (2.2s)
  ok  77 [pixel7] › e2e\shared-layout.spec.ts:297:1 › /attempts/[attemptId] toggles the review flag on the current question (1.9s)
  ok  78 [pixel7] › e2e\shared-layout.spec.ts:325:1 › /attempts/[attemptId] desktop sidebar shows the running timer and progress (2.1s)
  ok  79 [pixel7] › e2e\shared-layout.spec.ts:365:1 › /attempts/[attemptId] question sheet works at Pixel 7 width (2.0s)
  ok  80 [pixel7] › e2e\shared-layout.spec.ts:398:1 › /admin/users desktop uses a fixed sidebar with an active link (2.5s)
  ok  81 [pixel7] › e2e\shared-layout.spec.ts:470:1 › /admin/users mobile drawer opens, closes and restores focus (3.4s)
  ok  82 [pixel7] › e2e\shared-layout.spec.ts:528:1 › /teacher/exams marks the query link active after client navigation (3.0s)
  ok  83 [pixel7] › e2e\shared-layout.spec.ts:542:1 › /admin/users uses one uppercase h1 and a named table section with badges (2.1s)
  ok  85 [pixel7] › e2e\shared-layout.spec.ts:605:1 › /teacher/exams?mode=create exposes VR-06 and VR-07 input bounds (1.7s)
  ok  84 [pixel7] › e2e\shared-layout.spec.ts:579:1 › /teacher/questions uses one uppercase h1 and a named table section with badges (2.3s)
  ok  86 [pixel7] › e2e\shared-layout.spec.ts:617:1 › /teacher/exams?mode=create keeps the title required (2.3s)
  ok  87 [pixel7] › e2e\shared-layout.spec.ts:626:1 › /teacher/exams?mode=create rejects a duration outside 1-480 (2.8s)
  ok  88 [pixel7] › e2e\shared-layout.spec.ts:640:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (2.4s)
  ok  89 [pixel7] › e2e\shared-layout.spec.ts:654:1 › /teacher/exams?mode=create marks both time inputs invalid when one is missing (2.1s)
  ok  90 [pixel7] › e2e\shared-layout.spec.ts:676:1 › /teacher/exams?mode=create rejects closesAt not after opensAt (2.2s)
  ok  91 [pixel7] › e2e\shared-layout.spec.ts:689:1 › /teacher/exams?mode=create saves a new exam and lists it (3.4s)
  ok  93 [pixel7] › e2e\shared-layout.spec.ts:722:1 › /admin/users switches between mobile cards and desktop table at md (7.3s)
  ok  92 [pixel7] › e2e\shared-layout.spec.ts:705:1 › a teacher-created exam appears for the student (9.3s)
  ok  94 [pixel7] › e2e\shared-layout.spec.ts:737:1 › /teacher/exams?mode=create keeps question checkboxes centered and unshrunk (4.7s)
  ok  95 [pixel7] › e2e\student-attempt.spec.ts:10:1 › học viên bắt đầu, trả lời, nộp bài và thấy kết quả thật (6.6s)
  ok  96 [pixel7] › e2e\student-attempt.spec.ts:37:1 › tải lại trang giữ nguyên đáp án đã lưu (2.2s)
  ok  97 [pixel7] › e2e\student-attempt.spec.ts:56:1 › đáp án chọn ngoại tuyến được đẩy lên khi có mạng lại (3.1s)
  ok  99 [pixel7] › e2e\teacher-questions.spec.ts:103:1 › teacher thấy danh sách câu hỏi thật từ seed (1.9s)
  ok  98 [pixel7] › e2e\student-attempt.spec.ts:119:1 › hết giờ thì chuyển sang trang kết quả (7.4s)
  ok 100 [pixel7] › e2e\teacher-questions.spec.ts:114:1 › teacher mở câu hỏi, sửa và lưu thật vào máy chủ (2.8s)


  1) [pixel7] › e2e\shared-layout.spec.ts:94:1 › /admin/users keeps the nav link active ────────────

    Error: expect(locator).toHaveAttribute(expected) failed

    Locator: locator('nav[aria-label="Điều hướng quản trị"]').locator('a[href="/admin/users"]')
    Expected: "page"
    Error: strict mode violation: locator('nav[aria-label="Điều hướng quản trị"]').locator('a[href="/admin/users"]') resolved to 2 elements:
        1) <a href="/admin/users" class="flex min-h-[44px] items-center rounded-lg px-3 py-2 text-sm text-[var(--color-neutral-600)] hover:bg-[var(--color-primary-soft)] text-[var(--color-surface)] hover:bg-[var(--color-primary-hover)]!">Người dùng</a> aka locator('#app-sidebar').getByText('Người dùng')
        2) <a aria-current="page" href="/admin/users" class="flex min-h-[44px] items-center rounded-lg px-3 py-2 text-sm text-[var(--color-neutral-600)] hover:bg-[var(--color-primary-soft)] bg-[var(--color-surface)] text-[var(--color-primary)] hover:bg-[var(--color-primary-soft)]">Người dùng</a> aka getByText('Người dùng').nth(3)

    Call log:
      - Expect "toHaveAttribute" locator('nav[aria-label="Điều hướng quản trị"]').locator('a[href="/admin/users"]') with timeout 5000ms
      - waiting for locator('nav[aria-label="Điều hướng quản trị"]').locator('a[href="/admin/users"]')


       96 |   await page.goto('/admin/users');
       97 |   const nav = page.locator('nav[aria-label="Điều hướng quản trị"]');
    >  98 |   await expect(nav.locator('a[href="/admin/users"]')).toHaveAttribute('aria-current', 'page');
          |                                                       ^
       99 |   await expect(nav.locator('a[aria-current="page"]')).toHaveCount(1);
      100 | });
      101 |
        at D:\thuc tap\test-site\e2e\shared-layout.spec.ts:98:55

    Error Context: test-results\shared-layout--admin-users-keeps-the-nav-link-active-pixel7\error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results\shared-layout--admin-users-keeps-the-nav-link-active-pixel7\trace.zip
    Usage:

        npx playwright show-trace test-results\shared-layout--admin-users-keeps-the-nav-link-active-pixel7\trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  1 failed
    [pixel7] › e2e\shared-layout.spec.ts:94:1 › /admin/users keeps the nav link active ─────────────
  99 passed (3.5m)
(node:17600) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:14148) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:15744) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:18812) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:12772) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
EXIT=1
```

### Bộ kiểm tra cuối cùng, E2E chạy tuần tự (workers=1)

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


 Test Files  66 passed (66)
      Tests  529 passed (529)
   Start at  10:35:08
   Duration  47.36s (setup 37%, tests 27%, environment 26%, import 7%, transform 2%, worker 1%)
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


✔ Generated Prisma Client (7.10.1) to .\src\generated\prisma in 257ms

▲ Next.js 16.5.1 (Turbopack)
- Environments: .env.production, .env
✓ Running next.config.ts took 50ms
- Cache Components enabled
- Partial Prefetching enabled

  Creating an optimized production build ...
✓ Compiled successfully in 1575ms
  Running TypeScript ...
  Finished TypeScript in 3.7s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/22) ...
  Generating static pages using 7 workers (5/22) 
  Generating static pages using 7 workers (10/22) 
  Generating static pages using 7 workers (16/22) 
✓ Generating static pages using 7 workers (22/22) in 1310ms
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
┌─────────────────────────────────────────────────────────┐
│  Update available 7.10.1 -> 8.0.0-rc.45                 │
│                                                         │
│  This is a major update - please follow the guide at    │
│  https://pris.ly/d/major-version-upgrade                │
│                                                         │
│  Run the following to update                            │
│    npm i --save-dev prisma@latest                       │
│    npm i @prisma/client@latest                          │
└─────────────────────────────────────────────────────────┘
EXIT=0

$ npm run test:e2e -- --workers=1

> test-site@0.1.0 test:e2e
> playwright test --workers=1


Running 100 tests using 1 worker

  ok   1 [chromium] › e2e\admin-classes.spec.ts:13:1 › admin tao lop, them hoc vien, gan va go de roi xoa lop (7.2s)
  ok   2 [chromium] › e2e\admin-classes.spec.ts:74:1 › giao vien truy cap /admin/classes nhan 404 chung (1.5s)
  ok   3 [chromium] › e2e\attempt-edge-cases.spec.ts:6:1 › hai tab nộp cùng lúc: một bản ghi điểm và cùng kết quả (2.6s)
  ok   4 [chromium] › e2e\attempt-edge-cases.spec.ts:54:1 › đáp án ngoại tuyến sau hết giờ không được tính và UI báo rõ (1.8s)
  ok   5 [chromium] › e2e\class-assignment.spec.ts:5:1 › giao vien gan de cho lop, chi thanh vien thay va bi go khoi lop giua luot van lam tiep nop duoc (8.9s)
  ok   6 [chromium] › e2e\class-exam-form.spec.ts:5:1 › form de cho phep gan lop va giu lua chon khi sua (2.8s)
  ok   7 [chromium] › e2e\class-management.spec.ts:13:1 › giao vien quan ly lop va thay chan xoa khi lop co de (4.3s)
  ok   8 [chromium] › e2e\k1-answer-leak.spec.ts:78:1 › đề còn mở: không marker đáp án trong HTML, RSC và mọi phản hồi (4.8s)
  ok   9 [chromium] › e2e\k1-answer-leak.spec.ts:220:1 › hết giờ: không marker đáp án trong phản hồi hết hạn (2.8s)
  ok  10 [chromium] › e2e\keyboard-attempt.spec.ts:22:1 › hoc vien co the lam bai bang ban phim (23.4s)
  ok  11 [chromium] › e2e\routes.spec.ts:12:3 › /exams returns 200 and shows Vietnamese content (2.3s)
  ok  12 [chromium] › e2e\routes.spec.ts:12:3 › /login returns 200 and shows Vietnamese content (499ms)
  ok  13 [chromium] › e2e\routes.spec.ts:12:3 › /teacher/questions returns 200 and shows Vietnamese content (1.7s)
  ok  14 [chromium] › e2e\routes.spec.ts:12:3 › /admin/users returns 200 and shows Vietnamese content (2.2s)
  ok  15 [chromium] › e2e\routes.spec.ts:22:1 › /attempts/unknown shows the generic 404 page (1.9s)
  ok  16 [chromium] › e2e\shared-layout.spec.ts:5:1 › body dùng Source Sans 3 và heading dùng Lexend (1.6s)
  ok  17 [chromium] › e2e\shared-layout.spec.ts:33:1 › /teacher/questions shows the shared teacher navigation (1.6s)
  ok  18 [chromium] › e2e\shared-layout.spec.ts:51:1 › /admin/users shows the shared admin navigation (1.7s)
  ok  19 [chromium] › e2e\shared-layout.spec.ts:68:1 › /teacher/exams shows matching desktop and mobile rows (2.0s)
  ok  20 [chromium] › e2e\shared-layout.spec.ts:79:1 › /admin/users shows the users table or empty state from real data (1.8s)
  ok  21 [chromium] › e2e\shared-layout.spec.ts:94:1 › /admin/users keeps the nav link active (1.8s)
  ok  22 [chromium] › e2e\shared-layout.spec.ts:102:1 › drawer closes and drops dialog semantics when the viewport reaches lg (2.0s)
  ok  23 [chromium] › e2e\shared-layout.spec.ts:125:1 › drawer link click returns focus to the open button (2.5s)
  ok  24 [chromium] › e2e\shared-layout.spec.ts:140:1 › /attempts/[attemptId] navigator keeps answer status without a visual check mark (1.4s)
  ok  25 [chromium] › e2e\shared-layout.spec.ts:168:1 › /attempts/[attemptId] question navigator grid fits at 1000px (1.4s)
  ok  26 [chromium] › e2e\shared-layout.spec.ts:258:1 › /attempts/[attemptId]/result shows the locked answer screen (1.4s)
  ok  27 [chromium] › e2e\shared-layout.spec.ts:297:1 › /attempts/[attemptId] toggles the review flag on the current question (1.1s)
  ok  28 [chromium] › e2e\shared-layout.spec.ts:325:1 › /attempts/[attemptId] desktop sidebar shows the running timer and progress (1.4s)
  ok  29 [chromium] › e2e\shared-layout.spec.ts:365:1 › /attempts/[attemptId] question sheet works at Pixel 7 width (1.2s)
  ok  30 [chromium] › e2e\shared-layout.spec.ts:398:1 › /admin/users desktop uses a fixed sidebar with an active link (1.9s)
  ok  31 [chromium] › e2e\shared-layout.spec.ts:470:1 › /admin/users mobile drawer opens, closes and restores focus (2.5s)
  ok  32 [chromium] › e2e\shared-layout.spec.ts:528:1 › /teacher/exams marks the query link active after client navigation (2.1s)
  ok  33 [chromium] › e2e\shared-layout.spec.ts:542:1 › /admin/users uses one uppercase h1 and a named table section with badges (1.8s)
  ok  34 [chromium] › e2e\shared-layout.spec.ts:579:1 › /teacher/questions uses one uppercase h1 and a named table section with badges (1.6s)
  ok  35 [chromium] › e2e\shared-layout.spec.ts:605:1 › /teacher/exams?mode=create exposes VR-06 and VR-07 input bounds (1.5s)
  ok  36 [chromium] › e2e\shared-layout.spec.ts:617:1 › /teacher/exams?mode=create keeps the title required (1.7s)
  ok  37 [chromium] › e2e\shared-layout.spec.ts:626:1 › /teacher/exams?mode=create rejects a duration outside 1-480 (2.0s)
  ok  38 [chromium] › e2e\shared-layout.spec.ts:640:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (1.7s)
  ok  39 [chromium] › e2e\shared-layout.spec.ts:654:1 › /teacher/exams?mode=create marks both time inputs invalid when one is missing (1.8s)
  ok  40 [chromium] › e2e\shared-layout.spec.ts:676:1 › /teacher/exams?mode=create rejects closesAt not after opensAt (1.7s)
  ok  41 [chromium] › e2e\shared-layout.spec.ts:689:1 › /teacher/exams?mode=create saves a new exam and lists it (2.2s)
  ok  42 [chromium] › e2e\shared-layout.spec.ts:705:1 › a teacher-created exam appears for the student (3.5s)
  ok  43 [chromium] › e2e\shared-layout.spec.ts:722:1 › /admin/users switches between mobile cards and desktop table at md (1.7s)
  ok  44 [chromium] › e2e\shared-layout.spec.ts:737:1 › /teacher/exams?mode=create keeps question checkboxes centered and unshrunk (1.5s)
  ok  45 [chromium] › e2e\student-attempt.spec.ts:10:1 › học viên bắt đầu, trả lời, nộp bài và thấy kết quả thật (3.2s)
  ok  46 [chromium] › e2e\student-attempt.spec.ts:37:1 › tải lại trang giữ nguyên đáp án đã lưu (1.8s)
  ok  47 [chromium] › e2e\student-attempt.spec.ts:56:1 › đáp án chọn ngoại tuyến được đẩy lên khi có mạng lại (1.7s)
  ok  48 [chromium] › e2e\student-attempt.spec.ts:119:1 › hết giờ thì chuyển sang trang kết quả (7.5s)
  ok  49 [chromium] › e2e\teacher-questions.spec.ts:103:1 › teacher thấy danh sách câu hỏi thật từ seed (1.5s)
  ok  50 [chromium] › e2e\teacher-questions.spec.ts:114:1 › teacher mở câu hỏi, sửa và lưu thật vào máy chủ (2.1s)
  ok  51 [pixel7] › e2e\admin-classes.spec.ts:13:1 › admin tao lop, them hoc vien, gan va go de roi xoa lop (5.7s)
  ok  52 [pixel7] › e2e\admin-classes.spec.ts:74:1 › giao vien truy cap /admin/classes nhan 404 chung (1.5s)
  ok  53 [pixel7] › e2e\attempt-edge-cases.spec.ts:6:1 › hai tab nộp cùng lúc: một bản ghi điểm và cùng kết quả (2.4s)
  ok  54 [pixel7] › e2e\attempt-edge-cases.spec.ts:54:1 › đáp án ngoại tuyến sau hết giờ không được tính và UI báo rõ (1.6s)
  ok  55 [pixel7] › e2e\class-assignment.spec.ts:5:1 › giao vien gan de cho lop, chi thanh vien thay va bi go khoi lop giua luot van lam tiep nop duoc (7.9s)
  ok  56 [pixel7] › e2e\class-exam-form.spec.ts:5:1 › form de cho phep gan lop va giu lua chon khi sua (2.5s)
  ok  57 [pixel7] › e2e\class-management.spec.ts:13:1 › giao vien quan ly lop va thay chan xoa khi lop co de (4.2s)
  ok  58 [pixel7] › e2e\k1-answer-leak.spec.ts:78:1 › đề còn mở: không marker đáp án trong HTML, RSC và mọi phản hồi (4.2s)
  ok  59 [pixel7] › e2e\k1-answer-leak.spec.ts:220:1 › hết giờ: không marker đáp án trong phản hồi hết hạn (2.7s)
  ok  60 [pixel7] › e2e\keyboard-attempt.spec.ts:22:1 › hoc vien co the lam bai bang ban phim (13.5s)
  ok  61 [pixel7] › e2e\routes.spec.ts:12:3 › /exams returns 200 and shows Vietnamese content (1.8s)
  ok  62 [pixel7] › e2e\routes.spec.ts:12:3 › /login returns 200 and shows Vietnamese content (298ms)
  ok  63 [pixel7] › e2e\routes.spec.ts:12:3 › /teacher/questions returns 200 and shows Vietnamese content (1.5s)
  ok  64 [pixel7] › e2e\routes.spec.ts:12:3 › /admin/users returns 200 and shows Vietnamese content (1.6s)
  ok  65 [pixel7] › e2e\routes.spec.ts:22:1 › /attempts/unknown shows the generic 404 page (1.5s)
  ok  66 [pixel7] › e2e\shared-layout.spec.ts:5:1 › body dùng Source Sans 3 và heading dùng Lexend (1.5s)
  ok  67 [pixel7] › e2e\shared-layout.spec.ts:33:1 › /teacher/questions shows the shared teacher navigation (1.6s)
  ok  68 [pixel7] › e2e\shared-layout.spec.ts:51:1 › /admin/users shows the shared admin navigation (1.7s)
  ok  69 [pixel7] › e2e\shared-layout.spec.ts:68:1 › /teacher/exams shows matching desktop and mobile rows (1.7s)
  ok  70 [pixel7] › e2e\shared-layout.spec.ts:79:1 › /admin/users shows the users table or empty state from real data (1.7s)
  ok  71 [pixel7] › e2e\shared-layout.spec.ts:94:1 › /admin/users keeps the nav link active (1.5s)
  ok  72 [pixel7] › e2e\shared-layout.spec.ts:102:1 › drawer closes and drops dialog semantics when the viewport reaches lg (1.9s)
  ok  73 [pixel7] › e2e\shared-layout.spec.ts:125:1 › drawer link click returns focus to the open button (2.2s)
  ok  74 [pixel7] › e2e\shared-layout.spec.ts:140:1 › /attempts/[attemptId] navigator keeps answer status without a visual check mark (1.2s)
  ok  75 [pixel7] › e2e\shared-layout.spec.ts:168:1 › /attempts/[attemptId] question navigator grid fits at 1000px (1.3s)
  ok  76 [pixel7] › e2e\shared-layout.spec.ts:258:1 › /attempts/[attemptId]/result shows the locked answer screen (1.2s)
  ok  77 [pixel7] › e2e\shared-layout.spec.ts:297:1 › /attempts/[attemptId] toggles the review flag on the current question (1.0s)
  ok  78 [pixel7] › e2e\shared-layout.spec.ts:325:1 › /attempts/[attemptId] desktop sidebar shows the running timer and progress (1.4s)
  ok  79 [pixel7] › e2e\shared-layout.spec.ts:365:1 › /attempts/[attemptId] question sheet works at Pixel 7 width (1.3s)
  ok  80 [pixel7] › e2e\shared-layout.spec.ts:398:1 › /admin/users desktop uses a fixed sidebar with an active link (1.8s)
  ok  81 [pixel7] › e2e\shared-layout.spec.ts:470:1 › /admin/users mobile drawer opens, closes and restores focus (2.6s)
  ok  82 [pixel7] › e2e\shared-layout.spec.ts:528:1 › /teacher/exams marks the query link active after client navigation (2.1s)
  ok  83 [pixel7] › e2e\shared-layout.spec.ts:542:1 › /admin/users uses one uppercase h1 and a named table section with badges (1.8s)
  ok  84 [pixel7] › e2e\shared-layout.spec.ts:579:1 › /teacher/questions uses one uppercase h1 and a named table section with badges (1.5s)
  ok  85 [pixel7] › e2e\shared-layout.spec.ts:605:1 › /teacher/exams?mode=create exposes VR-06 and VR-07 input bounds (1.5s)
  ok  86 [pixel7] › e2e\shared-layout.spec.ts:617:1 › /teacher/exams?mode=create keeps the title required (1.5s)
  ok  87 [pixel7] › e2e\shared-layout.spec.ts:626:1 › /teacher/exams?mode=create rejects a duration outside 1-480 (1.8s)
  ok  88 [pixel7] › e2e\shared-layout.spec.ts:640:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (1.7s)
  ok  89 [pixel7] › e2e\shared-layout.spec.ts:654:1 › /teacher/exams?mode=create marks both time inputs invalid when one is missing (1.7s)
  ok  90 [pixel7] › e2e\shared-layout.spec.ts:676:1 › /teacher/exams?mode=create rejects closesAt not after opensAt (1.6s)
  ok  91 [pixel7] › e2e\shared-layout.spec.ts:689:1 › /teacher/exams?mode=create saves a new exam and lists it (2.1s)
  ok  92 [pixel7] › e2e\shared-layout.spec.ts:705:1 › a teacher-created exam appears for the student (3.4s)
  ok  93 [pixel7] › e2e\shared-layout.spec.ts:722:1 › /admin/users switches between mobile cards and desktop table at md (1.7s)
  ok  94 [pixel7] › e2e\shared-layout.spec.ts:737:1 › /teacher/exams?mode=create keeps question checkboxes centered and unshrunk (1.5s)
  ok  95 [pixel7] › e2e\student-attempt.spec.ts:10:1 › học viên bắt đầu, trả lời, nộp bài và thấy kết quả thật (3.0s)
  ok  96 [pixel7] › e2e\student-attempt.spec.ts:37:1 › tải lại trang giữ nguyên đáp án đã lưu (1.1s)
  ok  97 [pixel7] › e2e\student-attempt.spec.ts:56:1 › đáp án chọn ngoại tuyến được đẩy lên khi có mạng lại (1.7s)
  ok  98 [pixel7] › e2e\student-attempt.spec.ts:119:1 › hết giờ thì chuyển sang trang kết quả (7.3s)
  ok  99 [pixel7] › e2e\teacher-questions.spec.ts:103:1 › teacher thấy danh sách câu hỏi thật từ seed (1.4s)
  ok 100 [pixel7] › e2e\teacher-questions.spec.ts:114:1 › teacher mở câu hỏi, sửa và lưu thật vào máy chủ (2.1s)

  100 passed (4.4m)
(node:2520) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:9024) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
EXIT=0
```

## Giới hạn

- Kết quả local chạy trên PostgreSQL local `exam_test` và `exam_e2e`. CI run [50965424544](https://github.com/khanhtung2410/test-site/actions/runs/50965424544): `test`, `build`, `e2e`, `lighthouse` xanh; `static` fail ở `npm audit --omit=dev --audit-level=high` do advisory `mysql2` (từ `prisma >=6.20.0-dev.1`) có trước PR. `git diff origin/main..HEAD --name-only` không chứa file dependency; không đổi phiên bản Prisma trong PR này.
- Chưa tách riêng từng phần độ trễ của `/clock`, RSC và DB trên production trong lần quay video cũ (không có log network lúc quay).

Link entry AI_LOG: `AI_LOG.md` mục `2026-12-22 - Sua dong ho het gio trong PR video`.
