# BÀN GIAO DỰ ÁN

> **Cập nhật lần cuối:** 2026-12-05 (PR Phase 1: K8, K1 và đồng bộ tài liệu; PR ca biên K3/K4-D-21).
> **Trạng thái:** Tài liệu và wireframe Mốc 1 đã có nhưng chưa có bằng chứng mentor duyệt. Nhánh `review/gaps-and-missing-states` hoàn thiện **luồng học viên thật**: `/exams` đọc PostgreSQL, bắt đầu/làm tiếp, lưu đáp án, hàng đợi offline, đồng hồ HARD_CLOSE do server quyết định, nộp/hết hạn và trang kết quả. Các màn giáo viên/admin đọc/ghi PostgreSQL qua query/action thật. PR Phase 1 gộp bằng chứng K8 (test integration) và K1 (E2E quét HTML, RSC payload và mọi network response trên production build); PR ca biên bổ sung E2E hai tab nộp đồng thời (K3) và ca đẩy hàng đợi sau `expiresAt` (K4/D-21). E2E hiện có 82 test (chromium + pixel7); các kiểm soát K2-K7 còn lại chưa nghiệm thu chính thức cho tới khi có PR tương ứng với CI xanh.
> **Người thực hiện:** chủ dự án (thực tập) + AI hỗ trợ.

Tài liệu này dành cho mentor và người tiếp nhận dự án: biết cái gì đã xong, cái gì còn, chỗ nào cần quyết định và cách kiểm chứng.

---

## 1. Tóm tắt

Repo có bộ tài liệu thiết kế, scaffold Next.js 16.4.6, UI giáo viên/admin đọc/ghi PostgreSQL, test Vitest/Playwright, CI/deploy workflow và Prisma 7 + PostgreSQL. `main` ở `ed5fefc`. Nhánh `review/gaps-and-missing-states` sửa các khoảng trống của luồng học viên: danh sách đề thật có trạng thái rỗng/lỗi/tải; bắt đầu lượt có mã lỗi nghiệp vụ (`CLOSED`, `NOT_OPEN`, `NO_ATTEMPTS`) và snapshot đầy đủ; lưu đáp án có `clientSeq`, kiểm tra hạn trong transaction, thử lại `P2034`; hàng đợi IndexedDB và trang offline tĩnh; đồng hồ HARD_CLOSE `expiresAt = LEAST(startedAt + duration, closesAt)`; nộp/hết hạn dùng chung `finalizeAttempt`; trang kết quả thật với DTO không lộ `isCorrect`. Các trang Should vẫn dùng dữ liệu mẫu. PR Phase 1 gộp bằng chứng K8 (test integration cho sai vai trò, ownership 404, thu hồi phiên và last-admin song song) và K1 (`e2e/k1-answer-leak.spec.ts` quét HTML/RSC/network response trên production build); các kiểm soát còn lại chưa nghiệm thu.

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
| UI giáo viên/admin | `src/app/(teacher)`, `src/app/(admin)` | Đọc/ghi PostgreSQL qua query/action thật: đề, câu hỏi, kết quả theo đề và người dùng; còn các màn Should chưa làm |
| Constants | `src/constants/roles.ts`, `src/constants/statuses.ts` | Nhãn vai trò/trạng thái dùng chung; UI đọc từ đây thay vì hard-code |
| Nền tảng dữ liệu | `prisma/schema.prisma`, `prisma/migrations/`, `prisma/seed.ts`, `scripts/create-databases.mjs`, `scripts/migrate-extra-databases.mjs` | 12 model, 3 enum; migration init/review snapshot/HARD_CLOSE; seed demo idempotent; ba database local |
| Kết nối Prisma | `src/features/shared/db.ts`, `src/app/api/health/route.ts` | Client singleton + driver adapter; health check `db: up/down` |
| Test | `src/**/*.test.ts`, `src/**/*.test.tsx`, `scripts/**/*.test.ts`, `prisma/**/*.test.ts`, `e2e/*.spec.ts` | Vitest phủ unit/component/integration PostgreSQL; Playwright phủ route smoke và luồng làm bài thật |
| CI | [`../.github/workflows/ci.yml`](../.github/workflows/ci.yml) | Job `static`, `test`, `build`, `e2e`; job `test` có service `postgres:16` / `exam_test`, migrate trước `npm test`. PR #35 có CI xanh trước merge. |
| Deploy | [`../.github/workflows/deploy.yml`](../.github/workflows/deploy.yml) | Trigger sau CI xanh; chưa có secret thật, chưa deploy |
| Kiểm chứng full check | [`reviews/2026-12-04-executing-plans.md`](reviews/2026-12-04-executing-plans.md) | Output đầy đủ kèm `EXIT=` cho vòng clean-state của nhánh; skill `executing-plans` và `verification-before-completion` |

### Trạng thái kiểm chứng 2026-12-04

Bằng chứng clean-state gần nhất cho luồng học viên nằm ở [`reviews/2026-12-04-executing-plans.md`](reviews/2026-12-04-executing-plans.md). Nhánh này bổ sung kiểm thử integration cho rate limit đăng nhập, bảo vệ admin cuối cùng và toàn bộ phân quyền K8 (xem PR Phase 1); kết quả kiểm chứng đã ghi trong review/PR.

K1 có bằng chứng riêng: `e2e/k1-answer-leak.spec.ts` chạy trên production build với `exam_e2e`, ghi lại HTML, RSC payload và mọi network response rồi khẳng định không có `isCorrect`, `correctOptionId`, `correctAnswer`, `awardedPoints`, `sourceOptionId`, id option gốc và giá trị `correctCount` khác null. Id/nhãn của đáp án đúng bị cấm ở mọi surface ngoài màn làm bài, vì màn làm bài phải render đủ option để học viên chọn. Phạm vi gồm màn làm bài, `clock`, `answers`, phản hồi lỗi, lượt hết hạn, trang kết quả bị khóa và `/results`. Output kiểm chứng nằm trong review của PR Phase 1.

