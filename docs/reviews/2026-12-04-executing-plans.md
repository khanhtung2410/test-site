# Code review — luồng học viên thật và trạng thái dữ liệu (2026-12-04)

- **Skill:** executing-plans (tự review trong lúc thực thi), đối chiếu `verification-before-completion`
- **Phạm vi:** nhánh `review/gaps-and-missing-states`: bắt đầu/làm tiếp, lưu đáp án, hàng đợi offline, đồng hồ HARD_CLOSE, nộp/hết hạn, trang kết quả học viên, DTO K1, E2E luồng thật.
- **Base:** `916d2961c05dcff1b5f25e2d3e468f950b072f96` | **Head:** làm việc tại nhánh `review/gaps-and-missing-states` (các commit `88ae7cd`, `2e7fc9a`, `b707819`, `2703d4c`, `3685927`, `b676d29`, `36fdcfd`, `5d87a23` và commit cuối của đợt này).
- **Prompt nguyên văn:** xem `AI_LOG.md` mục `2026-12-04 - Triển khai luồng học viên thật theo spec`.

## Phương pháp

- Tự thực thi theo plan `docs/superpowers/plans/2026-12-04-student-flow-real-states.md`, đọc lại source thật trước mỗi kết luận.
- Chạy test đỏ trước cho các thay đổi K2–K7 (attempt service, saveAnswer, AttemptView), rồi mới sửa implementation.
- Dùng PostgreSQL thật (`exam_test`) cho integration và `exam_e2e` cho Playwright; fixture E2E dùng `pg` trực tiếp vì Prisma client sinh ra là ESM-only.
- Kiểm tra rò `isCorrect` bằng cách quét HTML và toàn bộ response HTML/JSON trong E2E.
- Chạy lặp E2E offline nhiều lần để tìm flake; giữ log đầy đủ.

## Phát hiện và quyết định

| # | Mức độ · file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|---|---|---|
| 1 | **Critical** · `src/features/attempts/lib/offline-answers.ts:34-37`, `public/offline-attempt.js:11-14` | `clientSeq = Date.now()` vượt `INT4` (`AttemptAnswer.clientSeq` là Prisma `Int`), PostgreSQL trả `P2020 ValueOutOfRange`; mọi lần lưu thật đều thất bại và UI báo "Chưa lưu". | **Accepted (sửa trong nhánh này)**: chuyển sang bộ đếm logic `nextClientSeq(floor)`; `Attempt.lastClientSeq` là mốc server đã nhận; thêm test và E2E. |
| 2 | **Important** · `src/features/attempts/components/AttemptView.tsx:151-165` | Đáp án đang chờ trong IndexedDB không được merge vào lựa chọn hiển thị khi tải lại trang lúc đang online; K4 "tải lại không mất đáp án" sai. | **Accepted**: merge hàng đợi vào state khi boot; thêm test `hiển thị lựa chọn đang chờ trong hàng đợi sau khi tải lại trang`. |
| 3 | **Important** · `src/features/attempts/lib/attempt-service.ts:27-58`, `src/features/attempts/components/AttemptView.tsx:122-140` | `P2034 TransactionWriteConflict` từ `attemptAnswer.upsert` thoát ra thành HTTP 500 khi hai lần đẩy hàng đợi chạy đồng thời; đáp án không lên server. | **Accepted**: `runSerializable` thử lại 5 lần có backoff; `AttemptView` chỉ chạy một lần đẩy tại một thời điểm và chạy lại nếu có yêu cầu mới. |
| 4 | **Important** · `src/features/attempts/queries.ts:15-19, 104-107, 157-160` | Một số transaction nộp/hết hạn/đọc kết quả không đi qua `runSerializable`, nên tranh chấp Serializable có thể trả 500. | **Accepted**: bọc các transaction này bằng `runSerializable`. |
| 5 | **Important** · `e2e/shared-layout.spec.ts:165-171` | Test navigator giả định câu đang làm đã có nhãn "đã trả lời"; nhãn thật là "đang làm" cho tới khi chuyển câu. | **Accepted**: chuyển sang câu 2 trước khi đọc nhãn. |
| 6 | **Important** · `e2e/helpers/attempt-fixture.ts:170-200` | Fixture `Attempt` thiếu `windowClosesAt`/`closesAt` hợp lệ làm vi phạm `exam_window_chk`; nhiều test layout dùng `/attempts/a-1` cũ (mock) nên fail. | **Accepted**: fixture ghi đủ cột mới; sáu test layout dùng `seedAttempt` thật. |
| 7 | **Important** · `src/features/attempts/lib/attempt-service.ts` (`finalizeAttempt`) | Nộp sau hạn có thể ghi `SUBMITTED` thay vì `EXPIRED` và `submittedAt` vượt `expiresAt`, vi phạm `attempt_state_chk`. | **Accepted** (Task 1): `finalizeAttempt` nhận trạng thái cuối; nộp sau hạn ghi `EXPIRED`, `submittedAt = expiresAt`. |
| 8 | **Important** · `scripts/repair-attempt-submitted-at.mjs` | Database cũ có thể có `submittedAt > expiresAt`; migration thêm check sẽ thất bại. | **Accepted** (Task 2): script dry-run/`--apply` idempotent + test + `DEPLOY.md` §6.3. |
| 9 | **Minor** · `e2e/student-attempt.spec.ts:100-110` | Trang offline tự `location.reload()` khi có sự kiện `online`; test bấm nút "Kết nối lại" gây đua với điều hướng. | **Accepted**: bỏ bấm nút, chờ trang app xuất hiện, có fallback reload; kiểm tra thêm bản ghi `AttemptAnswer` trong PostgreSQL. |
| 10 | **Minor** · `e2e/student-attempt.spec.ts:114-121`, `e2e/helpers/attempt-fixture.ts` | Assertion cũ chỉ kiểm tra UI, có thể pass dù đáp án chưa lên server. | **Accepted**: thêm `readSavedOptions()` đọc PostgreSQL. |
| 11 | **Important** · `src/features/attempts/components/AttemptView.tsx:59` | Bộ check sạch báo `react-hooks/refs`: ghi `indexRef.current = index` trong thân render làm ESLint fail (`Cannot update ref during render`), chặn PR. | **Accepted**: chuyển sang `useEffect(() => { indexRef.current = index; }, [index])`; `npm run lint` trả 0 error. |
| 12 | **Minor** · `e2e/shared-layout.spec.ts:3`, `src/features/admin/components/AdminShell.tsx:3`, `src/features/teacher/components/TeacherShell.tsx:3` | Import `loginAsStudent` và `LogoutButton` không còn dùng, sinh cảnh báo `no-unused-vars`. | **Accepted**: xóa ba import thừa. |

