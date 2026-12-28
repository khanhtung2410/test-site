# Code review — BOM CSV làm mất ký tự đầu dòng tiêu đề (2026-12-28)

- **Skill:** systematic-debugging
- **Phạm vi:** `src/features/questions/lib/csv-import.ts`, `src/features/questions/lib/csv-import.unit.test.ts`
- **Base:** 2050d36 | **Head:** 7a7a177
- **Prompt nguyên văn:** xem `AI_LOG.md` mục `2026-12-28 - Fix BOM làm mất ký tự đầu dòng tiêu đề CSV`.

## Phương pháp

- Load skill `systematic-debugging` bằng id `systematic-debugging`; đọc toàn bộ `csv-import.ts`, `csv-import.unit.test.ts` và spec `docs/superpowers/specs/2026-12-25-import-cau-hoi-csv.md`.
- Tái hiện độc lập bằng Node: `TextDecoder('utf-8', { fatal: true })` mặc định `ignoreBOM: false` nên đã bỏ U+FEFF; code cũ cắt thêm `text.slice(1)` nên mất ký tự đầu của dòng tiêu đề dùng cho `detectDelimiter`.
- Với file có BOM, dấu chấm phẩy và tiêu đề trong ngoặc kép (`"noi_dung";"dap_an_1";...`), `detectDelimiter` nhận nhầm dấu phẩy vì trạng thái `inQuotes` bị lệch; `csv-parse` ném `Invalid Closing Quote`, cả file bị từ chối.
- Viết test đỏ trước (commit `960ca8e`), sau đó sửa tối thiểu (commit `7a7a177`) và chạy lại.

## Phát hiện và quyết định

| # | Mức độ · file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|---|---|---|
| F1 | Important · `src/features/questions/lib/csv-import.ts:113-121` | File UTF-8 BOM + dấu chấm phẩy + dòng tiêu đề có ngoặc kép: `\uFEFF"noi_dung";"dap_an_1";"dap_an_2";"dap_an_dung"\r\n"Thủ đô của Việt Nam là gì?";"Hà Nội";"Huế";"1"\r\n`. Trước khi sửa, `parseQuestionCsv` trả `ok: false` (test đỏ `EXIT=1`). Hậu quả: giáo viên nhập file CSV hợp lệ (Excel bản địa xuất dấu chấm phẩy, có BOM, có ngoặc kép) bị từ chối cả file dù spec cho phép BOM + chấm phẩy + ngoặc kép. | **Accepted (sửa trong nhánh `fix/csv-import-bom-header-delimiter`)** — chỉ cắt U+FEFF khi `text` còn ký tự đó sau khi `TextDecoder` giải mã. |

## Không đánh giá

- K1-K9: thay đổi chỉ nằm trong parser CSV, không chạm payload attempt, clock, state transitions, scoring hay authorization.
- Các nhánh khác của parser ngoài phần BOM/delimiter: giữ nguyên hành vi, đã có unit test hiện hữu.

## Đối chiếu checklist với bằng chứng

| Tuyên bố | Test hoặc output | Kết quả |
|---|---|---|
| Test mới đỏ trước khi sửa | `npx vitest run --project unit src/features/questions/lib/csv-import.unit.test.ts` trước commit fix: 1 failed, 53 passed | đạt (đỏ đúng lỗi) |
| Test mới xanh sau khi sửa | cùng lệnh sau commit fix: 54 passed | đạt (xanh) |
| Mutation proof (bỏ fix thì test đỏ) | khôi phục logic cũ tương ứng chính là lần chạy đỏ `960ca8e` (EXIT=1); có fix (7a7a177) là EXIT=0 | đạt |
| Bộ kiểm tra đầy đủ từ trạng thái sạch (`rm -rf .next`, `npm ci`, `npm run db:generate`) | toàn bộ output bên dưới, mỗi lệnh có `EXIT=` | đạt |

## Output kiểm chứng

