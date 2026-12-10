# Code review — A2+A3 (clientSeq, stale, clientId) (2026-12-10)

- **Skill:** `requesting-code-review` (subagent `general`, read-only, không tự chạy test)
- **Phạm vi:** nhánh `fix/a2-a3-client-seq`, Task 2+3 của `docs/superpowers/plans/2026-12-09-checklist-dot-3-remediation.md`: hợp đồng lưu đáp án `clientSeq`/`clientId`, quy tắc `stale`, hàng đợi IndexedDB, migration `AttemptAnswer.clientId`.
- **Base:** `6fdbc59` (origin/main) | **Head:** `03e949e`
- **Prompt nguyên văn:** xem `AI_LOG.md` mục `2026-12-10 - A2+A3: clientId theo hồ sơ trình duyệt và sửa migration`.

## Phương pháp

Review độc lập bằng subagent `general` của skill `requesting-code-review`, chỉ đọc (`git diff`,
`git show`, đọc file), không sửa cây làm việc và không chạy test. Reviewer đọc lại source thật của
`attempt-service.ts`, `offline-answers.ts`, `AttemptView.tsx`, route/action, migration, test và tài liệu.
Controller đọc lại từng file ở mục bị nêu trước khi quyết định, rồi tự chạy lại test và bộ kiểm tra.

## Phát hiện và quyết định

| # | Mức độ · file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|---|---|---|
| I1 | Important · `public/offline-attempt.js:58-67` | Trang offline tĩnh ghi hàng đợi không kèm `clientId`, nên bản ghi lưu với `clientId=''`; lần lưu sau từ app React (clientId thật) không cùng client nên chỉ còn quy tắc "lượt đến sau thắng". Đây là bề mặt A2b đã tách trước (R16). | **Accepted**: ghi rõ trạng thái này trong `docs/ARCHITECTURE.md` mục hàng đợi offline; A2b vẫn là task riêng trong ledger. Không đưa sửa đổi trang tĩnh vào PR này. |
| I2 | Important · `_prisma_migrations` (không có file trong repo) | Database local từng chạy migration thử `20261209150000_add_client_id_to_attempt_answer` còn dòng lịch sử không có file tương ứng; `migrate status` khó hiểu và dễ bị "sửa" bằng `migrate reset`. | **Accepted**: thêm `docs/DEPLOY.md` §6.4 với đúng câu SQL xóa một dòng lịch sử và cách kiểm tra cột/index sau đó; ghi lại việc đã dọn `exam_dev`/`exam_test` trong AI_LOG. |
| M3 | Minor · `offline-answers.ts:293-323` | `removeQueuedAnswerIfSeq` so khớp `clientSeq` mà không so `clientId`. | **Rejected**: để đổi `clientId` trong khi hàng đợi còn sống thì IndexedDB phải mở được để đọc/ghi hàng đợi nhưng `getOrCreateClientId` lại rơi vào fallback — hai điều kiện loại trừ nhau vì cùng một `openDatabase`. Nếu IndexedDB không mở được thì hàm này cũng ném lỗi, không xóa nhầm. Thêm tham số sẽ mở rộng API và test mà không sửa được lỗi có thể tới. Ghi vào ledger như hardening tương lai. |
| M4 | Minor · `attempt-service.integration.test.ts:670`, `offline-answers.test.ts:124` | Thiếu biên `clientSeq` bằng nhau, thiếu bản ghi legacy `clientId=''`, và test "hai instance" là tuần tự chứ không đồng thời. | **Accepted**: thêm test "cùng clientId và cùng clientSeq" (strict `>`), "bản ghi cũ clientId rỗng không chặn clientId mới", và test `Promise.all` hai lời gọi `getOrCreateClientId`. |
| M5 | Minor · `AttemptView.tsx:426-430` | Đọc hàng đợi lỗi có thể hiện "Chưa lưu" dù server đã lưu. | **Rejected**: nhánh này chỉ giữ lựa chọn khi tìm thấy đúng bản ghi của câu đang xét; không mất dữ liệu, hàng đợi sẽ đẩy lại. Không có bằng chứng lỗi thực tế. |
| M6 | Minor · `public/offline-attempt.js:11-15` | Bộ đếm `clientSeq` của trang tĩnh khởi động lại theo trang. | **Rejected**: cùng bề mặt A2b đã tách (R16); PR này chỉ bump version để trang không lỗi `VersionError`. |
| M7 | Minor · `.superpowers/sdd/.../task-2-3-report.md` | Báo cáo task cũ chưa nhắc `clientId`, migration và commit mới. | **Accepted**: cập nhật ledger tiến độ (`.superpowers/sdd/2026-12-09-checklist-dot-3-remediation/progress.md`); file báo cáo cũ không được track trong repo. |