## Không đánh giá

- Trang giáo viên/admin: ngoài phạm vi spec này, vẫn dùng dữ liệu mẫu.
- E2E hai tab nộp đồng thời và ca đẩy hàng đợi sau `expiresAt`: đã ghi ở `HANDOVER.md` mục 3.2, chưa làm trong đợt này.
- a11y/axe và Lighthouse: ngoài phạm vi, ghi ở giai đoạn 5.
- `PERFORMANCE.md`: không thêm số mới; mọi ngưỡng giữ nguyên nguồn duy nhất.

## Đối chiếu checklist với bằng chứng

| Tuyên bố | Test hoặc output | Kết quả |
|---|---|---|
| K1: không lộ `isCorrect` trong lúc làm | `e2e/student-attempt.spec.ts` quét `page.content()` và mọi response HTML/JSON | đạt trên production build hiện tại |
| K2: server quyết định hạn, HARD_CLOSE | `attempt-service.integration.test.ts` (fake timer, `expiresAt` bị chặn bởi `windowClosesAt`) | đạt trên `exam_test` |
| K3: chỉ `IN_PROGRESS → SUBMITTED/EXPIRED` | integration test nộp lặp/hết hạn, `updateMany` guard | đạt trên `exam_test` |
| K4: không mất đáp án | E2E offline → reload → online, kiểm tra `AttemptAnswer` trong PostgreSQL | đạt (76 test toàn bộ, chromium + pixel7) |
| K5: snapshot không đổi sau khi sửa câu | integration test sửa đề/câu sau khi bắt đầu | đạt trên `exam_test` |
| K6: xáo trộn ổn định theo seed | unit test shuffle + E2E chọn đáp án theo nhãn, không theo vị trí | đạt |
| K7: all-or-nothing | unit test bảng `score-attempt.test.ts` | đạt |
| K8: phân quyền server-side | `requireRole`/`assertOwn*`, 404 thống nhất, E2E đăng nhập thật | đạt ở mức smoke; chưa có test gọi thẳng Server Action sai quyền cho mọi action |

## Output kiểm chứng

Xem mục `Output kiểm chứng clean-state` bên dưới (được dán nguyên văn sau khi chạy bộ lệnh đầy đủ).

## Giới hạn

