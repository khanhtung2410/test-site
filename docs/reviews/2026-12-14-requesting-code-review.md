# Code review — FR-27 gán lớp cho đề thi (2026-12-14)

- **Skill:** requesting-code-review
- **Phạm vi:** toàn bộ nhánh `feat/fr27-class-assignment` so với `origin/main`, gồm schema/migration, action/query, trang giáo viên, cưỡng chế học viên, test và tài liệu.
- **Base:** `ede1c278353c272428a4c1d5aee978068c545a29` | **Head:** `b037da8705475851c9c18c7a943762390c26beed` (phiên bản được reviewer đọc).
- **Fix commit sau review:** `81f389c8a0a1f6b6cfae5cb01e9d4a1e7d3f6a4e` (sửa các finding bên dưới; kiểm chứng cuối ở commit này).
- **Prompt nguyên văn:** xem `AI_LOG.md` mục `2026-12-14 - Tiep tuc plan FR-27: kiem chung va PR`.

## Phương pháp

Đã load skill `requesting-code-review` và `code-reviewer.md`, dispatch một reviewer `general` độc lập với gói review `.superpowers/sdd/2026-12-14-class-assignment/review-ede1c27..b037da8.diff` (commit list, stat, full diff), kèm plan, spec, AGENTS.md, mục Review Focus nguyên văn và các dòng `Ruling:` của ledger. Reviewer đọc source thật, không dispatch subagent, không sửa working tree. Sau khi nhận kết quả, tôi tự đọc lại từng file được trích dẫn (`src/features/attempts/queries.ts`, `src/features/shared/lib/exam-card.ts`, `src/app/(student)/exams/exams-client.tsx`, `src/features/attempts/class-access.integration.test.ts`, `src/features/exams/class-assignment.integration.test.ts`, `docs/ERD.md`, `prisma/schema.prisma`) trước khi quyết định Accepted/Rejected.

## Phát hiện và quyết định

| # | Mức độ · file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|-------------------|---------------------------|------------|
| R1 | Important · `src/features/attempts/queries.ts:38-44` (cùng `src/features/shared/lib/exam-card.ts:24-31`) | Học viên đang làm bài bị giáo viên xóa khỏi lớp: `listStudentExams` lọc đề theo membership trước khi gán `activeAttemptId`, thẻ đề biến mất nên nút "Làm tiếp" (`resumeHref`) mất dù attempt vẫn lưu/nộp được. Vi phạm Review Focus đầu tiên. | **Accepted (sửa trong PR này, commit `81f389c`)**: giữ lại đề có attempt `IN_PROGRESS` ngay khi visibility sai; `startAttempt` vẫn chặn người ngoài. Test integration đỏ rồi xanh. |
| R2 | Important · `src/features/exams/class-assignment.integration.test.ts:156-169`; `src/features/attempts/class-access.integration.test.ts:122-125,139-152` | Review Focus "đổi có lớp ↔ công khai: danh sách đổi ngay, attempt cũ không đổi" không có integration test; plan Self-Review ghi nhận nhầm là đã có. | **Accepted (sửa trong `81f389c`)**: thêm test integration nộp bài có điểm, chuyển đề về 0 `ExamClass` rồi chuyển lại, kiểm outsider thấy/không thấy và điểm cũ giữ nguyên. |
| R3 | Minor · `docs/ERD.md:89-93` | ERD ghi `DateTime createdAt` trên `CLASS_MEMBER` nhưng `prisma/schema.prisma:228-237` và migration không có cột đó. | **Accepted (sửa trong `81f389c`)**: bỏ dòng `createdAt`; đây là tài liệu do Task 8 của chính nhánh này tạo ra, phải khớp schema. Không ảnh hưởng runtime. |
| R4 | Minor (tôi re-grade thành Important) · `src/features/attempts/class-access.integration.test.ts:56-125` | Review Focus yêu cầu chứng minh học viên thuộc nhiều lớp và đề gán nhiều lớp: chỉ có unit test predicate, chưa có integration test cho `startAttempt` với 2 `ExamClass`. | **Accepted (sửa trong `81f389c`)**: thêm test seed đề gán `classA` + `classB`, học viên chỉ thuộc `classB` bắt đầu được, outsider vẫn `NOT_FOUND`. Lý do nâng mức: plan liệt kê đây là ca bắt buộc. |