## Không đánh giá

Reviewer nêu rõ các mục sau và controller đồng ý để ngoài phạm vi:

- Service worker cache bản script v4 khi DB đã v5: thuộc A2b, đã tách.
- Safari private mode/quota xóa IndexedDB: fallback trong bộ nhớ là mức bảo đảm của R11.
- Bắt buộc `clientId` trong Zod: cố ý để `.default('')` cho trang tĩnh tới khi A2b.
- Lưu `clientId`/`lastClientSeq` vào snapshot `attempt-cache`: plan chỉ yêu cầu object store `attempt-state`.
- Các bề mặt lộ đáp án khác (K1): PR này không chạm tới.
- Backfill bản ghi legacy `clientId=''`: D-03-02 nói clientId mới thắng; đã có test.
- `runSerializable`/P2034: không đổi so với base.

## Đối chiếu checklist với bằng chứng

| Tuyên bố | Test hoặc output | Kết quả |
|---|---|---|
| Cùng client, seq nhỏ hơn bị bỏ qua; seq bằng nhau vẫn lưu | `attempt-service.integration.test.ts` "bỏ qua clientSeq cũ..." và "cùng clientId và cùng clientSeq" | đạt (18/18 integration) |
| Khác clientId hoặc legacy `''`: lượt đến sau thắng | hai test "khác clientId..." và "bản ghi cũ clientId rỗng..." | đạt |
| clientId giữ nguyên sau reload, hai tab, và khi IndexedDB lỗi | `offline-answers.test.ts` 3 test `getOrCreateClientId` | đạt (11/11 unit file) |
| K2/K4: lưu sau `expiresAt` trả `terminal`, không ghi dòng nào | test "hết hạn..." `answerCount === 0`; E2E offline sau hết giờ | đạt |
| K1: không lộ đáp án đúng trong phản hồi lưu | `stale` chỉ trả `currentOptionIds` của chính học viên; E2E `k1-answer-leak` 4/4 | đạt |
| Migration đúng kiểu và không còn unique index sai | `information_schema` + `pg_indexes` trên `exam_dev`, `exam_test`, `exam_e2e` | đạt |

## Output kiểm chứng

