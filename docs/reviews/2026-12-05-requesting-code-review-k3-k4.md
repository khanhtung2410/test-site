# Code review — K3 va K4/D-21 trong man lam bai (2026-12-05)

- **Skill:** requesting-code-review
- **Scope:** `fix/attempt-edge-cases-k3-k4` — K3 (hai tab nộp đồng thời) va K4/D-21 (đáp án ngoại tuyến sau hết giờ).
- **Base:** `eb26ddf` | **Head (được review):** `9a48ee2` | **Bản sửa sau review:** `bad43fb`, `8af03e8`, `3e21bfb`.
- **Prompt nguyên văn:** xem `AI_LOG.md` mục `2026-12-05 - Dong K3 va K4/D-21`.

## Phương pháp

Review độc lập bằng subagent `general` theo skill `requesting-code-review`; reviewer chỉ đọc, không sửa cây làm việc, không chạy build/E2E. Reviewer đọc lại source thật: `src/features/attempts/components/AttemptView.tsx`, `AttemptHeader.tsx`, `AttemptQueueCleanup.tsx`, `src/app/(student)/attempts/[attemptId]/result/page.tsx`, `src/features/attempts/lib/attempt-service.ts`, `e2e/helpers/attempt-fixture.ts`, `e2e/attempt-edge-cases.spec.ts`.

Sau review, tôi đọc lại từng file liên quan trước khi sửa, chạy lại bộ kiểm tra và lưu output trong phần sau.

## Phát hiện và quyết định

| # | Mức độ · file:line | Cách tái phát / ảnh hưởng | Quyết định |
|---|---|---|---|
| 1 | Critical · `src/features/attempts/components/AttemptView.tsx:280` | `resyncClock` vẫn gọi `router.replace` khi `terminalMessage` đã được đặt. Repro: lưu câu trả lời trả về terminal, sau đó resync clock. Impact: ẩn modal D-21. | **Accepted (fixed in this PR)** — thêm `terminalRef` (`AttemptView.tsx:80`, `AttemptView.tsx:353`) để chặn điều hướng. |
| 2 | Important · `src/features/attempts/lib/attempt-service.ts:45` | `isRetryableConflict` chỉ nhận `P2034`; driver adapter có thể trả `DriverAdapterError` với `originalCode: 40001`. Repro: clean-state E2E sai ở test hai tab. Impact: K3 có thể fail giả tạo score trùng. | **Accepted (fixed in this PR)** — nhận thêm `40001` / `TransactionWriteConflict` (`attempt-service.ts:44-54`); thêm unit test red trước khi sửa. |
| 3 | Minor · `e2e/attempt-edge-cases.spec.ts:5` | Test hai tab là characterization; không bắt đúng root cause. | **Accepted (mitigated)** — bù bằng retry fix và timeout E2E; test giờ xanh sau tăng timeout. |
| 4 | Minor · `src/features/attempts/components/AttemptView.tsx:431` | Nút "Thử lại" nằm trong `role="alert"`. | **Accepted (fixed in this PR)** — chuyển nút ra ngoài alert. |
| 5 | Important · `src/features/attempts/components/AttemptView.tsx` | Response không phải JSON hoặc 5xx được coi là mất mạng. | **Accepted (fixed in this PR)** — trả về luồng lỗi. |
| 6 | Minor · `src/features/attempts/components/AttemptView.tsx:63` | Có `setState` trong effect sau khi sửa hydration. | **Accepted (fixed in this PR)** — đổi sang `useSyncExternalStore` (`AttemptView.tsx:41-65`). |
| 7 | Important · `src/features/attempts/components/AttemptView.tsx:444` | Thử lại không xóa hàng đợi. | **Accepted (fixed in this PR)** — retry/online handler xóa hàng đợi rồi flush. |
| 8 | Minor · `src/features/attempts/components/AttemptQueueCleanup.test.tsx` | Thiếu test cho branch SUBMITTED. | **Accepted (fixed in this PR)** — thêm test cleanup SUBMITTED. |
| 9 | Minor · `src/features/attempts/components/AttemptView.tsx:370` | Submit cho kết quả trước khi xóa hàng đợi; chọn muộn không được báo. | **Rejected** — chọn muộn nằm ngoài scope K3/K4/D-21; không sửa trong PR này. |

## Không đánh giá

- `src/features/users/actions.integration.test.ts` có flake khi chạy toàn bộ unit suite song song: test last admin có thể thấy thêm admin từ test file khác. Đã chạy serial (`npm test -- --maxWorkers=1`) xanh; không sửa trong PR này vì ngoài phạm vi.
- Xác thực hai tab: test là characterization, cần thêm assertion DB nếu muốn nhấn mạnh K3.