Không có finding Critical. Không có minor nào bị bỏ lại sau fix pass.

## Không đánh giá

- ADMIN quản lý lớp: ngoài phạm vi đã chốt (spec mục 3, D-22, Global Constraints) — **Rejected** vì đổi vai trò là đổi yêu cầu sản phẩm, cần duyệt riêng.
- Tự ghi danh / import CSV: ngoài phạm vi — **Rejected** vì spec chỉ cho giáo viên thêm bằng username.
- Ràng buộc một học viên một lớp: spec cho phép nhiều lớp — **Rejected** vì mâu thuẫn với yêu cầu.
- `startAttempt` không kiểm `hiddenFromStudents`: hành vi có sẵn trước nhánh này — **Rejected** vì ngoài diff FR-27; nên tách PR riêng nếu muốn đổi.
- Backend trả cùng một thông báo "Không tìm thấy học viên." cho username sai và tài khoản không phải STUDENT: reviewer không tìm thấy rule nào cấm — **Rejected** vì không có bằng chứng gây hại và việc phân biệt hai ca sẽ lộ tồn tại tài khoản.
- Unique `(ownerId, name)` phân biệt hoa/thường — **Rejected** vì plan/spec định đúng khóa này.
- `ClassList` nhận `updatedAt` nhưng không hiển thị — **Rejected** vì plan không yêu cầu cột này trên UI.
- Chạy E2E local với 4 worker và flake `P2028`: đã có ruling trong ledger, là tải của một PostgreSQL dùng chung — **Rejected** như lỗi sản phẩm; bản kiểm chứng cuối dùng `--workers=2` như môi trường CI.
- Migration sinh bằng `prisma migrate diff` do drift có sẵn trên `exam_dev`: đã có ruling trong ledger; SQL chỉ thêm bảng — **Rejected** như lỗi của FR-27.
- Thiếu commit test đỏ riêng / mutation proof cho từng guard FR-27: đã ghi là giới hạn trong AI_LOG — **Rejected** trong PR này vì không phải lỗi runtime; follower-up cần thiết lập riêng.

## Đối chiếu checklist với bằng chứng

| Tuyên bố | Test hoặc output | Kết quả |
|---|---|---|
| Đề 0 `ExamClass` = công khai | `de khong chon lop thi khong co ExamClass`, `de khong gan lop van hien...`, E2E class-assignment | đạt/pass |
| Chỉ thành viên thấy/bắt đầu | `an de co lop voi hoc vien ngoai lop`, `ngoai lop nem NOT_FOUND`, E2E 2 project | đạt/pass |
| Lớp/đề của giáo viên khác + sai role → 404 | `lop cua giao vien khac...`, `id khong ton tai...`, `sai vai tro...` (20 integration test lớp) | đạt/pass |
| Xóa lớp đang gán đề bị chặn, rollback | `xoa lop dang gan de bi chan...`, `lop cua giao vien khac...` | đạt/pass |
| Attempt cũ không đổi khi đổi lớp/đề | test toggle mới + snapshot K5 cũ | đạt/pass |
| Nhiều lớp / nhiều `ExamClass` | test multi-class mới + 6 unit predicate | đạt/pass |
| K1-K8 không hồi quy | 460 unit+integration pass; E2E K1/K3/K4 pass; DTO không đổi | đạt/pass |
| Clean-state check set | `verify-head.log`, mọi lệnh `EXIT=0` | đạt/pass |

## Output kiểm chứng

Toàn bộ stdout/stderr từ trạng thái sạch (`rm -rf .next`, `npm ci`) tại HEAD `81f389c`,capture bằng Node `spawnSync` UTF-8 với `NO_COLOR=1`:

