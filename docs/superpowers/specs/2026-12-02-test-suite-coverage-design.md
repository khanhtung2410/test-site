# Thiết kế: bộ test đầy đủ cho code hiện có (unit, integration, workflow)

> **Trạng thái:** Chờ chủ dự án duyệt
> **Ngày:** 2026-12-02
> **Liên quan:** [`../plans/`](../plans/), [`docs/CONTRIBUTING.md`](../../CONTRIBUTING.md) mục 2.6, [`docs/REQUIREMENTS.md`](../../REQUIREMENTS.md) mục 5–6, [`docs/HANDOVER.md`](../../HANDOVER.md), [`AGENTS.md`](../../../AGENTS.md).
> **Phạm vi đã chốt với chủ dự án:** phương án C — hybrid: tách logic thuần để unit test, thêm jsdom + Testing Library cho component tương tác, integration trên PostgreSQL thật, workflow bằng Playwright.

## 1. Ý định và lý do

Repo đã có 12 file Vitest và 2 file Playwright nhưng phần lớn chỉ chạm bề mặt: constants, schema-vs-constants, seed safety, `/api/health`, DTO type, class token, 3/25 component và 4 route smoke. Toàn bộ hành vi người dùng thật (chọn đáp án, lưu/chưa lưu, nộp bài, khóa tài khoản, tạo đề, lọc câu hỏi) không có test nào; 22 component và 12 route chưa được kiểm.

Đồng thời nhánh `feature/full-mvp-workflows` đang đỏ: `src/features/scoring/score-attempt.test.ts` và `src/features/attempts/lib/shuffle.test.ts` import hai module chưa tồn tại. Lỗi này không chỉ làm hai file đỏ — nó làm job `test` của CI đỏ, chặn mọi PR, và làm `HANDOVER.md` khai K6/K7 đã có test trong khi implementation không có.

Mục tiêu của việc này là biến "code hiện có" thành thứ kiểm chứng được ở ba tầng, đồng thời ghi lại trung thực chỗ nào chưa làm được (K2, K4, K8) thay vì viết test giả xanh.

## 2. Mục tiêu

- Mọi hàm export hiện có (constants, mocks, seed safety, format, health route, script ngôn ngữ) có unit test.
- Logic đang nằm trong component (`remainingSeconds`, `clock`, `isActive`, `canStart`, validate đề, lọc câu hỏi, toggle đáp án, thống kê kết quả) được tách thành module thuần và có unit test bảng.
- Component tương tác có test hành vi thật bằng jsdom + Testing Library: `AttemptView`, `Timer`, `ModalDialog`, `AppShell`, `UsersTable`, `QuestionBank`, `ExamCreateForm`.
- Integration trên PostgreSQL thật: unique/index/cascade/restrict của K3/K5, upsert đáp án, seed idempotent, health route up/down.
- Workflow Playwright: luồng học viên, giáo viên, admin, 404 không phân biệt lý do, bàn phím.
- `npm test`, `npm run test:e2e`, `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm run build` xanh từ trạng thái sạch; output kèm `EXIT=`.

## 3. Không nằm trong phạm vi (non-goals)

- Không làm authentication, session, `requireRole`, Server Action, Zod schema. K8 chỉ được kiểm ở mức "404 không lộ lý do" và "chưa có route nào đọc DB".
- Không nối trang vào Prisma; mock giữ nguyên.
- Không implement K4 (IndexedDB, hàng đợi offline) và không implement K2 (server quyết định hạn). Các hành vi này được ghi bằng `test.fixme` kèm lý do và link tới `HANDOVER.md`, không được đánh dấu là đã pass.
- Không implement lưu điểm, nộp bài, bắt đầu lượt; chưa có gì để integration ở tầng action.
- Không làm axe/Lighthouse (Giai đoạn 5), không đổi thiết kế hình ảnh, không đổi text hiển thị.
- Không sửa `docs/PERFORMANCE.md`; mọi số hiệu năng vẫn ở đó.

**Anti-goals:**

- Test chỉ khẳng định class CSS hoặc snapshot toàn trang — sẽ đỏ mỗi lần đổi style mà không bắt được lỗi hành vi.
- Test pass dù đã xóa tính năng (ví dụ chỉ assert một chữ có sẵn trong mock).
- Đánh dấu K2/K4 là "đã cover" khi chỉ kiểm nhánh UI hiện có.
- Mock database cho test unique/cascade; `CONTRIBUTING.md` cấm.

## 4. Ràng buộc