- Bằng chứng E2E là chạy local trên Windows với production build; chưa có CI xanh cho nhánh này.
- Chưa chạy axe/Lighthouse.
- Chưa kiểm chứng trang giáo viên/admin sau khi thay đổi dùng chung.
- **Sai lệch quy trình TDD:** test cho K2–K7 được viết trước và quan sát đỏ trong phiên, nhưng các commit `2e7fc9a`, `b676d29`, `5d87a23` gộp test với implementation thay vì có commit đỏ riêng như `AGENTS.md` mục 7 yêu cầu. Không sửa lịch sử nhánh ở bước này; ghi nhận là lỗi quy trình và sẽ tách commit đỏ cho các thay đổi K2–K7 tiếp theo.
- `npm ci` trong bộ check này chạy trên Windows với `core.autocrlf=true`; working tree có nhiễu CRLF, nên chỉ các file thuộc phạm vi được stage.

Link entry AI_LOG: `AI_LOG.md` mục `2026-12-04 - Triển khai luồng học viên thật theo spec`.

## Output kiểm chứng clean-state

Bộ lệnh chạy theo AGENTS.md mục 7/8 từ clean state (`Remove-Item .next`, `npm ci`, sau đó các lệnh kiểm chứng). Runner dùng Node `spawnSync` với `encoding: 'utf8'`, `NO_COLOR='1'`, và nạp biến từ `.env/.env.local` rồi override `DATABASE_URL` theo database phù hợp (`exam_test` cho test, `exam_e2e` cho E2E, `exam_dev` cho db:generate/build).

### npm_ci

~~~text
CMD: npm ci
EXIT: 0
STDOUT:

added 598 packages, and audited 605 packages in 3m

182 packages are looking for funding
  run `npm fund` for details

found 0 vulnerabilities

STDERR:
npm warn deprecated eslint@9.39.5: This version is no longer supported. Please see https://eslint.org/version-support for other options.
~~~

### npm_run_db_generate

~~~text
CMD: npm run db:generate
EXIT: 0
STDOUT:

> test-site@0.1.0 db:generate
> prisma generate


✔ Generated Prisma Client (7.10.1) to .\src\generated\prisma in 373ms


STDERR:
Loaded Prisma config from prisma.config.ts.

Prisma schema loaded from prisma\schema.prisma.
~~~

### npm_run_lint

~~~text
CMD: npm run lint
EXIT: 0
STDOUT:

> test-site@0.1.0 lint
> eslint


D:\thuc tap\test-site\src\features\attempts\actions.ts
  29:3  warning  '_previousState' is assigned a value but never used  @typescript-eslint/no-unused-vars

D:\thuc tap\test-site\src\features\attempts\lib\attempt-time.ts
  14:3  warning  'startedAt' is defined but never used  @typescript-eslint/no-unused-vars

D:\thuc tap\test-site\src\features\shared\components\AppShell.tsx
  71:3  warning  'userName' is defined but never used  @typescript-eslint/no-unused-vars

✖ 3 problems (0 errors, 3 warnings)


STDERR:
~~~

### npm_run_typecheck

~~~text
CMD: npm run typecheck
EXIT: 0
STDOUT:

> test-site@0.1.0 typecheck
> next typegen && tsc --noEmit

Generating route types...
✓ Types generated successfully

STDERR:
~~~

### npm_test

~~~text
CMD: npm test
EXIT: 0
STDOUT:

> test-site@0.1.0 test
> vitest run


 RUN  v5.1.2 D:/thuc tap/test-site


 Test Files  45 passed (45)
      Tests  232 passed (232)
   Start at  13:10:55
   Duration  24.60s (environment 40%, setup 34%, tests 10%, import 9%, transform 5%, worker 1%)

    Isolate  45 workers spawned · ~1.74s startup each (spawn + environment, per file)
             at least ~9.44s faster with isolate: false — reuses workers across files instead of one per file


STDERR:
~~~

### npm_run_format_check

~~~text
CMD: npm run format:check
EXIT: 0
STDOUT:

> test-site@0.1.0 format:check
> prettier --check .

Checking formatting...
All matched files use Prettier code style!

STDERR:
~~~

### npm_run_check_language

~~~text
CMD: npm run check:language
EXIT: 0
STDOUT:

> test-site@0.1.0 check:language
> node scripts/check-language.mjs

All tracked text files use Vietnamese and English letters only.

STDERR:
~~~

### npm_run_build

~~~text
CMD: npm run build
EXIT: 0
STDOUT:

