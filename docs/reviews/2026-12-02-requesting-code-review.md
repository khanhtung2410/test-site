# Code review — mã hiện tại trên `main` sau PR #25 (2026-12-02)

- **Skill:** requesting-code-review
- **Phạm vi:** toàn bộ mã hiện tại tại `origin/main` (squash merge PR #25), đối chiếu `SPEC.md`, `REQUIREMENTS.md`, `ARCHITECTURE.md`, `ERD.md`, `PERMISSIONS.md`, `SECURITY.md`, `AGENTS.md` (K1–K8).
- **Base:** `3c61f8522c9b77912cf098e618b74ac1a488128e` | **Head:** `d87aa955454bec018a564843e75be743c2dd1e79`
- **Prompt nguyên văn:** xem `AI_LOG.md` mục `2026-12-02 — Đồng bộ main, dọn tài liệu và review mã hiện tại`.

## Phương pháp

- Load skill `requesting-code-review`; dispatch một reviewer độc lập (`general`, read-only) đọc diff `3c61f85..d87aa95` và cây hiện tại.
- Controller tự đọc lại source thật trước khi chấp nhận finding: `src/app/(admin)/admin/layout.tsx`, `src/app/(teacher)/teacher/layout.tsx`, `src/app/(student)/layout.tsx`, `src/features/admin/components/AdminShell.tsx`, `src/features/teacher/components/TeacherShell.tsx`, `src/features/auth/session.ts`, `src/features/attempts/queries.ts:151-196`, `src/app/(auth)/login/page.tsx`, `prisma/migrations/`.
- Kiểm tra dependency thật bằng `npm ls zod --depth=0` (trước khi sửa: rỗng) và `npm ls zod`.
- Chạy lại toàn bộ check set từ trạng thái sạch bằng Node `spawnSync` UTF-8, `NO_COLOR=1`, sau khi xóa `.next` và `npm ci`; output đầy đủ ở mục cuối.

## Phát hiện và quyết định

| # | Mức độ · file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|---|---|---|
| C1 | Critical · `src/app/(admin)/admin/layout.tsx:4`, `src/app/(teacher)/teacher/layout.tsx:4` | Không gọi `requireRole`. `GET /admin/users` hoặc `/teacher/questions` khi chưa đăng nhập trả 200; `e2e/routes.spec.ts:7-8` còn kỳ vọng 200. `RoleSwitch` mở cả ba vai trò. K8 chưa đạt. | **Accepted** — sửa trong nhánh follow-up `fix/role-workflow-ui-wiring` (thêm `requireRole`, bỏ `RoleSwitch` khỏi shell production, cập nhật E2E). |
| C2 | Critical · `src/app/(student)/exams/page.tsx:27,38`, `src/features/attempts/components/AttemptView.tsx:30` | Trang đề dùng `getMockExams`, nút mở `/attempts/${exam.id}` thay vì gọi `startAttemptAction`; `AttemptView` dùng `getMockAttempt`, giữ đáp án trong `useState`, không gọi `saveAnswerAction`/`submitAttemptAction`. Không thể làm đề thật; K2–K4 chưa đạt. | **Accepted** — sửa trong nhánh follow-up `fix/role-workflow-ui-wiring` (nối query/action thật + integration test PostgreSQL start → save → submit). |
| C3 | Critical · `src/app/layout.tsx:12`, `src/features/attempts/lib/offline-answers.ts:71,83,157` | `ServiceWorkerRegistration` và `AttemptQueueCleanup` có code nhưng không được mount; queue IndexedDB không được gọi từ UI. Reload/mất mạng mất đáp án; K4 chưa đạt. | **Accepted** — sửa trong nhánh follow-up `fix/role-workflow-ui-wiring` (mount SW, cache attempt, flush queue, E2E offline). |
| C4 | Critical · `src/features/teacher/components/ExamCreateForm.tsx:51`, `src/app/(admin)/admin/users/page.tsx:2`, `src/app/(admin)/admin/users/[userId]/page.tsx:3` | Giáo viên tạo đề chỉ in "Đã tạo đề thi (mô phỏng)"; admin dùng mock users, `UserActions` không được mount. Luồng vai trò chưa giao được. | **Accepted** — sửa trong nhánh follow-up `fix/role-workflow-ui-wiring`. |
| I1 | Important · `src/features/shared/components/StudentHeader.tsx:11,33` | Header mặc định `mockUser.name`; nút "Kết quả" luôn disabled; trang đề hard-code "Xin chào, An". Người dùng thấy sai danh tính, không vào được `/results` thật. | **Accepted** — sửa trong nhánh follow-up `fix/role-workflow-ui-wiring`. |
| I2 | Important · `src/app/(student)/attempts/[attemptId]/result/page.tsx:5`, `src/features/shared/domain/types.ts:43` | Trang kết quả đọc mock; DTO `Result` chưa có trường đáp án đúng dù query đã tính `breakdown.correctAnswers`. FR-26 là Should nhưng phần nối UI còn thiếu. | **Accepted** — sửa trong nhánh follow-up `fix/role-workflow-ui-wiring`, gộp với C2. |
| I3 | Important · `src/features/attempts/lib/attempt-time.ts:5`, `src/features/attempts/queries.ts:160` | `canReviewAttempt` dùng `exam.closesAt` hiện tại, không dùng snapshot; sửa `closesAt` sau khi nộp có thể đổi thời điểm mở đáp án. | **Rejected** — design `docs/superpowers/specs/2026-12-01-role-workflows-design.md:31` chỉ snapshot `allowReview`; `closesAt` sống là cổng mở đáp án theo D-11/FR-26, không đổi điểm hay snapshot câu hỏi nên không vi phạm K5. D-19 vẫn chờ mentor xác nhận. |
| I4 | Important · `src/features/auth/components/LogoutButton.tsx:8` | `LogoutButton` không được import ở đâu; không có cách đăng xuất và không chạy `clearAllQueuedAnswers` khi logout. | **Accepted** — sửa trong nhánh follow-up `fix/role-workflow-ui-wiring`. |
| I5 | Important · `src/features/attempts/actions.ts:94-102` | Khi gặp `P2034`, code tìm attempt `IN_PROGRESS` rồi rethrow nếu không có; `P2034` không đồng nghĩa đã có attempt khác, nên có thể trả 500. | **Accepted** — sửa trong nhánh follow-up `fix/role-workflow-ui-wiring` (retry có giới hạn + test song song PostgreSQL). |
| I6 | Important · `src/features/auth/session.ts:5`, `src/features/shared/validation.ts:1`, `package.json:34-45` | Hai file runtime import `zod`, nhưng `zod` chỉ có mặt gián tiếp qua `eslint-config-next` (devDependency). `npm ci --omit=dev` sẽ thiếu package. | **Accepted** — sửa trong nhánh này: thêm `"zod": "4.6.7"` vào `dependencies`; `npm ls zod --depth=0` sau sửa hiển thị dependency trực tiếp. |
| M1 | Minor · `src/features/attempts/queries.ts:163` | `questionId` được gán bằng `question.text`; dùng làm React key và nhãn nên có thể trùng key và sai ngữ nghĩa. | **Accepted** — sửa trong nhánh follow-up `fix/role-workflow-ui-wiring` (tách `questionId`, `questionText`, `correctAnswers`). |
| M2 | Minor · `src/features/attempts/lib/attempt-service.ts:43` | Lượt quá hạn được ghi `submittedAt = now`, nên thời lượng hiển thị dài hơn thực tế. | **Accepted** — sửa trong nhánh follow-up `fix/role-workflow-ui-wiring` (lưu thời điểm hết hạn hoặc tính theo `expiresAt`). |
| M3 | Minor · `prisma/seed.ts:25,37,49` | `upsert` với `update: {}` không làm mới mật khẩu/vai trò của user demo khi seed lại. | **Accepted** — sửa trong nhánh follow-up `fix/role-workflow-ui-wiring`. |
| M4 | Minor · `docs/HANDOVER.md:4`, `docs/SECURITY.md:3`, `docs/ARCHITECTURE.md:3,13,263`, `docs/SPEC.md:3`, `docs/ERD.md:3`, `README.md:7`, `docs/PERMISSIONS.md:3` | Tài liệu mô tả trạng thái trước PR #25 hoặc payload JWT có `role`; local `main` lệch 6 commit so với `origin/main`. | **Accepted** — sửa trong nhánh này: cập nhật trạng thái, payload JWT, migration, README/PERMISSIONS; ghi việc reset `main`. |

## Không đánh giá

- Quản lý lớp, gán đề theo lớp, import CSV, thống kê từng câu, chấm tự luận, thanh toán, đăng nhập mạng xã hội: ngoài phạm vi MVP trong `SPEC.md`/`HANDOVER.md`.
- Deploy Vercel, cấp secret, rollback và migration production: chỉ có tài liệu, không có môi trường production để chạy.
- Độ khớp pixel với Figma/mockup: track thiết kế riêng; review này đánh giá hành vi và mã.
- Tải, bundle size và ngưỡng hiệu năng: `docs/PERFORMANCE.md` sở hữu số liệu; không chạy benchmark.
- Cross-browser ngoài Chromium/Pixel 7: chưa có ma trận trình duyệt hay bằng chứng.
- Nội dung seed demo và ngày demo: coi là fixture, không phải hành vi production.

## Đối chiếu checklist với bằng chứng

| Tuyên bố | Test hoặc output | Kết quả |
|---|---|---|
| K1 đáp án đúng không đến trình duyệt | Chưa có E2E quét HTML/RSC/network; DTO có loại `isCorrect` nhưng attempt UI vẫn mock | không có bằng chứng |
| K2 giới hạn thời gian do server | Có code expiry trong transaction; chưa có test fake-timer trên PostgreSQL thật | không có bằng chứng |
| K3 trạng thái lượt rõ ràng, idempotent | Có `updateMany` guard; chưa có test song song PostgreSQL | không có bằng chứng |
| K4 không mất đáp án | Queue có code nhưng chưa mount; chưa có E2E offline | không có bằng chứng |
| K5 snapshot câu hỏi | Có `AttemptQuestion`/`AttemptOption`; chưa có test sửa câu hỏi sau khi nộp | không có bằng chứng |
| K6 xáo ổn định theo seed | Có shuffle + seed; unit test có nhưng chưa có test hai attempt khác nhau trên DB thật | không có bằng chứng |
| K7 chấm all-or-nothing | `scoreAttempt` thuần + bảng test | đạt ở mức unit |
| K8 phân quyền server-side | Layout admin/teacher chưa gọi `requireRole` (C1) | không đạt |
| Check set sạch | `npm ci`, `db:generate`, `lint`, `typecheck`, `test`, `format:check`, `check:language`, `build` đều `EXIT=0` | đạt |

## Output kiểm chứng

Ghi chú: Next.js in ký tự U+0192 cho route động. Trong bản ghi này ký tự đó được thay bằng `f` để `npm run check:language` chỉ thấy chữ Việt/Anh; mọi nội dung khác giữ nguyên.

```text
Final clean-state verification for D:/thuc tap/test-site
Started: 2026-12-02T09:53:20.833Z
Removed .next

===== npm ci: npm ci =====

added 598 packages, and audited 605 packages in 4m

182 packages are looking for funding
  run `npm fund` for details

found 0 vulnerabilities
npm warn deprecated eslint@9.39.5: This version is no longer supported. Please see https://eslint.org/version-support for other options.
EXIT=0 (270.0s)

===== db:generate: npm run db:generate =====

> test-site@0.1.0 db:generate
> prisma generate


✔ Generated Prisma Client (7.10.1) to .\src\generated\prisma in 261ms
Loaded Prisma config from prisma.config.ts.

Prisma schema loaded from prisma\schema.prisma.
EXIT=0 (23.1s)

===== lint: npm run lint =====

> test-site@0.1.0 lint
> eslint
EXIT=0 (73.1s)

===== typecheck: npm run typecheck =====

> test-site@0.1.0 typecheck
> next typegen && tsc --noEmit

Generating route types...
✓ Types generated successfully
EXIT=0 (8.6s)

===== test: npm test =====

> test-site@0.1.0 test
> vitest run


 RUN  v5.1.2 D:/thuc tap/test-site


 Test Files  31 passed (31)
      Tests  136 passed (136)
   Start at  16:59:43
   Duration  28.00s (setup 64%, environment 28%, import 3%, transform 3%, tests 1%, worker 1%)

    Isolate  31 workers spawned · ~1.61s startup each (spawn + environment, per file)
             at least ~5.50s faster with isolate: false — reuses workers across files instead of one per file
EXIT=0 (36.1s)

===== format:check: npm run format:check =====

> test-site@0.1.0 format:check
> prettier --check .

Checking formatting...
All matched files use Prettier code style!
EXIT=0 (5.8s)

===== check:language: npm run check:language =====

> test-site@0.1.0 check:language
> node scripts/check-language.mjs

All tracked text files use Vietnamese and English letters only.
EXIT=0 (1.9s)

===== build: npm run build =====

> test-site@0.1.0 build
> next build

▲ Next.js 16.4.6 (Turbopack)
- Environments: .env
✓ Running next.config.ts took 267ms
⚠ No build cache found. Please configure build caching for faster rebuilds. Read more: https://nextjs.org/docs/messages/no-cache
Attention: Next.js now collects completely anonymous telemetry regarding usage.
This information is used to shape Next.js' roadmap and prioritize features.
You can learn more, including how to opt-out if you'd not like to participate in this anonymous program, by visiting the following URL:
https://nextjs.org/telemetry

- Cache Components enabled
- Partial Prefetching enabled

  Creating an optimized production build ...
✓ Compiled successfully in 15.7s
  Running TypeScript ...
  Finished TypeScript in 12.6s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/17) ...
  Generating static pages using 7 workers (4/17)
  Generating static pages using 7 workers (8/17)
  Generating static pages using 7 workers (12/17)
✓ Generating static pages using 7 workers (17/17) in 2.7s
  Finalizing page optimization ...

Route (app)
┌ ○ /
├ ○ /_not-found
├ f /admin/users
├   /admin/users/[userId]
│ └ ◐ /admin/users/[userId]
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
EXIT=0 (36.7s)

===== SUMMARY =====
npm ci: EXIT=0
npm run db:generate: EXIT=0
npm run lint: EXIT=0
npm run typecheck: EXIT=0
npm test: EXIT=0
npm run format:check: EXIT=0
npm run check:language: EXIT=0
npm run build: EXIT=0
Overall: ALL PASSED
```

## Giới hạn

- Không chạy `npm run test:e2e`: thay đổi trong lượt này chỉ là tài liệu, xóa plan và thêm dependency `zod`; chưa dựng PostgreSQL `exam_e2e` và server Playwright tại máy này. CI của PR #25 từng chạy E2E; không dùng kết quả cũ thay cho gate hiện tại.
- Chưa chạy integration PostgreSQL cho K2–K6; các mục đó vẫn `không có bằng chứng`.
- Chưa commit, chưa tạo PR và chưa deploy; chờ chủ dự án xác nhận.

Link entry AI_LOG: `AI_LOG.md` mục `2026-12-02 — Đồng bộ main, dọn tài liệu và review mã hiện tại`.