- Node 22, Next 16.4.6, React 19.3.1, Vitest 5.1.2, Playwright 1.65. Repo CommonJS; `vitest.config.ts` dùng `module.exports`.
- Vitest hiện chỉ include `src/**/*.test.ts` và `prisma/**/*.test.ts`, environment `node`. Test component cần `.test.tsx` và jsdom.
- PostgreSQL 17 chạy local; ba database `exam_dev`, `exam_test`, `exam_e2e`; không dùng `prisma migrate reset`, không `--force-reset`.
- `prisma/seed.ts` đọc `DATABASE_URL` và tự chặn nếu không phải database local được duyệt.
- CI `test` job hiện không có service PostgreSQL; `e2e` job chạy `npm run start` trên artifact `.next` đã build.
- `AGENTS.md`: TDD bắt buộc K2–K7 với commit đỏ riêng; chỉ chữ Việt/Anh; mọi kết luận phải có output; PR body dán nguyên văn output.
- Ngân sách khoảng 12 PR cho cả dự án: việc này gộp vào **một** PR.

## 5. Phương án đã cân nhắc

| Phương án | Đánh giá |
|---|---|
| A. Chỉ node, tách logic thuần, không thêm dependency | Rẻ, nhanh, khớp cấu hình hiện tại; nhưng phải refactor ~8 component và không chứng minh component gọi đúng helper. |
| B. Thêm jsdom + Testing Library, test component tại chỗ | Không đụng code sản phẩm, kiểm hành vi thật; nhưng logic thuần bị chôn trong component, test phụ thuộc markup, chậm hơn. |
| **C. Hybrid (đã chọn)** | Tách logic thuần để test nhanh và chính xác, dùng jsdom cho 7 component tương tác, integration trên DB thật, workflow Playwright. Nhiều mảnh hơn A/B nhưng phủ đúng chỗ. |

Fallback đã định trước: nếu `@testing-library/react` không chạy được với React 19 + Vitest 5 trong 30 phút đầu, dùng `react-dom/client` + `act` trực tiếp và ghi lý do; không đổi sang enzyme hay snapshot.

## 6. Thiết kế

### 6.1. Nhánh, commit và TDD

- Nhánh `test/full-coverage-suite` từ `origin/main` (không stack lên `feature/full-mvp-workflows`).
- Commit 1 (đỏ): đưa lại hai file test của `29194ee` (`score-attempt.test.ts`, `shuffle.test.ts`) và chạy `npm test`, lưu output `EXIT=1` vào PR.
- Commit 2 (xanh): `score-attempt.ts` và `shuffle.ts` tối thiểu cho test xanh.
- K3/K5 là **characterization test**: các ràng buộc đã có trong migration `20261201034417_init` nên test xanh ngay lần đầu, không có commit đỏ. Ghi rõ trong PR và `AI_LOG.md` rằng luật "đỏ trước implementation" không áp dụng vì PR này không có implementation cho K3/K5; K2/K4 vẫn là `test.fixme`.
- Commit 3–6: unit, component, integration, workflow.
- Commit 7: tài liệu (`HANDOVER.md`, `AI_LOG.md`, review file).
- Nhánh cũ `feature/full-mvp-workflows` giữ nguyên; sau khi PR này merge, nội dung hai file test đã nằm trên `main` nên có thể xóa nhánh đó ở việc khác.

### 6.2. Module thuần mới (unit)

| File | Hàm | Ghi chú |
|---|---|---|
| `src/features/scoring/score-attempt.ts` | `scoreAttempt(questions, answers)` | K7: đúng hết mới có điểm, không trừ điểm; trả `score`, `maxScore`, `perQuestion`. |
| `src/features/attempts/lib/shuffle.ts` | `shuffle(values, seed, salt)` | K6: Fisher–Yates với PRNG seed+`salt`; không mutate input; cùng seed+salt cùng thứ tự. |
| `src/features/attempts/lib/timer.ts` | `remainingSeconds`, `clock`, `timerMilestone` | Tách từ `Timer.tsx`; `state === 'near'` giữ 300 giây như hiện tại. |
| `src/features/attempts/lib/answer-state.ts` | `toggleSelection`, `answeredIndexes`, `unansweredNumbers` | Tách thuần, **không đổi hành vi**: `answeredIndexes` 0-based cho `QuestionNavigator`, `unansweredNumbers` 1-based cho `SubmitDialog`. Test khóa cả hai quy ước để không ai đổi nhầm. |
| `src/features/attempts/lib/result.ts` | `deriveResultStats(result)` | Tính `correct`/`wrong` từ `breakdown` thay cho `mockResultStats` hard-code. |
| `src/features/shared/lib/format.ts` | `formatSubmittedAt(value)` | Một nguồn duy nhất, UTC, pad 2 chữ số; xử lý ngày không hợp lệ. |
| `src/features/shared/lib/nav.ts` | `isActiveHref(pathname, search, href, items)` | Tách từ `AppShell.isActive`, giữ luật "query chính xác thắng link không query". |
| `src/features/shared/lib/exam-card.ts` | `canStartExam`, `attemptsBadge` | Tách từ `ExamCard`. |
| `src/features/teacher/lib/exam-form.ts` | `validateExamDraft`, `sumPoints` | VR-06, VR-07, VR-08; thêm VR-09 "phải chọn ít nhất 1 câu" (FR-10 nói đề không có câu bị từ chối — hiện thiếu). |
| `src/features/teacher/lib/question-filter.ts` | `collectTags`, `filterQuestions`, `questionStatus` | Tách từ `QuestionBank`; giữ `includes` sau `trim` như hiện tại. |

