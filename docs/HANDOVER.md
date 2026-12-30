# BÀN GIAO DỰ ÁN

> **Cập nhật lần cuối:** 2026-12-29 (FR-25: thống kê từng câu — truy vấn SQL, DTO, giao diện, E2E và tài liệu đã merge PR #132/#133/#134; tài liệu tạo PR kế tiếp).
> **Trạng thái (2026-12-29):** Mốc 1 (spec/wireframe) chưa có bằng chứng duyệt trong repo; PR #16 (2026-11-27, https://github.com/khanhtung2410/test-site/pull/16) có nội dung liên quan nhưng thân PR ghi "Mentor duyệt Mốc 1: chưa kiểm chứng". `main` gồm luồng học viên thật, các màn teacher/admin đọc/ghi PostgreSQL, test Vitest/Playwright và CI. K1-K8 có bằng chứng test/E2E và mapping tại [`reviews/2026-12-09-acceptance-k1-k8.md`](reviews/2026-12-09-acceptance-k1-k8.md). FR-25 (Should) đã có PR #132/#133/#134/#135 merge nhưng giao diện chưa nối dữ liệu thật (xem C1-C4 review 2026-12-29).
> **Người thực hiện:** chủ dự án (thực tập) + AI hỗ trợ.

Tài liệu này dành cho mentor và người tiếp nhận dự án: biết cái gì đã xong, cái gì còn, chỗ nào cần quyết định và cách kiểm chứng.

---

## 1. Tóm tắt

Repo có bộ tài liệu thiết kế, scaffold Next.js 16.4.6, test Vitest/Playwright, CI/deploy workflow và Prisma 7 + PostgreSQL. `main` hiện tại gồm luồng học viên thật, các màn teacher/admin đọc/ghi PostgreSQL thật, và các tính năng Should đã merge: import CSV (FR-24), thống kê từng câu (FR-25), xem lại bài kèm đáp án (FR-26), gán lớp (FR-27). FR-25 còn lỗi giao diện hardcode/chưa nối dữ liệu thật (A1-A4 review 2026-12-29, chưa sửa trên `main`). Bằng chứng K1-K8 được gom tại [`reviews/2026-12-09-acceptance-k1-k8.md`](reviews/2026-12-09-acceptance-k1-k8.md).

Trạng thái triển khai so với mockup và lý do web còn khác Figma: xem [`MOCKUPS.md`](MOCKUPS.md) mục `Trạng thái triển khai và khác biệt với web hiện tại`.

Điểm đã chốt quan trọng nhất:

- Luật chấm nhiều đáp án: **đúng hết mới có điểm**, không trừ điểm.
- Bản chụp câu hỏi tại thời điểm bắt đầu; sửa/xóa câu hỏi không đổi điểm cũ.
- Thời gian do server quyết định; hết hạn xử lý lazy.
- Xáo thứ tự bằng seed ở server.
- Phân quyền server-side; truy cập trái phép trả 404.

---

## 2. Đã hoàn thành

| Hạng mục | File | Ghi chú |
|---|---|---|
| Đặc tả sản phẩm | [`SPEC.md`](SPEC.md) | Bài toán, phạm vi, quyết định, luồng, state machine, K1–K8, wireframe, nghiệm thu |
| Yêu cầu chi tiết | [`REQUIREMENTS.md`](REQUIREMENTS.md) | FR-01…FR-27, NFR-01…NFR-13, quy tắc nghiệp vụ, validation, truy vết K |
| Kiến trúc | [`ARCHITECTURE.md`](ARCHITECTURE.md) | Tầng, module, luồng request, transaction, thời gian, snapshot, ADR |
| Mô hình dữ liệu | [`ERD.md`](ERD.md) | Mermaid ERD, ràng buộc, index, xóa/lưu trữ |
| Phân quyền | [`PERMISSIONS.md`](PERMISSIONS.md) | Ma trận quyền, quy tắc bản ghi, test bắt buộc |
| Bảo mật | [`SECURITY.md`](SECURITY.md) | Mô hình đe dọa, kiểm soát, việc còn thiếu |
| Đóng góp | [`CONTRIBUTING.md`](CONTRIBUTING.md) | Nhánh, commit, PR, review, TDD |
| Deploy | [`DEPLOY.md`](DEPLOY.md) | CI/CD, migration, rollback, vệ sinh dữ liệu |
| Hiệu năng | [`PERFORMANCE.md`](PERFORMANCE.md) | Ngưỡng, cách đo, ngân sách |
| Vận hành | [`HUONG_DAN_VAN_HANH.md`](HUONG_DAN_VAN_HANH.md) | Hướng dẫn cho trung tâm/giáo viên/học viên |
| Mẫu review | [`reviews/TEMPLATE.md`](reviews/TEMPLATE.md) | Mẫu ghi phát hiện và quyết định |
| Quy tắc agent | [`../AGENTS.md`](../AGENTS.md) | Superpowers, TDD, bằng chứng, ngôn ngữ |
| README | [`../README.md`](../README.md) | Tổng quan, chạy local, scripts, cấu trúc |
| Nhật ký AI | [`../AI_LOG.md`](../AI_LOG.md) | Các entry theo yêu cầu, có prompt nguyên văn và bằng chứng |
| Luồng học viên | `src/app/(student)/exams`, `src/app/(student)/attempts`, `src/features/attempts/` | Danh sách đề, làm bài, lưu đáp án, hàng đợi offline, nộp/hết hạn và kết quả đọc PostgreSQL; E2E phủ cả hai project |
| UI giáo viên/admin | `src/app/(teacher)`, `src/app/(admin)` | Đọc/ghi PostgreSQL qua query/action thật: đề, câu hỏi, import CSV, lớp học, kết quả theo đề; trang thống kê từng câu FR-25 còn hardcode/chưa nối dữ liệu thật (A1-A4) |
| Constants | `src/constants/roles.ts`, `src/constants/statuses.ts` | Nhãn vai trò/trạng thái dùng chung; UI đọc từ đây thay vì hard-code |
| Nền tảng dữ liệu | `prisma/schema.prisma`, `prisma/migrations/`, `prisma/seed.ts`, `scripts/create-databases.mjs`, `scripts/migrate-extra-databases.mjs` | 15 model, 3 enum; migration init/review snapshot/HARD_CLOSE/class assignment; seed demo idempotent; ba database local |
| Kết nối Prisma | `src/features/shared/db.ts`, `src/app/api/health/route.ts` | Client singleton + driver adapter; health check `db: up/down` |
| Thống kê từng câu (FR-25) | `src/features/exams/queries.ts` (`getTeacherExamQuestionStats`), `src/features/exams/lib/question-stats.ts` (`buildQuestionStats`), `e2e/teacher-question-stats.spec.ts` | **Chưa hoàn thành (A1-A3):** truy vấn/DTO có trên main, nhưng trang `/teacher/exams/[examId]/results` đang render số liệu hardcode và không gọi query; E2E chưa assert số liệu thật; chưa có link điều hướng từ trang đề. |
| Test | `src/**/*.test.ts`, `src/**/*.test.tsx`, `scripts/**/*.test.ts`, `prisma/**/*.test.ts`, `e2e/*.spec.ts` | Vitest phủ unit/component/integration PostgreSQL; Playwright phủ route smoke và luồng làm bài thật |
| CI | [`../.github/workflows/ci.yml`](../.github/workflows/ci.yml) | Job `static`, `test`, `build`, `e2e`, `lighthouse`; job `test` có service `postgres:16` / `exam_test`, migrate trước `npm test`. PR #35 có CI xanh trước merge. |
| Deploy | [`../.github/workflows/deploy.yml`](../.github/workflows/deploy.yml) | Trigger sau CI xanh; chạy trên Vercel project, database production, secret và mật khẩu ADMIN production (`scripts/seed-prod-admin.ts`). Run xanh mới nhất (theo `main` SHA `2ba8e1e`): CI [52465036782](https://github.com/khanhtung2410/test-site/actions/runs/52465036782) và Deploy [52465657796](https://github.com/khanhtung2410/test-site/actions/runs/52465657796). Lịch sử fail cũ và nguyên nhân: xem [`DEPLOY.md`](DEPLOY.md) mục 10. |
| Kiểm chứng full check | [`reviews/2026-12-04-executing-plans.md`](reviews/2026-12-04-executing-plans.md) | Output đầy đủ kèm `EXIT=` cho vòng clean-state của nhánh; skill `executing-plans` và `verification-before-completion` |

### Trạng thái kiểm chứng 2026-12-04

Bằng chứng clean-state gần nhất cho luồng học viên nằm ở [`reviews/2026-12-04-executing-plans.md`](reviews/2026-12-04-executing-plans.md). Nhánh này bổ sung kiểm thử integration cho rate limit đăng nhập, bảo vệ admin cuối cùng và toàn bộ phân quyền K8 (xem PR Phase 1); kết quả kiểm chứng đã ghi trong review/PR.

K1 có bằng chứng tại `e2e/k1-answer-leak.spec.ts` và job CI `e2e`; chi tiết phạm vi nằm trong [`reviews/2026-12-09-acceptance-k1-k8.md`](reviews/2026-12-09-acceptance-k1-k8.md).

Ghi chú trạng thái:

- `origin/main` là nguồn sự thật cho trạng thái hiện hành; tài liệu trong nhánh này mô tả `main` tại thời điểm tạo nhánh.
- Review/plan/spec cũ trong `docs/reviews/` và `docs/superpowers/` giữ nguyên làm lịch sử; kết luận hiện hành lấy theo HANDOVER + review mới nhất của nhánh đang làm.

---

## 3. Chưa làm / tồn đọng

### 3.1. Giai đoạn 2 — Nền tảng

- [x] Cài Vitest và Playwright; Prettier đã có.
- [x] Prisma 7.10.1 + `@prisma/adapter-pg`, PostgreSQL 17 local, bcryptjs (seed), dotenv.
- [x] Tạo `prisma/schema.prisma`, migration đầu tiên, seed demo — migration `20261201034417_init` đã áp cho `exam_dev`, `exam_test`, `exam_e2e`.
- [ ] Docker Compose cho PostgreSQL local/test/e2e — hiện dùng PostgreSQL cài sẵn và script `npm run db:create`.
- [x] `ci.yml` với `static`, `test`, `build`, `e2e` — file đã có và là required checks trên `main` từ 2026-11-28. Job `lighthouse` còn lại ở giai đoạn 5.
- [x] Branch protection trên `main` — kiểm chứng 2026-12-21 bằng `gh api repos/khanhtung2410/test-site/branches/main/protection` (tài khoản có quyền admin): `required_approving_review_count=0`, required checks `static`,`test`,`build`,`e2e` (`strict=true`), `enforce_admins=true`, `required_linear_history=false`, `allow_force_pushes=false`, `allow_deletions=false`. Các lần merge 0-review (kể cả #63–#95) là ngoại lệ/quy ước đã biết; xem [`DEPLOY.md`](DEPLOY.md) mục 4.
- [x] Authentication: session JWT, cookie, logout action và thu hồi phiên theo `sessionVersion` đã có; E2E đăng nhập bằng tài khoản thật chạy qua. Đăng xuất là toàn cục (C3 Option B, 2026-12-12): `sessionVersion` tăng nên mọi phiên của người dùng hết hiệu lực; khi đang làm bài, hàng đợi offline được flush trước khi đăng xuất và chỉ xóa sau khi logout thành công (PR #71).
- [x] Rate limit đăng nhập và kiểm thử riêng cho khóa tài khoản/admin cuối cùng (test integration: `src/features/auth/actions.integration.test.ts`, `src/features/users/actions.integration.test.ts`).
- [x] Phân quyền server-side: `requireRole` có trong page/action; quyền sở hữu kiểm inline; truy cập sai quyền trả 404 (test integration mới, xem PR Phase 1).
- [x] Luồng học viên nối PostgreSQL: `/exams`, `/attempts/[id]`, `/attempts/[id]/result` đọc/ghi dữ liệu thật.
- [x] Nối query/action thật cho các trang giáo viên và admin (đề, câu hỏi, kết quả theo đề, người dùng).

### 3.2. Giai đoạn 3 — Làm bài

- [x] Ngân hàng câu hỏi thật: tạo, sửa, lưu trữ; tag/lọc nâng cao còn thiếu.
- [x] Tạo/sửa đề thật từ UI giáo viên.
- [x] Bắt đầu/làm tiếp; snapshot câu/đáp án; seed; xáo thứ tự câu và đáp án.
- [x] Màn làm bài: đồng hồ server, chọn đáp án, tự lưu, chỉ báo chưa lưu và hàng đợi offline.
- [x] E2E: tải lại giữ đáp án; mất mạng → chọn → reload offline → online và kiểm tra `AttemptAnswer` trong PostgreSQL; hết giờ chuyển kết quả.
- [x] E2E hai tab nộp đồng thời (K3) và ca đẩy hàng đợi sau `expiresAt` (K4/D-21) trong `e2e/attempt-edge-cases.spec.ts`; bổ sung `readAttemptRow` để kiểm tra `Attempt`/`AttemptAnswer` trong PostgreSQL.

**Trạng thái test hiện tại:** `npm test` và Playwright chạy trong CI (`ci.yml` jobs `test`, `e2e`). Bảng K1-K8 và link test/run nằm trong [`reviews/2026-12-09-acceptance-k1-k8.md`](reviews/2026-12-09-acceptance-k1-k8.md).

### 3.3. Giai đoạn 4 — Chấm điểm

- [x] Nộp bài idempotent; hết hạn lazy; `finalizeAttempt` dùng chung cho `SUBMITTED`/`EXPIRED`.
- [x] Hàm chấm thuần + unit test bảng.
- [x] Trang kết quả học viên đọc PostgreSQL, có trạng thái khóa đáp án theo `allowReview` và thời điểm mở.
- [x] Trang kết quả theo đề cho giáo viên đọc PostgreSQL.
- [x] E2E `e2e/k1-answer-leak.spec.ts` quét HTML/RSC/network response cho marker đáp án đúng trong lúc làm bài, phản hồi lỗi, lượt hết hạn, trang kết quả và `/results`.

### 3.4. Giai đoạn 5: Hoàn thiện

- [x] Lighthouse CI đạt ngưỡng. Run mới nhất có artifact: [52227722934](https://github.com/khanhtung2410/test-site/actions/runs/52227722934) (commit `53035b6`, 2026-12-28, job `lighthouse` pass). `/login` mobile (3 lần): Performance 100/100/100 (median 100), Accessibility 100/100/100, Best Practices 100/100/100, SEO 100/100/100, CLS 0/0/0. `/exams` mobile (3 lần, đã đăng nhập bằng tài khoản seed qua puppeteer): Performance 100/100/96 (median 100), Accessibility 100/100/100, Best Practices 100/100/100, SEO 100/100/100, CLS 0/0/0. `.lighthouserc.json` đo `/login` và `/exams`; trang làm bài chưa có route Lighthouse riêng (gate PERF-01 theo `docs/PERFORMANCE.md`).
- [x] a11y: axe 0 serious/critical; bàn phím; 360 px. E2E axe (`@axe-core/playwright`) trong `e2e/admin-classes.spec.ts`, `e2e/class-management.spec.ts` assert `violations` rỗng (0). Bàn phím có trong `e2e/keyboard-attempt.spec.ts` về spec layout/shared (Tab/Shift+Tab/Enter/Space/Escape). 360px/mobile chạy qua Playwright project `pixel7` (CI e2e pass run 51500381954).
- [x] `deploy.yml` đã có workflow, guard (kể cả kiểm tra `AUTH_SECRET` trong Vercel env), bootstrap admin, smoke production và rollback qua Vercel REST API. Hai run xanh: CI [50250954529](https://github.com/khanhtung2410/test-site/actions/runs/50250954529) và Deploy [50251478200](https://github.com/khanhtung2410/test-site/actions/runs/50251478200) của sha `238171d` (2026-12-18, smoke/health production `{"status":"ok","db":"up"}`). Hai lần Deploy fail trên `150382b` (PR #80, run [49738249028](https://github.com/khanhtung2410/test-site/actions/runs/49738249028), 2026-12-16) và `6d53cd9` (PR #82, run [49745338317](https://github.com/khanhtung2410/test-site/actions/runs/49745338317), 2026-12-16): fail ở bước "Production smoke (auth + perf)" với login production trả 500 / React #441; rollback của 150382b fail vì deployment target chưa tăng phục vụ production traffic. Run của [47883175549](https://github.com/khanhtung2410/test-site/actions/runs/47883175549) (2026-12-07, smoke login 500) và [47992705680](https://github.com/khanhtung2410/test-site/actions/runs/47992705680) (2026-12-08, silent-skip khi không có migration pending, đã sửa bằng `always() && !cancelled()`) vẫn thuộc lịch sử có.
- [x] Tài khoản demo 3 vai trò cho video demo 3 phút đã xác nhận đăng nhập production ngày 2026-12-24: `admin` (owner quản lý qua secret `PROD_ADMIN_PASSWORD`), `demo_teacher01` / `demo_student01` (mật khẩu quản lý bằng secret production, không ghi trong repo). Video production quay 2026-12-24 bằng `scripts/record-demo.mjs`; video chính có PiP là `docs/demo-d3-prod-pip.mp4` (ghép 2026-12-28). **Dữ liệu production (kiểm chứng 2026-12-30):** owner chạy truy vấn đếm chỉ đọc trên production Postgres và cung cấp kết quả: `User_admin=1`, `User_non_admin=0`, `AttemptAnswer/AttemptOption/AttemptQuestion/Attempt/ExamClass/ExamQuestion/ClassMember/QuestionTag/QuestionOption/Exam/Class/Question/Tag=0`, `LoginAttempt=31`. Đồng thời kiểm tra read-only qua trang `/admin/users` production (Playwright, 2026-12-30) thấy đúng 1 user admin. (Khác ghi nhận owner 2026-12-28 từng báo `LoginAttempt=0`.)
- [x] Cập nhật `HANDOVER.md` lần cuối sau khi merge. (2026-12-24, sau merge PR #107/#108)

### Việc tên dự án / xuất phiên bản sau (xem mục 6)

- Lighthouse artifact đã đo `/login` và `/exams` (run [52227722934](https://github.com/khanhtung2410/test-site/actions/runs/52227722934)). Nếu cần đo thêm trang làm bài/kết quả, bổ sung URL/flow và cập nhật artifact.
- Video production đã có bản ghép PiP: `docs/demo-d3-prod-pip.mp4` (ghép 2026-12-28 bằng ffmpeg-static theo `docs/demo-d3-prod-timeline.json`). File timeline giữ lại: `docs/demo-d3-prod-timeline.json`. Hai file webm nguồn (tab 1/tab 2) đã bỏ khỏi repo sau khi ghép PiP.
- Dữ liệu production (kiểm chứng 2026-12-30): owner chạy truy vấn đếm chỉ đọc trên production Postgres và cung cấp kết quả: `User_admin=1`, `User_non_admin=0`, các bảng dữ liệu nghiệp vụ = 0 (`AttemptAnswer/AttemptOption/AttemptQuestion/Attempt/ExamClass/ExamQuestion/ClassMember/QuestionTag/QuestionOption/Exam/Class/Question/Tag`), `LoginAttempt=31`. Kiểm tra read-only trang `/admin/users` production (Playwright, 2026-12-30) thấy đúng 1 user admin. Khác với ghi nhận owner 2026-12-28 (khi đó `LoginAttempt` được báo = 0); chưa tự truy vấn lại lần đó.
- Mục 1 (D-19): chưa có bằng chứng duyệt trong repo (PR #16 https://github.com/khanhtung2410/test-site/pull/16, thân PR ghi "Mentor duyệt Mốc 1: chưa kiểm chứng").

### 3.5. Should (sau Must)

- [x] Import CSV (FR-24) — parser + trùng/property + action/integration + UI/E2E + tài liệu (PR 1-5).
- [ ] Thống kê từng câu (FR-25) — **chưa hoàn thành (A1-A3 chưa merge).** Đã có query/DTO (`getTeacherExamQuestionStats`, `buildQuestionStats`) và E2E/kiểm chứng một phần; nhưng trang kết quả còn hardcode số liệu, E2E chưa chứng minh số liệu thật, chưa có link điều hướng từ danh sách/chi tiết đề. Xem AI_LOG mục đính chính FR-25.
- [x] Xem lại bài kèm đáp án (FR-26) — `getStudentResult` trả `correctAnswers` từ snapshot khi `allowReview=true` và đề đã đóng; E2E tại `e2e/xem-lai-bai.spec.ts`.
- [x] Gán lớp (FR-27) — giáo viên quản lý lớp của mình; admin quản lý mọi lớp, tạo lớp chọn giáo viên phụ trách, gán/gỡ đề; đề 0 lớp vẫn công khai; sửa đề giữ liên kết lớp do admin gán (xem mục 5).
- [ ] `mustChangePassword` bắt buộc đổi mật khẩu lần đầu.
- [ ] Cron quét hết hạn nền.

---

## 4. Quyết định cần chủ dự án xác nhận

Các mục dưới đây đã có giá trị mặc định trong tài liệu; nếu chủ dự án đổi, cập nhật nơi ghi gốc.

| Mã | Nội dung | Nguồn duy nhất |
|---|---|---|
| A-01 | Số học viên đồng thời | [`SPEC.md`](SPEC.md) mục 12 |
| A-02 | p95 lưu đáp án | [`PERFORMANCE.md`](PERFORMANCE.md) PERF-04 |
| A-03 | Uptime khung thi | [`SPEC.md`](SPEC.md) mục 12 |
| A-04 | Trình duyệt hỗ trợ | [`SPEC.md`](SPEC.md) mục 12 |
| A-05 | Vùng database | [`SPEC.md`](SPEC.md) mục 12 |
| A-06 | Tên miền production | [`DEPLOY.md`](DEPLOY.md) |
| A-07 | Số câu tối đa mỗi đề | [`REQUIREMENTS.md`](REQUIREMENTS.md) VR-09 |
| A-08 | Số đáp án tối đa mỗi câu | [`REQUIREMENTS.md`](REQUIREMENTS.md) VR-02 |

Ngoài ra:

- `FR-27` đã chốt theo SPEC D-22: giáo viên sở hữu lớp/đề của mình, admin quản lý mọi lớp và gán/gỡ mọi đề vào mọi lớp; admin không xem/sửa nội dung đề.
- Có cần bắt buộc đổi mật khẩu lần đầu không?
- Có cần cron quét hết hạn nền không, hay lazy sweep đủ?

---

## 5. Rủi ro

| Rủi ro | Mức | Cách giảm |
|---|---|---|
| Lộ đáp án qua DTO hoặc RSC payload | Cao | Không spread Prisma object; DTO tường minh; E2E quét payload |
| Race khi bắt đầu/nộp | Cao | Unique constraint + transaction + test `Promise.all` trên PostgreSQL thật |
| Mất đáp án khi mạng yếu | Cao | Lưu ngay, upsert, `clientSeq`, hàng đợi IndexedDB, thử lại `P2034`, E2E offline kiểm tra cả PostgreSQL |
| Tranh chấp Serializable khi hai tab cùng lưu | Trung bình | `runSerializable` thử lại tối đa 5 lần với backoff; client chỉ đẩy hàng đợi một lần tại một thời điểm |
| Lệch giờ server/client | Trung bình | Chỉ server quyết định; đồng bộ lại khi focus |
| Migration production làm hỏng dữ liệu | Trung bình | Migration tương thích ngược; gate duyệt; backup trước |
| Clone mới quên `npm run db:generate` | Trung bình | Client sinh vào `src/generated/prisma` (gitignore); README/DEPLOY ghi rõ thứ tự; CI có bước generate |
| Quá 12 PR | Trung bình | Gộp việc nhỏ; không làm Should trước Must |
| Thiếu bằng chứng khi báo cáo | Trung bình | Quy tắc "output trước, kết luận sau" trong AGENTS và CONTRIBUTING |
| Admin không đổi được giáo viên phụ trách lớp sau khi tạo (FR-27) | Thấp | Chọn đúng giáo viên khi tạo lớp; admin vẫn quản lý lớp, gán/gỡ đề được; nếu cần đổi chủ lớp phải mở quyết định và thêm action/test |
| E2E chromium/pixel7 trên máy local | Trung bình | Build lại trước khi chạy; kiểm tra cổng 3100 trống; ghi log đầy đủ; CI là bằng chứng cuối |
| `npm ci` treo khi cài lại từ lockfile trên Windows | Trung bình | Ghi rõ là chưa kiểm chứng; dùng `npm install --offline --ignore-scripts` + `db:generate` cho vòng kiểm chứng local, vẫn yêu cầu CI pass từ `npm ci` |
| Vercel Cron cần gói trả phí | Thấp | MVP dùng lazy sweep |

---

## 6. Kịch bản demo (dự kiến, ≤ 3 phút)

1. Đăng nhập giáo viên, mở ngân hàng câu hỏi, tạo một câu nhiều đáp án.
2. Tạo lớp mẫu, thêm một học viên theo username, rồi tạo đề và chọn lớp đó.
3. Đăng xuất, đăng nhập học viên trong lớp, mở đề.
4. Chọn đáp án câu 1, tải lại trang → đáp án còn.
5. Tắt mạng, chọn câu 2 → UI báo chưa lưu; bật mạng → lưu lại.
6. Nộp bài → điểm hiện ngay.
7. Mở hai tab, bấm nộp đồng thời → chỉ một điểm.
8. Đăng nhập giáo viên, xem kết quả theo đề.
9. (Nếu có) để hết giờ ở một lượt khác → trạng thái `EXPIRED`, điểm theo đáp án đã lưu.

Script quay tự động: `scripts/record-demo.mjs` (cấu hình/cách chuyển MP4/upload: [`../README.md`](../README.md) mục 6.1). Bản demo hiện có trong repo: `docs/demo-d3-prod-pip.mp4` + `docs/demo-d3-prod-timeline.json` (ghép 2026-12-28); hai webm nguồn đã bỏ khỏi repo sau khi ghép (xem mục 3.4). Dữ liệu thử dùng khi quay trên production đã được dọn sau khi quay (xem mục 3.4).

Khi demo trên production, dọn toàn bộ dữ liệu thử sau khi quay video.

---

## 7. Cách kiểm chứng tài liệu này

- Đọc `SPEC.md` mục 3: mọi quyết định có lý do và mã liên quan.
- Đọc `REQUIREMENTS.md` mục 6: mỗi K có FR/NFR và bằng chứng.
- Đọc `ERD.md`: mọi ràng buộc K3/K5 có unique/FK tương ứng.
- Đọc `PERMISSIONS.md`: mọi hành động có vai trò và quy tắc bản ghi.
- Đọc `SECURITY.md` mục 3: biết cái gì chưa chạy, không có tuyên bố quá mức.
- Đọc `AGENTS.md`: quy trình Superpowers và quy tắc bằng chứng.

Tài liệu chưa được mentor duyệt. Khi mentor góp ý, sửa trực tiếp và ghi thay đổi vào `AI_LOG.md`.

---

## 8. Đề xuất phiên bản sau

1. **Import CSV** chuẩn hóa để giáo viên chuyển ngân hàng câu hỏi từ Excel.
2. **Thống kê câu hỏi** để phát hiện câu quá dễ/quá khó.
3. **Lớp học** để mở đề theo lớp thay vì toàn trung tâm.
4. **Xem lại bài** sau khi đề đóng, có kiểm soát.
5. **Cron hết hạn nền** nếu số lượt bỏ dở nhiều.
6. **Nhật ký thao tác admin** (audit log) khi có nhiều admin.
7. **Đa ngôn ngữ** nếu trung tâm có học viên nước ngoài.
8. **Câu hỏi có hình ảnh** nếu chủ dự án mở rộng phạm vi (hiện là Out).

---

## 9. Liên hệ

- Chủ dự án: điền tên và kênh liên hệ trước khi bàn giao.
- Mentor: điền tên và kênh liên hệ.
- Báo cáo bảo mật: xem `SECURITY.md` mục 5.