Ghi chú trạng thái:

- `origin/main` hiện tại ở `eb26ddf`, đã gồm PR #35, #36, #37 và #39. Nhánh PR Phase 1 được tạo từ `origin/main` và gộp ba nhánh K8, docs, K1; nhánh ca biên K3/K4-D-21 tạo từ `origin/main` tại `eb26ddf`.
- Audit tĩnh ngày 2026-12-04 đã được phản ánh vào HANDOVER/PERMISSIONS/SECURITY; file audit tạm đã xóa khỏi nhánh theo yêu cầu.
- Review/plan/spec cũ trong `docs/reviews/` và `docs/superpowers/` giữ nguyên làm lịch sử; kết luận hiện hành lấy theo HANDOVER + review mới nhất của nhánh đang làm.

---

## 3. Chưa làm / tồn đọng

### 3.1. Giai đoạn 2 — Nền tảng

- [x] Cài Vitest và Playwright; Prettier đã có.
- [x] Prisma 7.10.1 + `@prisma/adapter-pg`, PostgreSQL 17 local, bcryptjs (seed), dotenv.
- [x] Tạo `prisma/schema.prisma`, migration đầu tiên, seed demo — migration `20261201034417_init` đã áp cho `exam_dev`, `exam_test`, `exam_e2e`.
- [ ] Docker Compose cho PostgreSQL local/test/e2e — hiện dùng PostgreSQL cài sẵn và script `npm run db:create`.
- [x] `ci.yml` với `static`, `test`, `build`, `e2e` — file đã có và là required checks trên `main` từ 2026-11-28. Job `lighthouse` còn lại ở giai đoạn 5.
- [x] Branch protection trên `main` — cấu hình hiện là 1 approval, `enforce_admins=true`, required checks `static`, `test`, `build`, `e2e` với `strict=true`. Các lần merge bằng quyền admin đã được ghi lại; xem [`DEPLOY.md`](DEPLOY.md) mục 4.
- [x] Authentication: session JWT, cookie, logout action và thu hồi phiên theo `sessionVersion` đã có; E2E đăng nhập bằng tài khoản thật chạy qua.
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

**Trạng thái test hiện tại:** xem bảng `Trạng thái kiểm chứng` bên trên. E2E đạt 82 test trên cả `chromium` và `pixel7` với production build hiện tại (gồm 2 test K1 và 2 test ca biên K3/D-21); đây là bằng chứng local, cần CI xanh trước khi nghiệm thu.

### 3.3. Giai đoạn 4 — Chấm điểm

- [x] Nộp bài idempotent; hết hạn lazy; `finalizeAttempt` dùng chung cho `SUBMITTED`/`EXPIRED`.
- [x] Hàm chấm thuần + unit test bảng.
- [x] Trang kết quả học viên đọc PostgreSQL, có trạng thái khóa đáp án theo `allowReview` và thời điểm mở.
- [x] Trang kết quả theo đề cho giáo viên đọc PostgreSQL.
- [x] E2E `e2e/k1-answer-leak.spec.ts` quét HTML/RSC/network response cho marker đáp án đúng trong lúc làm bài, phản hồi lỗi, lượt hết hạn, trang kết quả và `/results`.

### 3.4. Giai đoạn 5 — Hoàn thiện

- [ ] Lighthouse CI đạt ngưỡng.
- [ ] a11y: axe 0 serious/critical; bàn phím; 360 px.
- [x] `deploy.yml` — đã có workflow; deploy production, smoke test và link run vẫn chưa kiểm chứng vì thiếu secret và Vercel project.
- [ ] Tài khoản demo 3 vai trò và video demo ≤ 3 phút.
- [ ] Cập nhật `HANDOVER.md` lần cuối sau khi merge.

### 3.5. Should (sau Must)

- [ ] Import CSV (FR-24).
- [ ] Thống kê từng câu (FR-25).
- [ ] Xem lại bài kèm đáp án (FR-26).
- [ ] Gán lớp (FR-27).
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

- Ai được gán đề cho lớp (FR-27): admin hay giáo viên?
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
| E2E chromium/pixel7 trên máy local | Trung bình | Build lại trước khi chạy; kiểm tra cổng 3100 trống; ghi log đầy đủ; CI là bằng chứng cuối |
| `npm ci` treo khi cài lại từ lockfile trên Windows | Trung bình | Ghi rõ là chưa kiểm chứng; dùng `npm install --offline --ignore-scripts` + `db:generate` cho vòng kiểm chứng local, vẫn yêu cầu CI pass từ `npm ci` |
| Vercel Cron cần gói trả phí | Thấp | MVP dùng lazy sweep |

---

## 6. Kịch bản demo (dự kiến, ≤ 3 phút)

1. Đăng nhập giáo viên, mở ngân hàng câu hỏi, tạo một câu nhiều đáp án.
2. Tạo đề 2 câu, 2 phút, 1 lượt, mở ngay.
3. Đăng xuất, đăng nhập học viên, mở đề.
4. Chọn đáp án câu 1, tải lại trang → đáp án còn.
5. Tắt mạng, chọn câu 2 → UI báo chưa lưu; bật mạng → lưu lại.
6. Nộp bài → điểm hiện ngay.
7. Mở hai tab, bấm nộp đồng thời → chỉ một điểm.
8. Đăng nhập giáo viên, xem kết quả theo đề.
9. (Nếu có) để hết giờ ở một lượt khác → trạng thái `EXPIRED`, điểm theo đáp án đã lưu.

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