> test-site@0.1.0 build
> next build

▲ Next.js 16.4.6 (Turbopack)
- Environments: .env
✓ Running next.config.ts took 227ms
- Cache Components enabled
- Partial Prefetching enabled

  Creating an optimized production build ...
✓ Compiled successfully in 18.0s
  Running TypeScript ...
  Finished TypeScript in 12.1s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/17) ...
  Generating static pages using 7 workers (4/17) 
  Generating static pages using 7 workers (8/17) 
  Generating static pages using 7 workers (12/17) 
✓ Generating static pages using 7 workers (17/17) in 1865ms
  Finalizing page optimization ...

Route (app)
┌ ○ /
├ ○ /_not-found
├ f /admin/users
├   /admin/users/[userId]
│ └ ◐ /admin/users/[userId]
├ f /api/attempts/[attemptId]/answers
├ f /api/attempts/[attemptId]/clock
├ f /api/health
├   /attempts/[attemptId]
│ └ ◐ /attempts/[attemptId]
├   /attempts/[attemptId]/result
│ └ ◐ /attempts/[attemptId]/result
├ f /exams
├ ○ /login
├ f /results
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


STDERR:
~~~

### npm_run_test_e2e

~~~text
CMD: npm run test:e2e
EXIT: 0
STDOUT:

> test-site@0.1.0 test:e2e
> playwright test