Test unit mới đi kèm mỗi file; các test cũ được mở rộng, không viết lại.

### 6.3. Unit test cho phần đã có

- `roles.test.ts`, `statuses.test.ts`: thêm nhánh còn thiếu (mọi role, `getExamStatusConfig(false)`, `getQuestionStatusConfig(true)`, guard với số/object).
- `exams.test.ts`: `getMockExam` tìm thấy, giữ nguyên tham chiếu, dữ liệu thoả `questionCount`/`status`.
- Test mới cho `teacher-exams.ts`, `questions.ts`, `users.ts`, `attempts.ts`, `results.ts`, `session.ts`: accessor, alias `e-2`→`a-2` và `e-3`→`a-3` trong `getMockResult` (riêng `e-1` không có alias; trang kết quả gọi `getMockResult(attempt.id)` nên không cần), `state=empty|error` trả rỗng, và bất biến dữ liệu mock (SINGLE đúng 1 đáp án đúng, MULTI ≥ 1, 2–6 đáp án, điểm 1–100, 0–5 tag).
- `seed-safety.test.ts`: thêm `http:`, `::1`, host viết hoa, path có dấu `/` cuối.
- `scripts/check-language.mjs`: unit test `findDisallowedLetters` với chữ Hán, Cyrillic, mojibake, tiếng Việt hợp lệ; trả theo thứ tự xuất hiện, không trùng.
- `ui.test.ts`: bỏ khẳng định "đúng 10 export" (nó làm mọi token mới phá test không liên quan), thay bằng "mọi export là chuỗi" + danh sách export bắt buộc.
- `schema.test.ts`: giữ đếm 12 model nhưng thêm danh sách tên model kỳ vọng để lỗi đọc được.

### 6.4. Component test (jsdom + Testing Library)

Dependency mới (devDependencies): `jsdom`, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`. `vitest.config.ts` đổi include thành `src/**/*.test.ts(x)` và `prisma/**/*.test.ts`; file component đặt `// @vitest-environment jsdom` ở đầu, không đổi environment toàn cục.

Mock dùng chung trong `src/test/setup-dom.ts`: `next/navigation` (`useRouter`, `usePathname`, `useSearchParams`), `window.matchMedia`, `scrollTo`.

| Component | Hành vi kiểm |
|---|---|
| `AttemptView` | chọn 1 đáp án thay đáp án cũ; nhiều đáp án bật/tắt; `?state=offline` → "Chưa lưu" sau khi chọn, "Thử lại" → "Đã lưu"; dialog nộp hiện đúng số câu chưa trả lời và danh sách số câu; nút trước/sau disabled ở biên; đánh dấu cập nhật cả nút và navigator; `?state=expired` hiện alertdialog và "Xem kết quả" điều hướng. |
| `Timer` | fake timer trừ 1 giây; mốc 5 phút/1 phút vào `role=status`; không âm; ngày sai → `00:00:00`. |
| `ModalDialog` | focus phần tử đầu; Tab/Shift+Tab quấn vòng; Escape gọi `onDismiss`; trả focus về phần tử trước khi mở. |
| `AppShell` | mở drawer → `role=dialog`, `aria-modal`, focus link đầu; Escape đóng và trả focus; media query `min-width: 1024px` đóng; link active theo query (`?mode=create`). |
| `UsersTable` | khóa/mở khóa đổi badge + toast; tạo tài khoản thêm dòng, reset form, đóng form; `view=empty|error` không render bảng. |
| `QuestionBank` | tìm theo text; lọc tag; lưu trữ ẩn trạng thái thành "Đã lưu trữ"; danh sách tag sắp xếp; `view=empty|error`. |
| `ExamCreateForm` | biên 1/480 và 1/10; số không nguyên; thiếu giờ; `closesAt <= opensAt`; chọn câu cộng điểm đúng; chưa chọn câu → lỗi VR-09; thành công hiện thông điệp. |