```text
===== clean state: removed .next =====

===== npm ci =====
$ npm ci

added 601 packages, and audited 608 packages in 5m

182 packages are looking for funding
  run `npm fund` for details

1 low severity vulnerability

To address all issues, run:
  npm audit fix

Run `npm audit` for details.
npm warn deprecated eslint@9.39.5: This version is no longer supported. Please see https://eslint.org/version-support for other options.
EXIT=0 TIME=297869ms

===== db:generate =====
$ npm run db:generate

> test-site@0.1.0 db:generate
> prisma generate


✔ Generated Prisma Client (7.10.1) to .\src\generated\prisma in 1.14s

Loaded Prisma config from prisma.config.ts.

Prisma schema loaded from prisma\schema.prisma.
EXIT=0 TIME=33886ms

===== lint =====
$ npm run lint

> test-site@0.1.0 lint
> eslint

EXIT=0 TIME=101902ms

===== typecheck =====
$ npm run typecheck

> test-site@0.1.0 typecheck
> next typegen && tsc --noEmit

Generating route types...
✓ Types generated successfully
EXIT=0 TIME=23556ms

===== test =====
$ npm test

> test-site@0.1.0 test
> vitest run


 RUN  v5.1.2 D:/thuc tap/test-site


 Test Files  68 passed (68)
      Tests  460 passed (460)
   Start at  22:00:03
   Duration  90.49s (environment 35%, setup 34%, tests 15%, import 11%, transform 4%, worker 1%)

(node:11592) DeprecationWarning: Calling client.query() when the client is already executing a query is deprecated and will be removed in pg@9.0. Use async/await or an external async flow control mechanism instead.
(Use `node --trace-deprecation ...` to show where the warning was created)
(node:21616) DeprecationWarning: Calling client.query() when the client is already executing a query is deprecated and will be removed in pg@9.0. Use async/await or an external async flow control mechanism instead.
(Use `node --trace-deprecation ...` to show where the warning was created)
(node:8084) DeprecationWarning: Calling client.query() when the client is already executing a query is deprecated and will be removed in pg@9.0. Use async/await or an external async flow control mechanism instead.
(Use `node --trace-deprecation ...` to show where the warning was created)
(node:5100) DeprecationWarning: Calling client.query() when the client is already executing a query is deprecated and will be removed in pg@9.0. Use async/await or an external async flow control mechanism instead.
(Use `node --trace-deprecation ...` to show where the warning was created)
EXIT=0 TIME=97705ms

===== format:check =====
$ npm run format:check

> test-site@0.1.0 format:check
> prettier --check .

Checking formatting...
All matched files use Prettier code style!
EXIT=0 TIME=9562ms

===== build =====
$ npm run build

> test-site@0.1.0 build
> prisma generate && next build


✔ Generated Prisma Client (7.10.1) to .\src\generated\prisma in 447ms

▲ Next.js 16.5.1 (Turbopack)
- Environments: .env.production, .env
✓ Running next.config.ts took 964ms
- Cache Components enabled
- Partial Prefetching enabled

  Creating an optimized production build ...
✓ Compiled successfully in 19.4s
  Running TypeScript ...
  Finished TypeScript in 17.7s
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/20) ...
  Generating static pages using 7 workers (5/20) 
  Generating static pages using 7 workers (10/20) 
  Generating static pages using 7 workers (15/20) 
✓ Generating static pages using 7 workers (20/20) in 1937ms
  Finalizing page optimization ...

Route (app)
┌ ○ /
├ ○ /_not-found
├ &#402; /admin/users
├   /admin/users/[userId]
│ └ ◐ /admin/users/[userId]
├ &#402; /api/attempts/[attemptId]/answers
├ &#402; /api/attempts/[attemptId]/clock
├ &#402; /api/auth/logout
├ &#402; /api/health
├ &#402; /attempts/[attemptId]
│ └ ◐ /attempts/[attemptId]
├ &#402; /attempts/[attemptId]/result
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
├ &#402; /teacher/exams/[examId]/results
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
EXIT=0 TIME=52873ms

===== test:e2e =====
$ npm run test:e2e -- --workers=2

> test-site@0.1.0 test:e2e
> playwright test --workers=2


Running 92 tests using 2 workers

  ✓   1 [chromium] › e2e\attempt-edge-cases.spec.ts:6:1 › hai tab nộp cùng lúc: một bản ghi điểm và cùng kết quả (10.3s)
  ✓   2 [chromium] › e2e\attempt-edge-cases.spec.ts:54:1 › đáp án ngoại tuyến sau hết giờ không được tính và UI báo rõ (10.9s)
  ✓   4 [chromium] › e2e\k1-answer-leak.spec.ts:78:1 › đề còn mở: không marker đáp án trong HTML, RSC và mọi phản hồi (12.0s)
  ✓   3 [chromium] › e2e\class-assignment.spec.ts:5:1 › giáo viên gán đề cho lớp, chỉ thành viên thấy và bắt đầu được (16.7s)
  ✓   5 [chromium] › e2e\k1-answer-leak.spec.ts:220:1 › hết giờ: không marker đáp án trong phản hồi hết hạn (10.4s)
  ✓   7 [chromium] › e2e\routes.spec.ts:12:3 › /exams returns 200 and shows Vietnamese content (2.6s)
  ✓   8 [chromium] › e2e\routes.spec.ts:12:3 › /login returns 200 and shows Vietnamese content (682ms)
  ✓   9 [chromium] › e2e\routes.spec.ts:12:3 › /teacher/questions returns 200 and shows Vietnamese content (2.6s)
  ✓   6 [chromium] › e2e\keyboard-attempt.spec.ts:22:1 › hoc vien co the lam bai bang ban phim (14.1s)
  ✓  10 [chromium] › e2e\routes.spec.ts:12:3 › /admin/users returns 200 and shows Vietnamese content (2.9s)
  ✓  11 [chromium] › e2e\routes.spec.ts:22:1 › /attempts/unknown shows the generic 404 page (3.1s)
  ✓  12 [chromium] › e2e\shared-layout.spec.ts:5:1 › body dùng Source Sans 3 và heading dùng Lexend (4.3s)
  ✓  13 [chromium] › e2e\shared-layout.spec.ts:33:1 › /teacher/questions shows the shared teacher navigation (3.2s)
  ✓  14 [chromium] › e2e\shared-layout.spec.ts:51:1 › /admin/users shows the shared admin navigation (3.3s)
  ✓  15 [chromium] › e2e\shared-layout.spec.ts:68:1 › /teacher/exams shows matching desktop and mobile rows (3.3s)
  ✓  16 [chromium] › e2e\shared-layout.spec.ts:79:1 › /admin/users shows the users table or empty state from real data (2.9s)
  ✓  17 [chromium] › e2e\shared-layout.spec.ts:94:1 › /admin/users keeps the nav link active (2.2s)
  ✓  19 [chromium] › e2e\shared-layout.spec.ts:125:1 › drawer link click returns focus to the open button (3.3s)
  ✓  18 [chromium] › e2e\shared-layout.spec.ts:102:1 › drawer closes and drops dialog semantics when the viewport reaches lg (3.8s)
  ✓  20 [chromium] › e2e\shared-layout.spec.ts:140:1 › /attempts/[attemptId] navigator keeps answer status without a visual check mark (4.9s)
  ✓  21 [chromium] › e2e\shared-layout.spec.ts:168:1 › /attempts/[attemptId] question navigator grid fits at 1000px (5.2s)
  ✓  22 [chromium] › e2e\shared-layout.spec.ts:258:1 › /attempts/[attemptId]/result shows the locked answer screen (3.1s)
  ✓  23 [chromium] › e2e\shared-layout.spec.ts:297:1 › /attempts/[attemptId] toggles the review flag on the current question (3.1s)
  ✓  24 [chromium] › e2e\shared-layout.spec.ts:325:1 › /attempts/[attemptId] desktop sidebar shows the running timer and progress (4.2s)
  ✓  25 [chromium] › e2e\shared-layout.spec.ts:365:1 › /attempts/[attemptId] question sheet works at Pixel 7 width (3.8s)
  ✓  26 [chromium] › e2e\shared-layout.spec.ts:398:1 › /admin/users desktop uses a fixed sidebar with an active link (3.5s)
  ✓  27 [chromium] › e2e\shared-layout.spec.ts:470:1 › /admin/users mobile drawer opens, closes and restores focus (4.2s)
  ✓  28 [chromium] › e2e\shared-layout.spec.ts:528:1 › /admin/users uses one uppercase h1 and a named table section with badges (3.9s)
  ✓  29 [chromium] › e2e\shared-layout.spec.ts:542:1 › /admin/users uses one uppercase h1 and a named table section with badges (3.6s)
  ✓  30 [chromium] › e2e\shared-layout.spec.ts:579:1 › /teacher/questions uses one uppercase h1 and a named table section with badges (2.2s)
  ✓  31 [chromium] › e2e\shared-layout.spec.ts:605:1 › /teacher/exams?mode=create exposes VR-06 and VR-07 input bounds (3.9s)
  ✓  32 [chromium] › e2e\shared-layout.spec.ts:617:1 › /teacher/exams?mode=create keeps the title required (2.4s)
  ✓  33 [chromium] › e2e\shared-layout.spec.ts:626:1 › /teacher/exams?mode=create rejects a duration outside 1-480 (3.4s)
  ✓  34 [chromium] › e2e\shared-layout.spec.ts:640:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (3.2s)
  ✓  35 [chromium] › e2e\shared-layout.spec.ts:654:1 › /teacher/exams?mode=create marks both time inputs invalid when one is missing (2.9s)
  ✓  36 [chromium] › e2e\shared-layout.spec.ts:676:1 › /teacher/exams?mode=create rejects closesAt not after opensAt (3.3s)
  ✓  37 [chromium] › e2e\shared-layout.spec.ts:689:1 › /teacher/exams?mode=create saves a new exam and lists it (4.9s)
  ✓  38 [chromium] › e2e\shared-layout.spec.ts:705:1 › a teacher-created exam appears for the student (5.4s)
  ✓  39 [chromium] › e2e\shared-layout.spec.ts:722:1 › /admin/users switches between mobile cards and desktop table at md (3.5s)
  ✓  40 [chromium] › e2e\shared-layout.spec.ts:737:1 › /teacher/exams?mode=create keeps question checkboxes centered and unshrunk (3.2s)
  ✓  42 [chromium] › e2e\student-attempt.spec.ts:37:1 › tải lại trang giữ nguyên đáp án đã lưu (4.2s)
  ✓  41 [chromium] › e2e\student-attempt.spec.ts:10:1 › học viên bắt đầu, trả lời, nộp bài và thấy kết quả thật (5.8s)
  ✓  43 [chromium] › e2e\student-attempt.spec.ts:56:1 › đáp án chọn ngoại tuyến được đẩy lên khi có mạng lại (4.0s)
  ✓  45 [chromium] › e2e\teacher-questions.spec.ts:103:1 › teacher thấy danh sách câu hỏi thật từ seed (1.8s)
  ✓  44 [chromium] › e2e\student-attempt.spec.ts:119:1 › hết giờ thì chuyển sang trang kết quả (7.3s)
  ✓  46 [chromium] › e2e\teacher-questions.spec.ts:114:1 › teacher mở câu hỏi, sửa và lưu thật vào máy chủ (3.6s)
  ✓  47 [pixel7] › e2e\attempt-edge-cases.spec.ts:54:1 › đáp án ngoại tuyến sau hết giờ không được tính và UI báo rõ (5.3s)
  ✓  48 [pixel7] › e2e\attempt-edge-cases.spec.ts:6:1 › hai tab nộp cùng lúc: một bản ghi điểm và cùng kết quả (5.6s)
  ✓  50 [pixel7] › e2e\k1-answer-leak.spec.ts:78:1 › đề còn mở: không marker đáp án trong HTML, RSC và mọi phản hồi (7.8s)
  ✓  49 [pixel7] › e2e\class-assignment.spec.ts:5:1 › giáo viên gán đề cho lớp, chỉ thành viên thấy và bắt đầu được (11.0s)
  ✓  51 [pixel7] › e2e\k1-answer-leak.spec.ts:220:1 › hết giờ: không marker đáp án trong phản hồi hết hạn (5.1s)
  ✓  53 [pixel7] › e2e\routes.spec.ts:12:3 › /exams returns 200 and shows Vietnamese content (2.5s)
  ✓  54 [pixel7] › e2e\routes.spec.ts:12:3 › /login returns 200 and shows Vietnamese content (498ms)
  ✓  55 [pixel7] › e2e\routes.spec.ts:12:3 › /teacher/questions returns 200 and shows Vietnamese content (1.8s)
  ✓  56 [pixel7] › e2e\routes.spec.ts:12:3 › /admin/users returns 200 and shows Vietnamese content (1.8s)
  ✓  57 [pixel7] › e2e\routes.spec.ts:22:1 › /attempts/unknown shows the generic 404 page (1.7s)
  ✓  58 [pixel7] › e2e\shared-layout.spec.ts:5:1 › body dùng Source Sans 3 và heading dùng Lexend (1.8s)
  ✓  59 [pixel7] › e2e\shared-layout.spec.ts:33:1 › /teacher/questions shows the shared teacher navigation (2.1s)
  ✓  60 [pixel7] › e2e\shared-layout.spec.ts:51:1 › /admin/users shows the shared admin navigation (3.2s)
  ✓  61 [pixel7] › e2e\shared-layout.spec.ts:68:1 › /teacher/exams shows matching desktop and mobile rows (2.2s)
  ✓  62 [pixel7] › e2e\shared-layout.spec.ts:79:1 › /admin/users shows the users table or empty state from real data (2.1s)
  ✓  63 [pixel7] › e2e\shared-layout.spec.ts:94:1 › /admin/users keeps the nav link active (2.0s)
  ✓  64 [pixel7] › e2e\shared-layout.spec.ts:102:1 › drawer closes and drops dialog semantics when the viewport reaches lg (3.1s)
  ✓  65 [pixel7] › e2e\shared-layout.spec.ts:125:1 › drawer link click returns focus to the open button (3.3s)
  ✓  66 [pixel7] › e2e\shared-layout.spec.ts:140:1 › /attempts/[attemptId] navigator keeps answer status without a visual check mark (3.0s)
  ✓  67 [pixel7] › e2e\shared-layout.spec.ts:168:1 › /attempts/[attemptId] question navigator grid fits at 1000px (3.1s)
  ✓  68 [pixel7] › e2e\shared-layout.spec.ts:258:1 › /attempts/[attemptId]/result shows the locked answer screen (2.4s)
  ✓  69 [pixel7] › e2e\shared-layout.spec.ts:297:1 › /attempts/[attemptId] toggles the review flag on the current question (3.1s)
  ✓  70 [pixel7] › e2e\shared-layout.spec.ts:325:1 › /attempts/[attemptId] desktop sidebar shows the running timer and progress (4.3s)
  ✓  71 [pixel7] › e2e\shared-layout.spec.ts:365:1 › /attempts/[attemptId] question sheet works at Pixel 7 width (3.2s)
  ✓  72 [pixel7] › e2e\shared-layout.spec.ts:398:1 › /admin/users desktop uses a fixed sidebar with an active link (3.7s)
  ✓  73 [pixel7] › e2e\shared-layout.spec.ts:470:1 › /admin/users mobile drawer opens, closes and restores focus (4.5s)
  ✓  74 [pixel7] › e2e\shared-layout.spec.ts:528:1 › /admin/users uses one uppercase h1 and a named table section with badges (5.1s)
  ✓  75 [pixel7] › e2e\shared-layout.spec.ts:542:1 › /admin/users uses one uppercase h1 and a named table section with badges (5.0s)
  ✓  76 [pixel7] › e2e\shared-layout.spec.ts:579:1 › /teacher/questions uses one uppercase h1 and a named table section with badges (4.2s)
  ✓  77 [pixel7] › e2e\shared-layout.spec.ts:605:1 › /teacher/exams?mode=create exposes VR-06 and VR-07 input bounds (4.6s)
  ✓  78 [pixel7] › e2e\shared-layout.spec.ts:617:1 › /teacher/exams?mode=create keeps the title required (3.8s)
  ✓  79 [pixel7] › e2e\shared-layout.spec.ts:626:1 › /teacher/exams?mode=create rejects a duration outside 1-480 (4.4s)
  ✓  80 [pixel7] › e2e\shared-layout.spec.ts:640:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (4.5s)
  ✓  81 [pixel7] › e2e\shared-layout.spec.ts:654:1 › /teacher/exams?mode=create marks both time inputs invalid when one is missing (4.4s)
  ✓  82 [pixel7] › e2e\shared-layout.spec.ts:676:1 › /teacher/exams?mode=create rejects closesAt not after opensAt (4.2s)
  ✓  83 [pixel7] › e2e\shared-layout.spec.ts:689:1 › /teacher/exams?mode=create saves a new exam and lists it (6.5s)
  ✓  84 [pixel7] › e2e\shared-layout.spec.ts:705:1 › a teacher-created exam appears for the student (9.1s)
  ✓  85 [pixel7] › e2e\shared-layout.spec.ts:722:1 › /admin/users switches between mobile cards and desktop table at md (5.5s)
  ✓  86 [pixel7] › e2e\shared-layout.spec.ts:737:1 › /teacher/exams?mode=create keeps question checkboxes centered and unshrunk (6.2s)
  ✓  88 [pixel7] › e2e\student-attempt.spec.ts:37:1 › tải lại trang giữ nguyên đáp án đã lưu (3.9s)
  ✓  87 [pixel7] › e2e\student-attempt.spec.ts:10:1 › học viên bắt đầu, trả lời, nộp bài và thấy kết quả thật (9.6s)
  ✓  89 [pixel7] › e2e\student-attempt.spec.ts:56:1 › đáp án chọn ngoại tuyến được đẩy lên khi có mạng lại (6.8s)
  ✓  90 [pixel7] › e2e\student-attempt.spec.ts:119:1 › hết giờ thì chuyển sang trang kết quả (7.0s)
  ✓  91 [pixel7] › e2e\teacher-questions.spec.ts:103:1 › teacher thấy danh sách câu hỏi thật từ seed (2.8s)
  ✓  92 [pixel7] › e2e\teacher-questions.spec.ts:114:1 › teacher mở câu hỏi, sửa và lưu thật vào máy chủ (5.3s)

  92 passed (3.8m)
(node:19380) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:10908) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
[WebServer] (node:19152) DeprecationWarning: Calling client.query() when the client is already executing a query is deprecated and will be removed in pg@9.0. Use async/await or an external async flow control mechanism instead.
(Use `node --trace-deprecation ...` to show where the warning was created)
(node:13080) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:21432) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
EXIT=0 TIME=235085ms

===== check:language =====
$ npm run check:language

> test-site@0.1.0 check:language
> node scripts/check-language.mjs

All tracked text files use Vietnamese and English letters only.
EXIT=0 TIME=5736ms
```

## Giới hạn

- E2E local chạy với `--workers=2` để tránh quá tải một PostgreSQL dùng chung; ở 4 worker đã quan sát 2 lần flake đăng nhập/kill timeout trong hai lần chạy trước (`AI_LOG.md`). CI vẫn chạy lệnh mặc định.
- Không chạy mutation proof riêng cho các guard FR-27; integration test thật phủ 404, rollback và chặn xóa.
- ADMIN chưa quản lý lớp; thêm thành viên chỉ bằng username, không import CSV.
- Reviewer là subagent `general` cùng phiên, không phải reviewer có context hoàn toàn độc lập về hạ tầng bên ngoài repo.

Link entry AI_LOG: `AI_LOG.md` mục `2026-12-14 - Tiep tuc plan FR-27: kiem chung va PR`.