Running 76 tests using 4 workers

  ok  3 [chromium] › e2e\routes.spec.ts:12:3 › /login returns 200 and shows Vietnamese content (7.8s)
  ok  1 [chromium] › e2e\routes.spec.ts:12:3 › /admin/users returns 200 and shows Vietnamese content (14.2s)
  ok  4 [chromium] › e2e\routes.spec.ts:12:3 › /exams returns 200 and shows Vietnamese content (14.5s)
  ok  2 [chromium] › e2e\routes.spec.ts:12:3 › /teacher/questions returns 200 and shows Vietnamese content (14.7s)
  ok  5 [chromium] › e2e\routes.spec.ts:22:1 › /attempts/unknown shows the generic 404 page (8.6s)
  ok  9 [chromium] › e2e\shared-layout.spec.ts:68:1 › /teacher/exams shows matching desktop and mobile rows (8.3s)
  ok  8 [chromium] › e2e\shared-layout.spec.ts:51:1 › /admin/users shows the shared admin navigation (9.9s)
  ok  7 [chromium] › e2e\shared-layout.spec.ts:33:1 › /teacher/questions shows the shared teacher navigation (10.9s)
  ok  6 [chromium] › e2e\shared-layout.spec.ts:5:1 › body dùng Source Sans 3 và heading dùng Lexend (11.1s)
  ok 11 [chromium] › e2e\shared-layout.spec.ts:91:1 › /admin/users?state=error shows the error alert (7.3s)
  ok 10 [chromium] › e2e\shared-layout.spec.ts:79:1 › /admin/users?state=empty shows the empty status (7.4s)
  ok 12 [chromium] › e2e\shared-layout.spec.ts:103:1 › /admin/users?state=empty keeps the query-less nav link active (7.6s)
  ok 13 [chromium] › e2e\shared-layout.spec.ts:115:1 › drawer closes and drops dialog semantics when the viewport reaches lg (8.1s)
  ok 14 [chromium] › e2e\shared-layout.spec.ts:138:1 › drawer link click returns focus to the open button (7.3s)
  ok 17 [chromium] › e2e\shared-layout.spec.ts:271:1 › /attempts/[attemptId]/result shows the locked answer screen (13.8s)
  ok 15 [chromium] › e2e\shared-layout.spec.ts:153:1 › /attempts/[attemptId] navigator keeps answer status without a visual check mark (14.8s)
  ok 16 [chromium] › e2e\shared-layout.spec.ts:181:1 › /attempts/[attemptId] question navigator grid fits at 1000px (14.3s)
  ok 18 [chromium] › e2e\shared-layout.spec.ts:310:1 › /attempts/[attemptId] toggles the review flag on the current question (13.6s)
  ok 19 [chromium] › e2e\shared-layout.spec.ts:338:1 › /attempts/[attemptId] desktop sidebar shows the running timer and progress (10.3s)
  ok 21 [chromium] › e2e\shared-layout.spec.ts:378:1 › /attempts/[attemptId] question sheet works at Pixel 7 width (10.3s)
  ok 20 [chromium] › e2e\shared-layout.spec.ts:411:1 › /admin/users desktop uses a fixed sidebar with an active link (10.4s)
  ok 22 [chromium] › e2e\shared-layout.spec.ts:483:1 › /admin/users mobile drawer opens, closes and restores focus (7.6s)
  ok 24 [chromium] › e2e\shared-layout.spec.ts:555:1 › /admin/users uses one uppercase h1 and a named table section with badges (6.5s)
  ok 25 [chromium] › e2e\shared-layout.spec.ts:592:1 › /teacher/questions uses one uppercase h1 and a named table section with badges (6.5s)
  ok 23 [chromium] › e2e\shared-layout.spec.ts:541:1 › /teacher/exams marks the query link active after client navigation (6.8s)
  ok 26 [chromium] › e2e\shared-layout.spec.ts:622:1 › /teacher/exams?mode=create exposes VR-06 and VR-07 input bounds (5.2s)
  ok 27 [chromium] › e2e\shared-layout.spec.ts:634:1 › /teacher/exams?mode=create keeps the title required (8.3s)
  ok 30 [chromium] › e2e\shared-layout.spec.ts:671:1 › /teacher/exams?mode=create marks both time inputs invalid when one is missing (7.1s)
  ok 29 [chromium] › e2e\shared-layout.spec.ts:657:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (9.0s)
  ok 28 [chromium] › e2e\shared-layout.spec.ts:643:1 › /teacher/exams?mode=create rejects a duration outside 1-480 (9.3s)
  ok 31 [chromium] › e2e\shared-layout.spec.ts:693:1 › /teacher/exams?mode=create rejects closesAt not after opensAt (6.4s)
  ok 34 [chromium] › e2e\shared-layout.spec.ts:738:1 › /teacher/exams?mode=create keeps question checkboxes centered and unshrunk (6.3s)
  ok 33 [chromium] › e2e\shared-layout.spec.ts:723:1 › /admin/users switches between mobile cards and desktop table at md (7.1s)
  ok 32 [chromium] › e2e\shared-layout.spec.ts:706:1 › /teacher/exams?mode=create accepts a past opensAt with a later closesAt (7.1s)
  ok 36 [chromium] › e2e\student-attempt.spec.ts:52:1 › tải lại trang giữ nguyên đáp án đã lưu (14.1s)
  ok 38 [chromium] › e2e\student-attempt.spec.ts:125:1 › hết giờ thì chuyển sang trang kết quả (14.3s)
  ok 35 [chromium] › e2e\student-attempt.spec.ts:9:1 › học viên bắt đầu, trả lời, nộp bài và thấy kết quả thật (16.8s)
  ok 41 [pixel7] › e2e\routes.spec.ts:12:3 › /login returns 200 and shows Vietnamese content (3.3s)
  ok 40 [pixel7] › e2e\routes.spec.ts:12:3 › /teacher/questions returns 200 and shows Vietnamese content (6.1s)
  ok 39 [pixel7] › e2e\routes.spec.ts:12:3 › /exams returns 200 and shows Vietnamese content (6.7s)
  ok 42 [pixel7] › e2e\routes.spec.ts:12:3 › /admin/users returns 200 and shows Vietnamese content (4.2s)
  ok 43 [pixel7] › e2e\routes.spec.ts:22:1 › /attempts/unknown shows the generic 404 page (7.3s)
  ok 44 [pixel7] › e2e\shared-layout.spec.ts:5:1 › body dùng Source Sans 3 và heading dùng Lexend (7.1s)
  ok 45 [pixel7] › e2e\shared-layout.spec.ts:33:1 › /teacher/questions shows the shared teacher navigation (6.1s)
  ok 37 [chromium] › e2e\student-attempt.spec.ts:71:1 › đáp án chọn ngoại tuyến được đẩy lên khi có mạng lại (33.2s)
  ok 47 [pixel7] › e2e\shared-layout.spec.ts:68:1 › /teacher/exams shows matching desktop and mobile rows (6.9s)
  ok 48 [pixel7] › e2e\shared-layout.spec.ts:79:1 › /admin/users?state=empty shows the empty status (7.0s)
  ok 46 [pixel7] › e2e\shared-layout.spec.ts:51:1 › /admin/users shows the shared admin navigation (7.3s)
  ok 49 [pixel7] › e2e\shared-layout.spec.ts:91:1 › /admin/users?state=error shows the error alert (4.1s)
  ok 53 [pixel7] › e2e\shared-layout.spec.ts:153:1 › /attempts/[attemptId] navigator keeps answer status without a visual check mark (6.5s)
  ok 50 [pixel7] › e2e\shared-layout.spec.ts:103:1 › /admin/users?state=empty keeps the query-less nav link active (8.3s)
  ok 51 [pixel7] › e2e\shared-layout.spec.ts:115:1 › drawer closes and drops dialog semantics when the viewport reaches lg (8.2s)
  ok 52 [pixel7] › e2e\shared-layout.spec.ts:138:1 › drawer link click returns focus to the open button (8.1s)
  ok 54 [pixel7] › e2e\shared-layout.spec.ts:181:1 › /attempts/[attemptId] question navigator grid fits at 1000px (4.8s)
  ok 57 [pixel7] › e2e\shared-layout.spec.ts:338:1 › /attempts/[attemptId] desktop sidebar shows the running timer and progress (8.5s)
  ok 56 [pixel7] › e2e\shared-layout.spec.ts:310:1 › /attempts/[attemptId] toggles the review flag on the current question (8.6s)
  ok 55 [pixel7] › e2e\shared-layout.spec.ts:271:1 › /attempts/[attemptId]/result shows the locked answer screen (8.9s)
  ok 58 [pixel7] › e2e\shared-layout.spec.ts:378:1 › /attempts/[attemptId] question sheet works at Pixel 7 width (6.9s)
  ok 59 [pixel7] › e2e\shared-layout.spec.ts:411:1 › /admin/users desktop uses a fixed sidebar with an active link (6.5s)
  ok 61 [pixel7] › e2e\shared-layout.spec.ts:541:1 › /teacher/exams marks the query link active after client navigation (6.8s)
  ok 60 [pixel7] › e2e\shared-layout.spec.ts:483:1 › /admin/users mobile drawer opens, closes and restores focus (7.6s)
  ok 62 [pixel7] › e2e\shared-layout.spec.ts:555:1 › /admin/users uses one uppercase h1 and a named table section with badges (6.1s)
  ok 63 [pixel7] › e2e\shared-layout.spec.ts:592:1 › /teacher/questions uses one uppercase h1 and a named table section with badges (6.0s)
  ok 64 [pixel7] › e2e\shared-layout.spec.ts:622:1 › /teacher/exams?mode=create exposes VR-06 and VR-07 input bounds (5.4s)
  ok 65 [pixel7] › e2e\shared-layout.spec.ts:634:1 › /teacher/exams?mode=create keeps the title required (5.0s)
  ok 66 [pixel7] › e2e\shared-layout.spec.ts:643:1 › /teacher/exams?mode=create rejects a duration outside 1-480 (6.6s)
  ok 69 [pixel7] › e2e\shared-layout.spec.ts:693:1 › /teacher/exams?mode=create rejects closesAt not after opensAt (5.9s)
  ok 68 [pixel7] › e2e\shared-layout.spec.ts:671:1 › /teacher/exams?mode=create marks both time inputs invalid when one is missing (7.2s)
  ok 67 [pixel7] › e2e\shared-layout.spec.ts:657:1 › /teacher/exams?mode=create rejects attempts outside 1-10 (7.3s)
  ok 70 [pixel7] › e2e\shared-layout.spec.ts:706:1 › /teacher/exams?mode=create accepts a past opensAt with a later closesAt (5.6s)
  ok 71 [pixel7] › e2e\shared-layout.spec.ts:723:1 › /admin/users switches between mobile cards and desktop table at md (5.3s)
  ok 72 [pixel7] › e2e\shared-layout.spec.ts:738:1 › /teacher/exams?mode=create keeps question checkboxes centered and unshrunk (4.9s)
  ok 74 [pixel7] › e2e\student-attempt.spec.ts:52:1 › tải lại trang giữ nguyên đáp án đã lưu (8.0s)
  ok 73 [pixel7] › e2e\student-attempt.spec.ts:9:1 › học viên bắt đầu, trả lời, nộp bài và thấy kết quả thật (9.8s)
  ok 76 [pixel7] › e2e\student-attempt.spec.ts:125:1 › hết giờ thì chuyển sang trang kết quả (7.1s)
  ok 75 [pixel7] › e2e\student-attempt.spec.ts:71:1 › đáp án chọn ngoại tuyến được đẩy lên khi có mạng lại (8.0s)

  76 passed (2.9m)

STDERR:
[WebServer] (node:15544) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
[WebServer] (Use `node --trace-warnings ...` to show where the warning was created)
(node:9156) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:10792) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:1984) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:6132) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:5684) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:876) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:8872) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:1832) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
~~~