Component thuần còn lại (`DataTable`, `ExamCard`, `QuestionNavigator`, `QuestionOptions`, `ResultTable`, `ResultSummary`, `LockedResultScreen`, `StudentHeader`, `RoleSwitch`, `AdminShell`, `TeacherShell`, `ExamTable`, `QuestionDetail`, `AttemptHeader`, `SubmitDialog`) kiểm bằng `renderToStaticMarkup` trong môi trường node, giữ đúng kiểu test hiện có. Sáu component cuối cũng được phủ gián tiếp qua `AttemptView`/`AppShell`; test trực tiếp để khẳng định "22 component đã có test" là đúng sự thật.

### 6.5. Integration (PostgreSQL thật)

File `prisma/schema.integration.test.ts`, `prisma/seed.integration.test.ts`, `src/app/api/health/route.integration.test.ts`.

- Guard: `DATABASE_URL` phải trỏ `exam_test`. Khi biến vắng mặt hoặc trỏ database khác: **skip** với thông điệp rõ trên máy dev, **fail** khi `process.env.CI` (CI luôn có service). Không bao giờ chạm `exam_dev`/`exam_e2e`.
- Bằng chứng local cho K3/K5 dùng lệnh tường minh `DATABASE_URL=postgresql://postgres:postgres@localhost:5432/exam_test npm test`, để PR có output thật chứ không chỉ "skip".
- `beforeEach` xóa dữ liệu theo thứ tự FK (answers → options → attempt questions → attempts → exam questions → exams → question tags → options → questions → tags → users) trong transaction hoặc `deleteMany`.
- Ca kiểm:
  - `@@unique([examId, studentId, attemptNumber])` từ chối bản ghi trùng.
  - `@@unique([examId, sortOrder])` từ chối trùng thứ tự câu trong đề.
  - `@@unique([attemptId, attemptQuestionId])` + `upsert` hai lần cho một đáp án → 1 hàng, giá trị mới nhất (K4 ở tầng dữ liệu).
  - `onDelete: Cascade` từ `Attempt` xóa sạch question/option/answer của lượt.
  - `onDelete: Restrict` từ `Question` đang được `ExamQuestion` tham chiếu bị chặn.
  - K5: sửa `QuestionOption.isCorrect` và `Question.text` sau khi đã tạo `AttemptQuestion`/`AttemptOption` không đổi bản chụp; `scoreAttempt` trên bản chụp cho điểm cũ.
  - Seed: chạy `prisma/seed.ts` hai lần qua subprocess với `DATABASE_URL=.../exam_test`, đếm bảng bằng nhau; `assertSafeSeedDatabase` chặn `exam_dev`? (không, `exam_dev` được phép — chỉ chặn ngoài local/không duyệt).
  - Health route: DB thật → 200 `{status:'ok',db:'up'}`; `DATABASE_URL` trỏ cổng đóng → 503 `{status:'error',db:'down'}`.
- CI: thêm service `postgres:17` cho job `test`, `POSTGRES_DB=exam_test`, healthcheck; thêm bước `npm run db:migrate:deploy` trước `npm test`. Integration test tự skip kèm lý do khi không có `DATABASE_URL` (máy dev chưa cấu hình), nhưng CI luôn có.

### 6.6. Workflow (Playwright)

Thêm vào `e2e/` (giữ hai file cũ):

- `student-journey.spec.ts`: `/login` → submit → `/exams` → "Làm bài" → chọn đáp án 2 câu → đánh dấu → mở dialog nộp (đếm đúng) → nộp → trang kết quả hiện điểm và bảng chi tiết.
- `student-edge-states.spec.ts`: `?state=offline` hiện banner và đổi "Đã lưu" → "Chưa lưu"; `?state=expired` hiện alertdialog; `?state=near` hiện "Sắp hết giờ"; `test.fixme` cho "đáp án bị khóa sau dialog hết giờ" và "đáp án còn sau reload khi offline" (K2/K4 chưa có).
- `teacher-journey.spec.ts`: tìm câu hỏi, lọc tag, lưu trữ; tạo đề hợp lệ (chọn câu, giờ hợp lệ) → thông điệp; chi tiết đề; trang kết quả theo đề; id lạ → 404.
- `admin-journey.spec.ts`: tạo tài khoản, khóa/mở khóa, chi tiết tài khoản, id lạ → 404.
- `not-found.spec.ts`: `/attempts/unknown`, `/teacher/exams/unknown`, `/teacher/questions/unknown`, `/admin/users/unknown` trả cùng một trang 404, không chứa chữ gợi ý vai trò.
- `keyboard.spec.ts`: làm và nộp một lượt chỉ bằng `Tab`/`Space`/`Enter` (NFR-08).
- `playwright.config.ts`: thêm `webServer.command` dùng build có sẵn; nếu `.next` thiếu, in hướng dẫn `npm run build` thay vì lỗi kết nối khó hiểu.