```text
$ npm run lint

> test-site@0.1.0 lint
> eslint




EXIT=0 (56.7s)

$ npm run typecheck

> test-site@0.1.0 typecheck
> next typegen && tsc --noEmit

Generating route types...
✓ Types generated successfully



EXIT=0 (9.5s)

$ npm test

> test-site@0.1.0 test
> vitest run


 RUN  v5.1.2 D:/thuc tap/test-site


 Test Files  71 passed (71)
      Tests  645 passed (645)
   Start at  10:04:47
   Duration  49.95s (environment 33%, setup 33%, tests 21%, import 9%, transform 3%, worker 1%)




EXIT=0 (54.1s)

$ npm run format:check

> test-site@0.1.0 format:check
> prettier --check .

Checking formatting...
All matched files use Prettier code style!



EXIT=0 (4.7s)

$ npm run check:language

> test-site@0.1.0 check:language
> node scripts/check-language.mjs

All tracked text files use Vietnamese and English letters only.



EXIT=0 (4.0s)

$ npm run build

> test-site@0.1.0 build
> prisma generate && next build


✔ Generated Prisma Client (7.10.1) to .\src\generated\prisma in 189ms

▲ Next.js 16.5.1 (Turbopack)
- Environments: .env.production, .env
✓ Running next.config.ts took 76ms
- Cache Components enabled
- Partial Prefetching enabled

  Creating an optimized production build ...
✓ Compiled successfully in 8.6s
  Running TypeScript ...
  Finished TypeScript in 7.4s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/23) ...
  Generating static pages using 7 workers (5/23) 
  Generating static pages using 7 workers (11/23) 
  Generating static pages using 7 workers (17/23) 
✓ Generating static pages using 7 workers (23/23) in 1677ms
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
├ f /teacher/questions/import
└ f /teacher/questions/new


○  (Static)             prerendered as static content
◐  (Partial Prerender)  prerendered as static HTML with dynamic server-streamed content
f  (Dynamic)            server-rendered on demand


Loaded Prisma config from prisma.config.ts.

Prisma schema loaded from prisma\schema.prisma.


EXIT=0 (22.2s)

$ npm run test:e2e

> test-site@0.1.0 test:e2e
> playwright test


Running 108 tests using 4 workers

  ok   2 [chromium] › e2e\attempt-edge-cases.spec.ts:54:1 › đề bị ẩn giữa lượt: vào thẳng URL lượt đang làm nhận 404 (7.3s)
  ok   4 [chromium] › e2e\admin-classes.spec.ts:74:1 › giao vien truy cap /admin/classes nhan 404 chung (7.7s)
  ok   1 [chromium] › e2e\attempt-edge-cases.spec.ts:6:1 › hai tab nộp cùng lúc: một bản ghi điểm và cùng kết quả (10.6s)
  ok   5 [chromium] › e2e\attempt-edge-cases.spec.ts:69:1 › đề bị ẩn giữa lượt: đồng bộ /clock nhận 404, rời sang /exams và hiện thông báo (6.6s)
  ok   6 [chromium] › e2e\attempt-edge-cases.spec.ts:95:1 › đáp án ngoại tuyến sau hết giờ không được tính và UI báo rõ (8.2s)
  ok   7 [chromium] › e2e\attempt-edge-cases.spec.ts:150:1 › luot da nop tren de bi an: mo URL luot cam sang trang ket qua (5.4s)
  ok   3 [chromium] › e2e\admin-classes.spec.ts:13:1 › admin tao lop, them hoc vien, gan va go de roi xoa lop (19.6s)
  ok   9 [chromium] › e2e\class-exam-form.spec.ts:5:1 › form de cho phep gan lop va giu lua chon khi sua (12.6s)
  ok  10 [chromium] › e2e\class-management.spec.ts:13:1 › giao vien quan ly lop va thay chan xoa khi lop co de (15.3s)
  ok  13 [chromium] › e2e\k1-answer-leak.spec.ts:220:1 › hết giờ: không marker đáp án trong phản hồi hết hạn (12.2s)
  ok   8 [chromium] › e2e\class-assignment.spec.ts:5:1 › giao vien gan de cho lop, chi thanh vien thay va bi go khoi lop giua luot van lam tiep nop duoc (29.9s)
  ok  11 [chromium] › e2e\csv-import.spec.ts:214:3 › FR-24 import CSV › giáo viên nhập CSV, xử lý lỗi/trùng, học viên thấy câu hỏi và không lộ đáp án đúng (25.2s)
  ok  12 [chromium] › e2e\k1-answer-leak.spec.ts:78:1 › đề còn mở: không marker đáp án trong HTML, RSC và mọi phản hồi (17.2s)
  ok  16 [chromium] › e2e\routes.spec.ts:12:3 › /login returns 200 and shows Vietnamese content (1.0s)
  ok  15 [chromium] › e2e\routes.spec.ts:12:3 › /exams returns 200 and shows Vietnamese content (4.6s)
  ok  17 [chromium] › e2e\routes.spec.ts:12:3 › /teacher/questions returns 200 and shows Vietnamese content (4.3s)
  ok  18 [chromium] › e2e\routes.spec.ts:12:3 › /admin/users returns 200 and shows Vietnamese content (5.2s)
  ok  19 [chromium] › e2e\routes.spec.ts:22:1 › /attempts/unknown shows the generic 404 page (3.9s)
  ok  20 [chromium] › e2e\shared-layout.spec.ts:5:1 › body dùng Source Sans 3 và heading dùng Lexend (4.3s)
  ok  21 [chromium] › e2e\shared-layout.spec.ts:33:1 › /teacher/questions shows the shared teacher navigation (5.5s)
  ok  22 [chromium] › e2e\shared-layout.spec.ts:51:1 › /admin/users shows the shared admin navigation (4.6s)
  ok  23 [chromium] › e2e\shared-layout.spec.ts:68:1 › /teacher/exams shows matching desktop and mobile rows (4.0s)
  ok  24 [chromium] › e2e\shared-layout.spec.ts:79:1 › /admin/users shows the users table or empty state from real data (4.3s)
  ok  25 [chromium] › e2e\shared-layout.spec.ts:94:1 › /admin/users keeps the nav link active (4.0s)
  ok  14 [chromium] › e2e\keyboard-attempt.spec.ts:22:1 › hoc vien co the lam bai bang ban phim (18.1s)
  ok  26 [chromium] › e2e\shared-layout.spec.ts:102:1 › drawer closes and drops dialog semantics when the viewport reaches lg (5.1s)
  ok  28 [chromium] › e2e\shared-layout.spec.ts:140:1 › /attempts/[attemptId] navigator keeps answer status without a visual check mark (5.3s)
  ok  29 [chromium] › e2e\shared-layout.spec.ts:168:1 › /attempts/[attemptId] question navigator grid fits at 1000px (4.5s)
  ok  27 [chromium] › e2e\shared-layout.spec.ts:125:1 › drawer link click returns focus to the open button (6.5s)
  ok  30 [chromium] › e2e\shared-layout.spec.ts:258:1 › /attempts/[attemptId]/result shows the locked answer screen (5.5s)
  ok  31 [chromium] › e2e\shared-layout.spec.ts:297:1 › /attempts/[attemptId] toggles the review flag on the current question (4.6s)
  ok  32 [chromium] › e2e\shared-layout.spec.ts:325:1 › /attempts/[attemptId] desktop sidebar shows the running timer and progress (5.2s)
  ok  33 [chromium] › e2e\shared-layout.spec.ts:365:1 › /attempts/[attemptId] question sheet works at Pixel 7 width (5.6s)
  ok  34 [chromium] › e2e\shared-layout.spec.ts:398:1 › /admin/users desktop uses a fixed sidebar with an active link (6.2s)
  ok  36 [chromium] › e2e\shared-layout.spec.ts:528:1 › /teacher/exams marks the query link active after client navigation (4.9s)
  ok  35 [chromium] › e2e\shared-layout.spec.ts:470:1 › /admin/users mobile drawer opens, closes and restores focus (7.2s)
  ok  37 [chromium] › e2e\shared-layout.spec.ts:542:1 › /admin/users uses one uppercase h1 and a named table section with badges (5.3s)
  ok  38 [chromium] › e2e\shared-layout.spec.ts:579:1 › /teacher/questions uses one uppercase h1 and a named table section with badges (4.3s)
  ok  39 [chromium] › e2e\shared-layout.spec.ts:605:1 › /teacher/exams?mode=create exposes VR-06 and VR-07 input bounds (3.8s)
  ok  40 [chromium] › e2e\shared-layout.spec.ts:617:1 › /teacher/exams?mode=create keeps the title required (4.8s)
  ok  41 [chromium] › e2e\shared-layout.spec.ts:626:1 › /teacher/exams?mode=create rejects a duration outside 1-480 (5.4s)
  ok  42 [chromium] › e2e\shared-layout.spec.ts:640:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (5.6s)
  ok  43 [chromium] › e2e\shared-layout.spec.ts:654:1 › /teacher/exams?mode=create marks both time inputs invalid when one is missing (4.7s)
  ok  44 [chromium] › e2e\shared-layout.spec.ts:676:1 › /teacher/exams?mode=create rejects closesAt not after opensAt (4.8s)
  ok  45 [chromium] › e2e\shared-layout.spec.ts:689:1 › /teacher/exams?mode=create saves a new exam and lists it (7.4s)
  ok  47 [chromium] › e2e\shared-layout.spec.ts:722:1 › /admin/users switches between mobile cards and desktop table at md (6.5s)
  ok  48 [chromium] › e2e\shared-layout.spec.ts:737:1 › /teacher/exams?mode=create keeps question checkboxes centered and unshrunk (5.2s)
  ok  46 [chromium] › e2e\shared-layout.spec.ts:705:1 › a teacher-created exam appears for the student (12.3s)
  ok  50 [chromium] › e2e\student-attempt.spec.ts:37:1 › tải lại trang giữ nguyên đáp án đã lưu (6.5s)
  ok  49 [chromium] › e2e\student-attempt.spec.ts:10:1 › học viên bắt đầu, trả lời, nộp bài và thấy kết quả thật (10.1s)
  ok  53 [chromium] › e2e\teacher-questions.spec.ts:103:1 › teacher thấy danh sách câu hỏi thật từ seed (3.5s)
  ok  54 [chromium] › e2e\teacher-questions.spec.ts:114:1 › teacher mở câu hỏi, sửa và lưu thật vào máy chủ (2.8s)
  ok  52 [chromium] › e2e\student-attempt.spec.ts:119:1 › hết giờ thì chuyển sang trang kết quả (7.4s)
  ok  56 [pixel7] › e2e\admin-classes.spec.ts:74:1 › giao vien truy cap /admin/classes nhan 404 chung (3.2s)
  ok  57 [pixel7] › e2e\attempt-edge-cases.spec.ts:6:1 › hai tab nộp cùng lúc: một bản ghi điểm và cùng kết quả (5.7s)
  ok  58 [pixel7] › e2e\attempt-edge-cases.spec.ts:54:1 › đề bị ẩn giữa lượt: vào thẳng URL lượt đang làm nhận 404 (2.7s)
  ok  59 [pixel7] › e2e\attempt-edge-cases.spec.ts:69:1 › đề bị ẩn giữa lượt: đồng bộ /clock nhận 404, rời sang /exams và hiện thông báo (3.7s)
  ok  55 [pixel7] › e2e\admin-classes.spec.ts:13:1 › admin tao lop, them hoc vien, gan va go de roi xoa lop (11.7s)
  ok  51 [chromium] › e2e\student-attempt.spec.ts:56:1 › đáp án chọn ngoại tuyến được đẩy lên khi có mạng lại (23.8s)
  ok  60 [pixel7] › e2e\attempt-edge-cases.spec.ts:95:1 › đáp án ngoại tuyến sau hết giờ không được tính và UI báo rõ (4.7s)
  ok  61 [pixel7] › e2e\attempt-edge-cases.spec.ts:150:1 › luot da nop tren de bi an: mo URL luot cam sang trang ket qua (2.5s)
  ok  63 [pixel7] › e2e\class-management.spec.ts:13:1 › giao vien quan ly lop va thay chan xoa khi lop co de (12.6s)
  ok  65 [pixel7] › e2e\class-exam-form.spec.ts:5:1 › form de cho phep gan lop va giu lua chon khi sua (10.3s)
  ok  64 [pixel7] › e2e\csv-import.spec.ts:214:3 › FR-24 import CSV › giáo viên nhập CSV, xử lý lỗi/trùng, học viên thấy câu hỏi và không lộ đáp án đúng (17.3s)
  ok  62 [pixel7] › e2e\class-assignment.spec.ts:5:1 › giao vien gan de cho lop, chi thanh vien thay va bi go khoi lop giua luot van lam tiep nop duoc (20.2s)
  ok  67 [pixel7] › e2e\k1-answer-leak.spec.ts:220:1 › hết giờ: không marker đáp án trong phản hồi hết hạn (8.5s)
  ok  69 [pixel7] › e2e\routes.spec.ts:12:3 › /exams returns 200 and shows Vietnamese content (3.7s)
  ok  70 [pixel7] › e2e\routes.spec.ts:12:3 › /login returns 200 and shows Vietnamese content (1.4s)
  ok  66 [pixel7] › e2e\k1-answer-leak.spec.ts:78:1 › đề còn mở: không marker đáp án trong HTML, RSC và mọi phản hồi (11.8s)
  ok  71 [pixel7] › e2e\routes.spec.ts:12:3 › /teacher/questions returns 200 and shows Vietnamese content (3.2s)
  ok  72 [pixel7] › e2e\routes.spec.ts:12:3 › /admin/users returns 200 and shows Vietnamese content (3.4s)
  ok  73 [pixel7] › e2e\routes.spec.ts:22:1 › /attempts/unknown shows the generic 404 page (2.5s)
  ok  74 [pixel7] › e2e\shared-layout.spec.ts:5:1 › body dùng Source Sans 3 và heading dùng Lexend (2.1s)
  ok  68 [pixel7] › e2e\keyboard-attempt.spec.ts:22:1 › hoc vien co the lam bai bang ban phim (10.4s)
  ok  75 [pixel7] › e2e\shared-layout.spec.ts:33:1 › /teacher/questions shows the shared teacher navigation (3.3s)
  ok  76 [pixel7] › e2e\shared-layout.spec.ts:51:1 › /admin/users shows the shared admin navigation (3.7s)
  ok  77 [pixel7] › e2e\shared-layout.spec.ts:68:1 › /teacher/exams shows matching desktop and mobile rows (3.8s)
  ok  78 [pixel7] › e2e\shared-layout.spec.ts:79:1 › /admin/users shows the users table or empty state from real data (3.8s)
  ok  79 [pixel7] › e2e\shared-layout.spec.ts:94:1 › /admin/users keeps the nav link active (4.2s)
  ok  80 [pixel7] › e2e\shared-layout.spec.ts:102:1 › drawer closes and drops dialog semantics when the viewport reaches lg (5.1s)
  ok  81 [pixel7] › e2e\shared-layout.spec.ts:125:1 › drawer link click returns focus to the open button (4.1s)
  ok  82 [pixel7] › e2e\shared-layout.spec.ts:140:1 › /attempts/[attemptId] navigator keeps answer status without a visual check mark (3.6s)
  ok  83 [pixel7] › e2e\shared-layout.spec.ts:168:1 › /attempts/[attemptId] question navigator grid fits at 1000px (3.4s)
  ok  84 [pixel7] › e2e\shared-layout.spec.ts:258:1 › /attempts/[attemptId]/result shows the locked answer screen (2.9s)
  ok  85 [pixel7] › e2e\shared-layout.spec.ts:297:1 › /attempts/[attemptId] toggles the review flag on the current question (4.7s)
  ok  86 [pixel7] › e2e\shared-layout.spec.ts:325:1 › /attempts/[attemptId] desktop sidebar shows the running timer and progress (4.1s)
  ok  87 [pixel7] › e2e\shared-layout.spec.ts:365:1 › /attempts/[attemptId] question sheet works at Pixel 7 width (4.1s)
  ok  88 [pixel7] › e2e\shared-layout.spec.ts:398:1 › /admin/users desktop uses a fixed sidebar with an active link (5.0s)
  ok  90 [pixel7] › e2e\shared-layout.spec.ts:528:1 › /teacher/exams marks the query link active after client navigation (4.8s)
  ok  92 [pixel7] › e2e\shared-layout.spec.ts:579:1 › /teacher/questions uses one uppercase h1 and a named table section with badges (3.2s)
  ok  91 [pixel7] › e2e\shared-layout.spec.ts:542:1 › /admin/users uses one uppercase h1 and a named table section with badges (5.4s)
  ok  89 [pixel7] › e2e\shared-layout.spec.ts:470:1 › /admin/users mobile drawer opens, closes and restores focus (6.7s)
  ok  93 [pixel7] › e2e\shared-layout.spec.ts:605:1 › /teacher/exams?mode=create exposes VR-06 and VR-07 input bounds (3.9s)
  ok  95 [pixel7] › e2e\shared-layout.spec.ts:626:1 › /teacher/exams?mode=create rejects a duration outside 1-480 (3.3s)
  ok  96 [pixel7] › e2e\shared-layout.spec.ts:640:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (3.1s)
  ok  94 [pixel7] › e2e\shared-layout.spec.ts:617:1 › /teacher/exams?mode=create keeps the title required (4.3s)
  ok  97 [pixel7] › e2e\shared-layout.spec.ts:654:1 › /teacher/exams?mode=create marks both time inputs invalid when one is missing (3.5s)
  ok  98 [pixel7] › e2e\shared-layout.spec.ts:676:1 › /teacher/exams?mode=create rejects closesAt not after opensAt (3.4s)
  ok  99 [pixel7] › e2e\shared-layout.spec.ts:689:1 › /teacher/exams?mode=create saves a new exam and lists it (5.4s)
  ok 102 [pixel7] › e2e\shared-layout.spec.ts:737:1 › /teacher/exams?mode=create keeps question checkboxes centered and unshrunk (2.7s)
  ok 101 [pixel7] › e2e\shared-layout.spec.ts:722:1 › /admin/users switches between mobile cards and desktop table at md (4.0s)
  ok 100 [pixel7] › e2e\shared-layout.spec.ts:705:1 › a teacher-created exam appears for the student (7.4s)
  ok 104 [pixel7] › e2e\student-attempt.spec.ts:37:1 › tải lại trang giữ nguyên đáp án đã lưu (4.3s)
  ok 103 [pixel7] › e2e\student-attempt.spec.ts:10:1 › học viên bắt đầu, trả lời, nộp bài và thấy kết quả thật (6.5s)
  ok 107 [pixel7] › e2e\teacher-questions.spec.ts:103:1 › teacher thấy danh sách câu hỏi thật từ seed (1.8s)
  ok 108 [pixel7] › e2e\teacher-questions.spec.ts:114:1 › teacher mở câu hỏi, sửa và lưu thật vào máy chủ (2.1s)
  ok 106 [pixel7] › e2e\student-attempt.spec.ts:119:1 › hết giờ thì chuyển sang trang kết quả (7.3s)
  ok 105 [pixel7] › e2e\student-attempt.spec.ts:56:1 › đáp án chọn ngoại tuyến được đẩy lên khi có mạng lại (19.9s)

  108 passed (3.4m)

(node:5616) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:12052) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:16576) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:5808) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:6256) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:9164) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:6752) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:13208) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)


EXIT=0 (206.0s)
```

## Giới hạn

- Không kiểm chứng thủ công trên trình duyệt ngoài bộ E2E Playwright (108 test đã chạy).
- Chưa chạy lại bộ kiểm tra sau khi thêm tài liệu review/AI_LOG; chỉ chạy lại format:check và check:language cho phần tài liệu.

Link entry AI_LOG: `AI_LOG.md` mục `2026-12-28 - Fix BOM làm mất ký tự đầu dòng tiêu đề CSV`.