`	ext

=== npm run lint ===

> test-site@0.1.0 lint
> eslint

EXIT=0

=== npm run typecheck ===

> test-site@0.1.0 typecheck
> next typegen && tsc --noEmit

Generating route types...
✓ Types generated successfully
EXIT=0

=== npm test ===

> test-site@0.1.0 test
> vitest run


 RUN  v5.1.2 D:/thuc tap/test-site


 Test Files  61 passed (61)
      Tests  376 passed (376)
   Start at  15:12:13
   Duration  41.79s (setup 42%, environment 26%, tests 21%, import 6%, transform 4%, worker 1%)

EXIT=0

=== npm run format:check ===

> test-site@0.1.0 format:check
> prettier --check .

Checking formatting...
All matched files use Prettier code style!
EXIT=0

=== npm run check:language ===

> test-site@0.1.0 check:language
> node scripts/check-language.mjs

All tracked text files use Vietnamese and English letters only.
EXIT=0

=== npm run build ===

> test-site@0.1.0 build
> prisma generate && next build


✔ Generated Prisma Client (7.10.1) to .\src\generated\prisma in 369ms

▲ Next.js 16.4.6 (Turbopack)
- Environments: .env.production, .env
✓ Running next.config.ts took 262ms
- Cache Components enabled
- Partial Prefetching enabled

  Creating an optimized production build ...
✓ Compiled successfully in 3.4s
  Running TypeScript ...
  Finished TypeScript in 6.9s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/17) ...
  Generating static pages using 7 workers (4/17) 
  Generating static pages using 7 workers (8/17) 
  Generating static pages using 7 workers (12/17) 
✓ Generating static pages using 7 workers (17/17) in 1847ms
  Finalizing page optimization ...

Route (app)
┌ ○ /
├ ○ /_not-found
├ D /admin/users
├   /admin/users/[userId]
│ └ ◐ /admin/users/[userId]
├ D /api/attempts/[attemptId]/answers
├ D /api/attempts/[attemptId]/clock
├ D /api/health
├   /attempts/[attemptId]
│ └ ◐ /attempts/[attemptId]
├   /attempts/[attemptId]/result
│ └ ◐ /attempts/[attemptId]/result
├ D /exams
├ ○ /login
├ D /results
├ D /teacher/exams
├   /teacher/exams/[examId]
│ └ ◐ /teacher/exams/[examId]
├   /teacher/exams/[examId]/results
│ └ ◐ /teacher/exams/[examId]/results
├ D /teacher/questions
├   /teacher/questions/[questionId]
│ └ ◐ /teacher/questions/[questionId]
└ D /teacher/questions/new


○  (Static)             prerendered as static content
◐  (Partial Prerender)  prerendered as static HTML with dynamic server-streamed content
D  (Dynamic)            server-rendered on demand

Loaded Prisma config from prisma.config.ts.

Prisma schema loaded from prisma\schema.prisma.
EXIT=0

=== npm run db:seed (exam_e2e) ===

> test-site@0.1.0 db:seed
> prisma db seed

Running seed command `tsx prisma/seed.ts` ...
{"users":14,"tags":3,"questions":15,"exams":72,"attempts":10,"attemptQuestions":22,"attemptOptions":56,"attemptAnswers":17,"loginAttempts":1416}

The seed command has been executed.
Loaded Prisma config from prisma.config.ts.

EXIT=0

=== npm run test:e2e (exam_e2e) ===

> test-site@0.1.0 test:e2e
> playwright test


Running 90 tests using 4 workers

  ✓   4 [chromium] › e2e\attempt-edge-cases.spec.ts:54:1 › đáp án ngoại tuyến sau hết giờ không được tính và UI báo rõ (29.6s)
  ✓   3 [chromium] › e2e\attempt-edge-cases.spec.ts:6:1 › hai tab nộp cùng lúc: một bản ghi điểm và cùng kết quả (29.9s)
  ✓   2 [chromium] › e2e\k1-answer-leak.spec.ts:220:1 › hết giờ: không marker đáp án trong phản hồi hết hạn (38.6s)
  ✓   6 [chromium] › e2e\routes.spec.ts:12:3 › /exams returns 200 and shows Vietnamese content (10.0s)
  ✓   1 [chromium] › e2e\k1-answer-leak.spec.ts:78:1 › đề còn mở: không marker đáp án trong HTML, RSC và mọi phản hồi (40.6s)
  ✓   7 [chromium] › e2e\routes.spec.ts:12:3 › /login returns 200 and shows Vietnamese content (2.7s)
  ✓  10 [chromium] › e2e\routes.spec.ts:22:1 › /attempts/unknown shows the generic 404 page (5.6s)
  ✓   8 [chromium] › e2e\routes.spec.ts:12:3 › /teacher/questions returns 200 and shows Vietnamese content (8.1s)
  ✓   9 [chromium] › e2e\routes.spec.ts:12:3 › /admin/users returns 200 and shows Vietnamese content (7.6s)
  ✓  11 [chromium] › e2e\shared-layout.spec.ts:5:1 › body dùng Source Sans 3 và heading dùng Lexend (5.9s)
  ✓  12 [chromium] › e2e\shared-layout.spec.ts:33:1 › /teacher/questions shows the shared teacher navigation (6.8s)
  ✓  13 [chromium] › e2e\shared-layout.spec.ts:51:1 › /admin/users shows the shared admin navigation (7.3s)
  ✓  14 [chromium] › e2e\shared-layout.spec.ts:68:1 › /teacher/exams shows matching desktop and mobile rows (8.1s)
  ✓  15 [chromium] › e2e\shared-layout.spec.ts:79:1 › /admin/users shows the users table or empty state from real data (7.1s)
  ✓  16 [chromium] › e2e\shared-layout.spec.ts:94:1 › /admin/users keeps the nav link active (6.5s)
  ✓   5 [chromium] › e2e\keyboard-attempt.spec.ts:22:1 › hoc vien co the lam bai bang ban phim (35.2s)
  ✓  17 [chromium] › e2e\shared-layout.spec.ts:102:1 › drawer closes and drops dialog semantics when the viewport reaches lg (7.0s)
  ✓  19 [chromium] › e2e\shared-layout.spec.ts:140:1 › /attempts/[attemptId] navigator keeps answer status without a visual check mark (6.4s)
  ✓  18 [chromium] › e2e\shared-layout.spec.ts:125:1 › drawer link click returns focus to the open button (8.0s)
  ✓  20 [chromium] › e2e\shared-layout.spec.ts:168:1 › /attempts/[attemptId] question navigator grid fits at 1000px (6.8s)
  ✓  22 [chromium] › e2e\shared-layout.spec.ts:297:1 › /attempts/[attemptId] toggles the review flag on the current question (4.5s)
  ✓  21 [chromium] › e2e\shared-layout.spec.ts:258:1 › /attempts/[attemptId]/result shows the locked answer screen (6.0s)
  ✓  23 [chromium] › e2e\shared-layout.spec.ts:325:1 › /attempts/[attemptId] desktop sidebar shows the running timer and progress (7.0s)
  ✓  24 [chromium] › e2e\shared-layout.spec.ts:365:1 › /attempts/[attemptId] question sheet works at Pixel 7 width (6.8s)
  ✓  25 [chromium] › e2e\shared-layout.spec.ts:398:1 › /admin/users desktop uses a fixed sidebar with an active link (7.4s)
  ✓  26 [chromium] › e2e\shared-layout.spec.ts:470:1 › /admin/users mobile drawer opens, closes and restores focus (8.7s)
  ✓  28 [chromium] › e2e\shared-layout.spec.ts:542:1 › /admin/users uses one uppercase h1 and a named table section with badges (6.6s)
  ✓  27 [chromium] › e2e\shared-layout.spec.ts:528:1 › /teacher/exams marks the query link active after client navigation (8.1s)
  ✓  29 [chromium] › e2e\shared-layout.spec.ts:579:1 › /teacher/questions uses one uppercase h1 and a named table section with badges (6.2s)
  ✓  30 [chromium] › e2e\shared-layout.spec.ts:605:1 › /teacher/exams?mode=create exposes VR-06 and VR-07 input bounds (6.6s)
  ✓  31 [chromium] › e2e\shared-layout.spec.ts:617:1 › /teacher/exams?mode=create keeps the title required (4.8s)
  ✓  32 [chromium] › e2e\shared-layout.spec.ts:626:1 › /teacher/exams?mode=create rejects a duration outside 1-480 (4.7s)
  ✓  33 [chromium] › e2e\shared-layout.spec.ts:640:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (5.1s)
  ✓  35 [chromium] › e2e\shared-layout.spec.ts:676:1 › /teacher/exams?mode=create rejects closesAt not after opensAt (5.8s)
  ✓  34 [chromium] › e2e\shared-layout.spec.ts:654:1 › /teacher/exams?mode=create marks both time inputs invalid when one is missing (6.1s)
  ✓  36 [chromium] › e2e\shared-layout.spec.ts:689:1 › /teacher/exams?mode=create saves a new exam and lists it (8.8s)
  ✓  38 [chromium] › e2e\shared-layout.spec.ts:722:1 › /admin/users switches between mobile cards and desktop table at md (4.9s)
  ✓  39 [chromium] › e2e\shared-layout.spec.ts:737:1 › /teacher/exams?mode=create keeps question checkboxes centered and unshrunk (5.1s)
  ✓  37 [chromium] › e2e\shared-layout.spec.ts:705:1 › a teacher-created exam appears for the student (12.8s)
  ✓  41 [chromium] › e2e\student-attempt.spec.ts:37:1 › tải lại trang giữ nguyên đáp án đã lưu (13.8s)
  ✓  43 [chromium] › e2e\student-attempt.spec.ts:119:1 › hết giờ thì chuyển sang trang kết quả (9.8s)
  ✓  42 [chromium] › e2e\student-attempt.spec.ts:56:1 › đáp án chọn ngoại tuyến được đẩy lên khi có mạng lại (14.5s)
  ✓  40 [chromium] › e2e\student-attempt.spec.ts:10:1 › học viên bắt đầu, trả lời, nộp bài và thấy kết quả thật (17.3s)
  ✓  44 [chromium] › e2e\teacher-questions.spec.ts:103:1 › teacher thấy danh sách câu hỏi thật từ seed (3.3s)
  ✓  45 [chromium] › e2e\teacher-questions.spec.ts:114:1 › teacher mở câu hỏi, sửa và lưu thật vào máy chủ (4.4s)
  ✓  47 [pixel7] › e2e\attempt-edge-cases.spec.ts:54:1 › đáp án ngoại tuyến sau hết giờ không được tính và UI báo rõ (3.9s)
  ✓  46 [pixel7] › e2e\attempt-edge-cases.spec.ts:6:1 › hai tab nộp cùng lúc: một bản ghi điểm và cùng kết quả (4.8s)
  ✓  51 [pixel7] › e2e\routes.spec.ts:12:3 › /exams returns 200 and shows Vietnamese content (4.0s)
  ✓  52 [pixel7] › e2e\routes.spec.ts:12:3 › /login returns 200 and shows Vietnamese content (1.1s)
  ✓  53 [pixel7] › e2e\routes.spec.ts:12:3 › /teacher/questions returns 200 and shows Vietnamese content (3.2s)
  ✓  49 [pixel7] › e2e\k1-answer-leak.spec.ts:220:1 › hết giờ: không marker đáp án trong phản hồi hết hạn (10.4s)
  ✓  48 [pixel7] › e2e\k1-answer-leak.spec.ts:78:1 › đề còn mở: không marker đáp án trong HTML, RSC và mọi phản hồi (14.5s)
  ✓  50 [pixel7] › e2e\keyboard-attempt.spec.ts:22:1 › hoc vien co the lam bai bang ban phim (13.2s)
  ✓  55 [pixel7] › e2e\routes.spec.ts:22:1 › /attempts/unknown shows the generic 404 page (3.3s)
  ✓  54 [pixel7] › e2e\routes.spec.ts:12:3 › /admin/users returns 200 and shows Vietnamese content (4.3s)
  ✓  57 [pixel7] › e2e\shared-layout.spec.ts:33:1 › /teacher/questions shows the shared teacher navigation (3.3s)
  ✓  58 [pixel7] › e2e\shared-layout.spec.ts:51:1 › /admin/users shows the shared admin navigation (3.4s)
  ✓  56 [pixel7] › e2e\shared-layout.spec.ts:5:1 › body dùng Source Sans 3 và heading dùng Lexend (4.4s)
  ✓  59 [pixel7] › e2e\shared-layout.spec.ts:68:1 › /teacher/exams shows matching desktop and mobile rows (4.2s)
  ✓  61 [pixel7] › e2e\shared-layout.spec.ts:94:1 › /admin/users keeps the nav link active (3.6s)
  ✓  60 [pixel7] › e2e\shared-layout.spec.ts:79:1 › /admin/users shows the users table or empty state from real data (4.0s)
  ✓  62 [pixel7] › e2e\shared-layout.spec.ts:102:1 › drawer closes and drops dialog semantics when the viewport reaches lg (4.4s)
  ✓  63 [pixel7] › e2e\shared-layout.spec.ts:125:1 › drawer link click returns focus to the open button (4.9s)
  ✓  65 [pixel7] › e2e\shared-layout.spec.ts:168:1 › /attempts/[attemptId] question navigator grid fits at 1000px (3.9s)
  ✓  64 [pixel7] › e2e\shared-layout.spec.ts:140:1 › /attempts/[attemptId] navigator keeps answer status without a visual check mark (4.1s)
  ✓  66 [pixel7] › e2e\shared-layout.spec.ts:258:1 › /attempts/[attemptId]/result shows the locked answer screen (3.8s)
  ✓  67 [pixel7] › e2e\shared-layout.spec.ts:297:1 › /attempts/[attemptId] toggles the review flag on the current question (3.9s)
  ✓  69 [pixel7] › e2e\shared-layout.spec.ts:365:1 › /attempts/[attemptId] question sheet works at Pixel 7 width (3.8s)
  ✓  68 [pixel7] › e2e\shared-layout.spec.ts:325:1 › /attempts/[attemptId] desktop sidebar shows the running timer and progress (4.9s)
  ✓  70 [pixel7] › e2e\shared-layout.spec.ts:398:1 › /admin/users desktop uses a fixed sidebar with an active link (4.9s)
  ✓  71 [pixel7] › e2e\shared-layout.spec.ts:470:1 › /admin/users mobile drawer opens, closes and restores focus (4.9s)
  ✓  72 [pixel7] › e2e\shared-layout.spec.ts:528:1 › /teacher/exams marks the query link active after client navigation (5.3s)
  ✓  73 [pixel7] › e2e\shared-layout.spec.ts:542:1 › /admin/users uses one uppercase h1 and a named table section with badges (4.3s)
  ✓  74 [pixel7] › e2e\shared-layout.spec.ts:579:1 › /teacher/questions uses one uppercase h1 and a named table section with badges (3.7s)
  ✓  75 [pixel7] › e2e\shared-layout.spec.ts:605:1 › /teacher/exams?mode=create exposes VR-06 and VR-07 input bounds (2.8s)
  ✓  78 [pixel7] › e2e\shared-layout.spec.ts:640:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (2.9s)
  ✓  76 [pixel7] › e2e\shared-layout.spec.ts:617:1 › /teacher/exams?mode=create keeps the title required (3.8s)
  ✓  77 [pixel7] › e2e\shared-layout.spec.ts:626:1 › /teacher/exams?mode=create rejects a duration outside 1-480 (4.2s)
  ✓  79 [pixel7] › e2e\shared-layout.spec.ts:654:1 › /teacher/exams?mode=create marks both time inputs invalid when one is missing (6.1s)
  ✓  80 [pixel7] › e2e\shared-layout.spec.ts:676:1 › /teacher/exams?mode=create rejects closesAt not after opensAt (4.1s)
  ✓  83 [pixel7] › e2e\shared-layout.spec.ts:722:1 › /admin/users switches between mobile cards and desktop table at md (3.5s)
  ✓  81 [pixel7] › e2e\shared-layout.spec.ts:689:1 › /teacher/exams?mode=create saves a new exam and lists it (7.4s)
  ✓  84 [pixel7] › e2e\shared-layout.spec.ts:737:1 › /teacher/exams?mode=create keeps question checkboxes centered and unshrunk (4.1s)
  ✓  82 [pixel7] › e2e\shared-layout.spec.ts:705:1 › a teacher-created exam appears for the student (7.8s)
  ✓  86 [pixel7] › e2e\student-attempt.spec.ts:37:1 › tải lại trang giữ nguyên đáp án đã lưu (5.1s)
  ✓  87 [pixel7] › e2e\student-attempt.spec.ts:56:1 › đáp án chọn ngoại tuyến được đẩy lên khi có mạng lại (5.4s)
  ✓  85 [pixel7] › e2e\student-attempt.spec.ts:10:1 › học viên bắt đầu, trả lời, nộp bài và thấy kết quả thật (7.0s)
  ✓  89 [pixel7] › e2e\teacher-questions.spec.ts:103:1 › teacher thấy danh sách câu hỏi thật từ seed (1.8s)
  ✓  88 [pixel7] › e2e\student-attempt.spec.ts:119:1 › hết giờ thì chuyển sang trang kết quả (7.1s)
  ✓  90 [pixel7] › e2e\teacher-questions.spec.ts:114:1 › teacher mở câu hỏi, sửa và lưu thật vào máy chủ (3.3s)

  90 passed (3.0m)
[WebServer] (node:17744) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
[WebServer] (Use `node --trace-warnings ...` to show where the warning was created)
(node:18612) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:10948) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:5308) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:18696) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:16344) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:11548) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:15004) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:1528) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
EXIT=0

SUMMARY_EXIT=0
`

## Giới hạn

- Chưa có test hai tab thật sự đồng thời trên trình duyệt cho `getOrCreateClientId`; test dùng
  `Promise.all` trên `fake-indexeddb` và integration test dùng hai `clientId` khác nhau trên PostgreSQL thật.
- Trang offline tĩnh (`public/offline-attempt.js`) vẫn chưa gửi `clientId`; hành vi đầy đủ thuộc A2b.
- Chưa kiểm chứng trên Safari/iOS thật; chỉ Chromium và Pixel 7 giả lập của Playwright.

Link entry AI_LOG: `AI_LOG.md` mục `2026-12-10 - A2+A3: clientId theo hồ sơ trình duyệt và sửa migration`.