### 6.7. Sửa lỗi kèm test

Hai lỗi đã tìm thấy, sửa bằng test trước:

1. `ResultSummary` hiển thị cùng một `mockResultStats` (8 câu đúng, 38:12) cho mọi lượt: a-2 được 4/5 nhưng vẫn hiện 8 câu đúng, a-3 có 9 dòng breakdown vẫn hiện 38:12. Sửa: `mockResultStats` thành map theo `attemptId` (`{ correct, wrong, duration }`), truyền qua prop; a-1 giữ nguyên 8/2 và 38:12 để khớp mockup D3, a-2 và a-3 có số riêng khớp `score`/`maxScore`. Không đổi `Result` DTO, không đổi text hiển thị.
2. `formatSubmittedAt` lặp ở `ResultSummary` và `LockedResultScreen`. Sửa: một nguồn ở `shared/lib/format.ts`, test khóa định dạng UTC `HH:mm, DD/MM/YYYY` và ngày không hợp lệ.

Quy ước 0-based của `answered` (cho navigator) và 1-based của `unanswered` (cho dialog) là **đúng theo từng consumer**, không phải lỗi. Việc tách helper chỉ đổi tên cho rõ, không đổi hành vi, không ghi "đã sửa bug".

Không sửa K2/K4/K8 trong PR này; chỉ ghi nhận bằng `test.fixme` + mục tồn đọng.

### 6.8. K1 — chặn rò đáp án

Thêm `e2e/k1-answer-leak.spec.ts`: mở `/attempts/a-1` và `/attempts/a-1/result`, gom toàn bộ HTML và mọi response mạng, khẳng định không chứa `isCorrect`, `correctOptionIds`, `correctAnswer` hay nhãn đáp án đúng. Test này hiện chỉ chứng minh mock không mang đáp án đúng; khi có attempt API nó trở thành chốt K1 thật. Ghi rõ giới hạn này trong `HANDOVER.md` và PR, không tuyên bố K1 đã được bảo đảm đầy đủ.

### 6.9. Bằng chứng và tài liệu

- Chạy từ trạng thái sạch: `npm ci`, `npm run db:generate`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run format:check`, `npm run check:language`, `npm run build`, `npm run test:e2e`.
- Thu output bằng Node `spawnSync` UTF-8 (`NO_COLOR=1`), dán nguyên văn kèm `EXIT=` vào PR body.
- Cập nhật `docs/HANDOVER.md` mục "Test tối thiểu" thành bảng ba tầng và thêm mục tồn đọng K2/K4; thêm entry `AI_LOG.md`; review file `docs/reviews/2026-12-02-superpowers.md` nếu có phát hiện.

## 7. Quyết định của tôi (người viết thiết kế)

- Nhánh mới từ `origin/main`, không stack lên `feature/full-mvp-workflows`; hai file test đỏ được đưa lại nguyên nội dung.
- Thêm 4 devDependency và đổi include của Vitest sang `.test.ts(x)`; jsdom theo từng file, không đổi mặc định.
- Integration skip khi thiếu `DATABASE_URL` hoặc sai database trên máy dev, fail khi `CI`; bằng chứng local chạy lệnh tường minh với `exam_test`.
- K3/K5 là characterization test, không có commit đỏ; lý do được ghi trong PR và `AI_LOG.md`.
- Sửa 2 lỗi ở mục 6.7 trong cùng PR vì test mới sẽ khóa hành vi sai nếu không sửa; không gọi việc tách helper là sửa bug.
- Thêm scan K1 (mục 6.8) nhưng ghi rõ giới hạn khi chưa có attempt API.
- `test.fixme` cho K2/K4 thay vì viết test xanh giả.

## 8. Việc còn lại cho người lập kế hoạch

- Chia commit theo mục 6.1, ước lượng thời gian chạy từng tầng.
- Chọn tên file test cụ thể cho từng mục 6.2–6.6 nếu cần khác bảng.
- Quyết định thứ tự chạy: unit → component → integration → workflow, mỗi tầng phải xanh trước khi sang tầng sau.
- Xác định cách seed database test trong CI (service container + `db:migrate:deploy`) và cách dọn dữ liệu giữa các test.