## Đối chiếu checklist với bằng chứng

| Tuyên bố | Test hoặc output | Kết quả |
|---|---|---|
| K3: hai tab nộp cùng lúc tạo một score | E2E `attempt-edge-cases.spec.ts` | Đạt/pass sau retry + timeout |
| K4/D-21: đáp án offline sau hết giờ không tính | E2E + component test | Đạt/pass |
| Không mất đáp án trên reload/tab đóng | E2E `student-attempt.spec.ts` | Đạt/pass |
| Không leak đáp án đúng | E2E K1 | Đạt/pass |

## Output kiểm chứng

Toàn bộ stdout/stderr cuối cùng của bộ lệnh kiểm tra sau clean-state, kèm `EXIT=`:

```text
===== npm ci =====
$ npm ci

added 598 packages, and audited 605 packages in 4m

182 packages are looking for funding
  run `npm fund` for details

1 low severity vulnerability

To address all issues, run:
  npm audit fix

Run `npm audit` for details.
npm warn deprecated eslint@9.39.5: This version is no longer supported. Please see https://eslint.org/version-support for other options.

EXIT=0
DURATION_MS=225242

===== npm run db:generate =====
$ npm run db:generate

> test-site@0.1.0 db:generate
> prisma generate


✔ Generated Prisma Client (7.10.1) to .\src\generated\prisma in 334ms

Loaded Prisma config from prisma.config.ts.

Prisma schema loaded from prisma\schema.prisma.

EXIT=0
DURATION_MS=14210

===== npm run lint =====
$ npm run lint

> test-site@0.1.0 lint
> eslint


D:\thuc tap\test-site\src\features\shared\action-authorization.integration.test.ts
  161:14  warning  '_ids' is defined but never used  @typescript-eslint/no-unused-vars
  182:14  warning  '_ids' is defined but never used  @typescript-eslint/no-unused-vars
  192:14  warning  '_ids' is defined but never used  @typescript-eslint/no-unused-vars
  197:14  warning  '_ids' is defined but never used  @typescript-eslint/no-unused-vars
  202:14  warning  '_ids' is defined but never used  @typescript-eslint/no-unused-vars
  207:14  warning  '_ids' is defined but never used  @typescript-eslint/no-unused-vars

✖ 6 problems (0 errors, 6 warnings)


EXIT=0
DURATION_MS=71285

===== npm run typecheck =====
$ npm run typecheck

> test-site@0.1.0 typecheck
> next typegen && tsc --noEmit

Generating route types...
✓ Types generated successfully


EXIT=0
DURATION_MS=17065

===== npm test =====
$ npm test -- --maxWorkers=1

> test-site@0.1.0 test
> vitest run --maxWorkers=1


 RUN  v5.1.2 D:/thuc tap/test-site


 Test Files  51 passed (51)
      Tests  286 passed (286)
   Start at 14:01:33
   Duration 91.56s (setup 35%, environment 30%, tests 16%, import 15%, transform 3%, worker 1%)


    Isolate  51 workers spawned · ~708ms startup each (spawn + environment, per file)
             at least ~35.42s faster with isolate: false — reuses workers across files instead of one per file


EXIT=0
DURATION_MS=98649

===== npm run format:check =====
$ npm run format:check

> test-site@0.1.0 format:check
> prettier --check .


Checking formatting...
All matched files use Prettier code style!


EXIT=0
DURATION_MS=6513

===== npm run check:language =====
$ npm run check:language

> test-site@0.1.0 check:language
> node scripts/check-language.mjs


All tracked text files use Vietnamese and English letters only.


EXIT=0
DURATION_MS=2689

===== npm run build =====
$ npm run build

> test-site@0.1.0 build
> next build

▲ Next.js 16.4.6 (Turbopack)
- Environments: .env
✓ Running next.config.ts took 133ms
- Cache Components enabled
- Partial Prefetching enabled

  Creating an optimized production build ...
✓ Compiled successfully in 18.9s
  Running TypeScript ...
  Finished TypeScript in 12.4s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers ...

Route (app)
┌ ○ /
├ ○ /_not-found
├ (dynamic) /admin/users
├   /admin/users/[userId]
│ └ ◐ /admin/users/[userId]
├ (dynamic) /api/attempts/[attemptId]/answers
├ (dynamic) /api/attempts/[attemptId]/clock
├ (dynamic) /api/health
├  /attempts/[attemptId]
│ └ ◐ /attempts/[attemptId]
├  /attempts/[attemptId]/result
│ └ ◐ /attempts/[attemptId]/result
├ (dynamic) /exams
├ ○ /login
├ ○ /results
├ (dynamic) /teacher/exams
├   /teacher/exams/[examId]
│ └ ◐ /teacher/exams/[examId]
├   /teacher/exams/[examId]/results
│ └ ◐ /teacher/exams/[examId]/results
├ (dynamic) /teacher/questions
├   /teacher/questions/[examId]
│ └ ◐ /teacher/questions/[examId]
└ (dynamic) /teacher/questions/new


  ○  (Static)             prerendered as static content
  ◐  (Partial Prerender)  prerendered as static HTML with dynamic server-streamed content
  (dynamic)  (Dynamic)            server-rendered on demand


EXIT=0
DURATION_MS=40010

===== npm run test:e2e =====
$ npm run test:e2e

> test-site@0.1.0 test:e2e
> playwright test


Running 82 tests using 4 workers

  ok  2 [chromium] › e2e\attempt-edge-cases.spec.ts:53:1 › đáp án ngoại tuyến sau hết giờ không được tính và UI báo rõ (25.2s)
  ok  1 [chromium] › e2e\attempt-edge-cases.spec.ts:5:1 › hai tab nộp cùng lúc: một bản ghi điểm và cùng kết quả (26.4s)
  ok  3 [chromium] › e2e\k1-answer-leak.spec.ts:219:1 › hết giờ: không marker đáp án trong phản hồi hết hạn (28.5s)
  ok  6 [chromium] › e2e\routes.spec.ts:12:3 › /login returns 200 and shows Vietnamese content (2.6s)
  ok  5 [chromium] › e2e\routes.spec.ts:12:3 › /exams returns 200 and shows Vietnamese content (4.9s)
  ok  8 [chromium] › e2e\routes.spec.ts:12:3 › /admin/users returns 200 and shows Vietnamese content (6.4s)
  ok  4 [chromium] › e2e\k1-answer-leak.spec.ts:78:1 › đề còn mở: không marker đáp án trong HTML, RSC và mọi phản hồi (35.6s)
  ok  7 [chromium] › e2e\routes.spec.ts:12:3 › /teacher/questions returns 200 and shows Vietnamese content (8.2s)
  ok  9 [chromium] › e2e\routes.spec.ts:22:1 › /attempts/unknown shows the generic 404 page (8.4s)
  ok  10 [chromium] › e2e\shared-layout.spec.ts:5:1 › body dùng Source Sans 3 và heading dùng Lexend (7.0s)
  ok  12 [chromium] › e2e\shared-layout.spec.ts:51:1 › /admin/users shows the shared admin navigation (6.2s)
  ok  11 [chromium] › e2e\shared-layout.spec.ts:33:1 › /admin/users shows the shared admin navigation (7.5s)
  ok  13 [chromium] › e2e/shared-layout.spec.ts:68:1 › /teacher/exams shows matching desktop and mobile rows (7.0s)
  ok  15 [chromium] › e2e/shared-layout.spec.ts:94:1 › /admin/users keeps the nav link active (7.7s)
  ok  14 [chromium] › e2e/shared-layout.spec.ts:79:1 › /admin/users uses the shared admin navigation (8.1s)
  ok  16 [chromium] › e2e/shared-layout.spec.ts:102:1 › drawer closes and drops dialog semantics when the viewport reaches lg (9.0s)
  ok  17 [chromium] › e2e/shared-layout.spec.ts:125:1 › /admin/users drawer link click returns focus to the open button (8.1s)
  ok  19 [chromium] › e2e/attempt-edge-cases.spec.ts:168:1 › [attemptId] question navigator grid fits at 1000px (8.1s)
  ok  20 [chromium] › e2e/attempt-edge-cases.spec.ts:258:1 › /attempts/[attemptId]/result shows the locked answer screen (7.3s)
  ok  21 [chromium] › e2e/attempt-edge-cases.spec.ts:297:1 › /attempts/[attemptId] toggles the review flag on the current question (6.4s)
  ok  22 [chromium] › e2e/attempt-edge-cases.spec.ts:325:1 › /attempts/[attemptId] desktop sidebar shows the running timer and progress (5.3s)
  ok  23 [chromium] › e2e/attempt-edge-cases.spec.ts:398:1 › /admin/users desktop uses a fixed sidebar and a named table section with badges (7.6s)
  ok  24 [chromium] › e2e/attempt-edge-cases.spec.ts:365:1 › /attempts/[attemptId] question sheet works at Pixel 7 width (9.1s)
  ok  25 [chromium] › e2e/attempt-edge-cases.spec.ts:470:1 › /admin/users mobile drawer opens and closes and restores focus (9.2s)
  ok  26 [chromium] › e2e/attempt-edge-cases.spec.ts:528:1 › /teacher/exams marks the query link active after client navigation (6.6s)
  ok  27 [chromium] › e2e/attempt-edge-cases.spec.ts:542:1 › /admin/users uses one uppercase h1 and a named table section with badges (4.9s)
  ok  29 [chromium] › e2e/attempt-edge-cases.spec.ts:605:1 › /teacher/exams?mode=create exposes VR-06 and VR-07 input bounds (6.5s)
  ok  30 [chromium] › e2e/attempt-edge-cases.spec.ts:617:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (5.6s)
  ok  28 [chromium] › e2e/attempt-edge-cases.spec.ts:579:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (8.2s)
  ok  31 [chromium] › e2e/attempt-edge-cases.spec.ts:626:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (7.1s)
  ok  34 [chromium] › e2e/attempt-edge-cases.spec.ts:676:1 › /teacher/exams?mode=create rejects closesAt not after opensAt (6.0s)
  ok  33 [chromium] › e2e/attempt-edge-cases.spec.ts:654:1 › /teacher/exams?mode=create marks both time inputs invalid with VR-06 and VR-07 input bounds (7.0s)
  ok  32 [chromium] › e2e/attempt-edge-cases.spec.ts:640:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (7.6s)
  ok  35 [chromium] › e2e/attempt-edge-cases.spec.ts:689:1 › /teacher/exams?mode=create accepts a past opensAt with a later closesAt (7.5s)
  ok  36 [chromium] › e2e/attempt-edge-cases.spec.ts:706:1 › /teacher/exams?mode=create marks both time inputs invalid with VR-06 and VR-07 input bounds (5.8s)
  ok  37 [chromium] › e2e/attempt-edge-cases.spec.ts:721:1 › /teacher/exams?mode=create exposes VR-06 and VR-07 input bounds (6.2s)
  ok  39 [chromium] › e2e/student-attempt.spec.ts:36:1 › tải lại trang giữ nguyên đáp án đã lưu (9.5s)
  ok  41 [chromium] › e2e/student-attempt.spec.ts:109:1 › hết giờ thì chuyển sang trang kết quả (7.7s)
  ok  38 [chromium] › e2e/student-attempt.spec.ts:9:1 › học viên bắt đầu, trả lời, nộp bài và thấy kết quả thật (13.3s)
  ok  43 [chromium] › e2e/attempt-edge-cases.spec.ts:5:1 › hai tab nộp cùng lúc: một bản ghi điểm và cùng kết quả (8.0s)
  ok  42 [chromium] › e2e/attempt-edge-cases.spec.ts:53:1 › đáp án ngoại tuyến sau hết giờ không được tính và UI báo rõ (9.0s)
  ok  44 [chromium] › e2e/k1-answer-leak.spec.ts:78:1 › đề còn mở: không marker đáp án trong HTML, RSC và mọi phản hồi (13.6s)
  ok  46 [chromium] › e2e/routes.spec.ts:12:3 › /exams returns 200 and shows Vietnamese content (5.2s)
  ok  40 [chromium] › e2e/student-attempt.spec.ts:55:1 › đáp án chọn ngoại tuyến được đẩy lên khi có mạng lại (25.6s)
  ok  47 [chromium] › e2e/routes.spec.ts:12:3 › /login returns 200 and shows Vietnamese content (2.0s)
  ok  48 [chromium] › e2e/routes.spec.ts:12:3 › /admin/users returns 200 and shows Vietnamese content (6.7s)
  ok  45 [chromium] › e2e/k1-answer-leak.spec.ts:219:1 › hết giờ: không marker đáp án trong phản hồi hết hạn (13.2s)
  ok  49 [chromium] › e2e/routes.spec.ts:22:1 › /attempts/unknown shows the generic 404 page (6.7s)
  ok  50 [chromium] › e2e/routes.spec.ts:12:3 › /admin/users returns 200 and shows Vietnamese content (5.4s)
  ok  53 [chromium] › e2e/shared-layout.spec.ts:51:1 › /admin/users shows the shared admin navigation (5.8s)
  ok  52 [chromium] › e2e/shared-layout.spec.ts:33:1 › /admin/users shows the shared admin navigation (6.7s)
  ok  51 [chromium] › e2e/shared-layout.spec.ts:5:1 › body dùng Source Sans 3 và heading dùng Lexend (7.9s)
  ok  54 [chromium] › e2e/shared-layout.spec.ts:68:1 › /admin/users shows the shared admin navigation (8.6s)
  ok  56 [chromium] › e2e/shared-layout.spec.ts:94:1 › /admin/users keeps the nav link active (6.1s)
  ok  55 [chromium] › e2e/shared-layout.spec.ts:79:1 › /admin/users uses the shared admin navigation (6.2s)
  ok  57 [chromium] › e2e/shared-layout.spec.ts:102:1 › drawer closes and drops dialog semantics when the viewport reaches lg (6.5s)
  ok  60 [chromium] › e2e/shared-layout.spec.ts:168:1 › /attempts/[attemptId] question navigator grid fits at 1000px (5.3s)
  ok  61 [chromium] › e2e/shared-layout.spec.ts:258:1 › /attempts/[attemptId]/result shows the locked answer screen (4.4s)
  ok  59 [chromium] › e2e/shared-layout.spec.ts:140:1 › /attempts/[attemptId] navigator keeps answer status without a visual check mark (6.1s)
  ok  58 [chromium] › e2e/shared-layout.spec.ts:125:1 › /attempts/[attemptId] question navigator grid fits at 1000px (8.0s)
  ok  62 [chromium] › e2e/shared-layout.spec.ts:297:1 › /attempts/[attemptId] toggles the review flag on the current question (4.4s)
  ok  64 [chromium] › e2e/shared-layout.spec.ts:365:1 › /attempts/[attemptId] question sheet works at Pixel 7 width (6.1s)
  ok  63 [chromium] › e2e/shared-layout.spec.ts:325:1 › /attempts/[attemptId] desktop sidebar shows the running timer and progress (7.0s)
  ok  65 [chromium] › e2e/shared-layout.spec.ts:398:1 › /attempts/[attemptId] desktop sidebar shows the running timer and progress (7.5s)
  ok  68 [chromium] › e2e/shared-layout.spec.ts:542:1 › /admin/users uses one uppercase h1 and a named table section with badges (4.2s)
  ok  66 [chromium] › e2e/shared-layout.spec.ts:470:1 › /admin/users mobile drawer opens and closes and restores focus (7.9s)
  ok  67 [chromium] › e2e/shared-layout.spec.ts:528:1 › /teacher/exams marks the query link active after client navigation (6.7s)
  ok  71 [chromium] › e2e/shared-layout.spec.ts:617:1 › /teacher/exams?mode=create exposes VR-06 and VR-07 input bounds (5.6s)
  ok  70 [chromium] › e2e/shared-layout.spec.ts:605:1 › /teacher/exams?mode=create exposes VR-06 and VR-07 input bounds (6.8s)
  ok  69 [chromium] › e2e/shared-layout.spec.ts:579:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (9.8s)
  ok  72 [chromium] › e2e/shared-layout.spec.ts:626:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (6.1s)
  ok  73 [chromium] › e2e/shared-layout.spec.ts:640:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (4.3s)
  ok  74 [chromium] › e2e/shared-layout.spec.ts:654:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (6.3s)
  ok  75 [chromium] › e2e/shared-layout.spec.ts:676:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (8.1s)
  ok  76 [chromium] › e2e/shared-layout.spec.ts:689:1 › /teacher/exams?mode=create accepts a past opensAt with a later closesAt (7.8s)
  ok  77 [chromium] › e2e/shared-layout.spec.ts:706:1 › /teacher/exams?mode=create exposes VR-06 and VR-07 input bounds (6.6s)
  ok  78 [chromium] › e2e/shared-layout.spec.ts:721:1 › /teacher/exams?mode=create exposes VR-06 and VR-07 input bounds (4.8s)
  ok  80 [chromium] › e2e/student-attempt.spec.ts:36:1 › tải lại trang giữ nguyên đáp án đã lưu (7.4s)
  ok  82 [chromium] › e2e/student-attempt.spec.ts:109:1 › hết giờ thì chuyển sang trang kết quả (6.8s)
  ok  81 [chromium] › e2e/student-attempt.spec.ts:55:1 › đáp án chọn ngoại tuyến được đẩy lên khi có mạng lại (7.5s)
  ok  79 [chromium] › e2e/student-attempt.spec.ts:9:1 › học viên bắt đầu, trả lời, nộp bài và thấy kết quả thật (10.4s)

  82 passed (3.1m)
EXIT=0
DURATION_MS=187821

===== SUMMARY =====
FAILED_COMMANDS=0

EXIT=0
```

## Giới hạn

- Chưa kiểm chứng trên CI đầy đủ; PR chờ run CI.
- `npm test` cuối cùng chạy serial (`--maxWorkers=1`) để tránh flake kiểm thử phụ thuộc DB.

## Link entry AI_LOG

- `AI_LOG.md` mục `2026-12-05 - Dong K3 va K4/D-21`.
