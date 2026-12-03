# BÀN GIAO DỰ ÁN

> **Cập nhật lần cuối:** 2026-12-03 (sau vòng full check trên nhánh `feature/exam-attempt-clock`, commit `832e5c8`).
> **Trạng thái:** Tài liệu và wireframe Mốc 1 đã có nhưng chưa có bằng chứng mentor duyệt. PR #29 (`fix(attempts): align Prisma schema and types with tests`) đang mở từ `feature/exam-attempt-clock` về `main`; nhánh này chứa clock hard-close, snapshot và các sửa lỗi tìm thấy khi kiểm tra sạch. Bộ check `lint`, `typecheck`, `test`, `format:check`, `check:language`, `build` đạt tại máy local; E2E chưa đạt (13 ca chromium desktop timeout). K1–K8 vẫn chưa được nghiệm thu bằng acceptance test.
> **Người thực hiện:** chủ dự án (thực tập) + AI hỗ trợ.

Tài liệu này dành cho mentor và người tiếp nhận dự án: biết cái gì đã xong, cái gì còn, chỗ nào cần quyết định và cách kiểm chứng.

---

## 1. Tóm tắt

Repo có bộ tài liệu thiết kế, scaffold Next.js 16.4.6, mock UI, test Vitest/Playwright, CI/deploy workflow và Prisma 7 + PostgreSQL. PR #25 (đã merge vào `origin/main` tại `d87aa95`) bổ sung implementation cho một phần session, role checks, queries, actions, scoring, attempt snapshot và offline storage. Nhánh `feature/exam-attempt-clock` (PR #29) bổ sung ràng buộc hard-close cho đồng hồ làm bài, migration tương ứng và các bản vá tìm thấy khi kiểm tra từ trạng thái sạch: schema còn quan hệ dư, hàm hết hạn bỏ qua `now` và nối SQL, seed vi phạm check constraint, fixture integration test sai và file chưa format. Tuy vậy, student attempt/result routes và một số role pages vẫn đọc mock; các test authorization, PostgreSQL concurrency và offline E2E còn thiếu. Chưa nghiệm thu K1–K8; Mốc 2 chưa đạt.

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
| Mock UI | `src/app/(auth)`, `(student)`, `(teacher)`, `(admin)` | Nhiều trang vẫn click-through bằng mock data; việc nối đầy đủ query/action vào UI chưa được xác minh |
| Constants | `src/constants/roles.ts`, `src/constants/statuses.ts` | Nhãn vai trò/trạng thái dùng chung; UI đọc từ đây thay vì hard-code |
| Nền tảng dữ liệu | `prisma/schema.prisma`, `prisma/migrations/`, `prisma/seed.ts`, `scripts/create-databases.mjs`, `scripts/migrate-extra-databases.mjs` | 12 model, 3 enum; seed demo idempotent; ba database local |
| Kết nối Prisma | `src/features/shared/db.ts`, `src/app/api/health/route.ts` | Client singleton + driver adapter; health check `db: up/down` |
| Test tối thiểu | `src/**/*.test.ts`, `src/**/*.test.tsx`, `scripts/**/*.test.ts`, `prisma/**/*.test.ts`, `e2e/*.spec.ts` | Vitest phủ unit/component, Playwright phủ route smoke; integration PostgreSQL đang bổ sung cho các ràng buộc DB |
| CI | [`../.github/workflows/ci.yml`](../.github/workflows/ci.yml) | Job `static`, `test`, `build`, `e2e`; job `test` đã có service `postgres:16` / `exam_test`, env `DATABASE_URL` và bước migrate trước `npm test` từ commit `c3dffa4`; run `46122988347` là bằng chứng cũ, chưa có run xanh cho `c3dffa4` |
| Deploy | [`../.github/workflows/deploy.yml`](../.github/workflows/deploy.yml) | Trigger sau CI xanh; chưa có secret thật, chưa deploy |
| Kiểm chứng full check | [`reviews/2026-12-03-verification-before-completion.md`](reviews/2026-12-03-verification-before-completion.md) | Output đầy đủ kèm `EXIT=` tại commit `832e5c8`; skill `verification-before-completion` |

### Trạng thái kiểm chứng 2026-12-03

Mọi output dưới đây được chụp bằng Node `spawnSync` UTF-8 với `NO_COLOR=1` tại commit `832e5c8`; xem file review để đọc nguyên văn stdout/stderr.

| Lệnh | EXIT | Kết quả |
|---|---|---|
| `npm run lint` | 0 | Không còn error |
| `npm run typecheck` | 0 | Route types sinh thành công |
| `npm test` | 0 | 35 file, 183 test, gồm integration PostgreSQL trên `exam_test` |
| `npm run format:check` | 0 | Tất cả file đúng Prettier |
| `npm run check:language` | 0 | Chỉ dùng chữ Việt/Anh |
| `npm run build` | 0 | Production build thành công |
| `npm run db:migrate:deploy` + `npm run db:seed` | 0 | Chạy trên `exam_e2e` sau khi dọn dữ liệu test bằng DELETE |
| `npx playwright test --workers=2` | 1 | 55 pass, 13 fail; tất cả fail ở chromium desktop, pixel7 pass hết |

Ngoài ra, với database sạch `exam_ci_verify` được tạo và migrate theo đúng đường CI, `npm test` đạt 35 file / 183 test, `EXIT=0`. Không có kết quả `npm ci` thành công trên máy này (lệnh treo ở bước reify); trạng thái sạch đạt được bằng `npm install --offline --ignore-scripts` rồi `npm run db:generate`. Chưa có CI run xanh cho commit `c3dffa4`. Không xem E2E là đạt.

Ghi chú trạng thái:

- `origin/main` đang ở `d87aa95` (PR #25). PR #29 mở từ `feature/exam-attempt-clock` (Head `832e5c8`), chưa merge.
- Đã xóa `docs/superpowers/plans/` (13 file kế hoạch đã hoàn tất) theo yêu cầu chủ dự án; `docs/superpowers/specs/` và `docs/reviews/` được giữ làm lịch sử thiết kế và review.
- Phát hiện Critical được sửa trong commit `832e5c8`: schema còn hai quan hệ trỏ tới model đã xoá và hàm hết hạn dùng `clock_timestamp()` thay vì `now` kèm nối chuỗi SQL. Xem review file để có reproduction và quyết định từng finding.

---

## 3. Chưa làm / tồn đọng

### 3.1. Giai đoạn 2 — Nền tảng

- [x] Cài Vitest và Playwright; Prettier đã có.
- [x] Prisma 7.10.1 + `@prisma/adapter-pg`, PostgreSQL 17 local, bcryptjs (seed), dotenv.
- [x] Tạo `prisma/schema.prisma`, migration đầu tiên, seed demo — migration `20261201034417_init` đã áp cho `exam_dev`, `exam_test`, `exam_e2e`.
- [ ] Docker Compose cho PostgreSQL local/test/e2e — hiện dùng PostgreSQL cài sẵn và script `npm run db:create`.
- [x] `ci.yml` với `static`, `test`, `build`, `e2e` — file đã có và là required checks trên `main` từ 2026-11-28; run `46122988347` pass cả bốn job (`https://github.com/khanhtung2410/test-site/actions/runs/46122988347`). Commit `c3dffa4` bổ sung service postgres và bước migrate cho job `test` sau khi CI báo `DATABASE_URL chưa được đặt`; xem [`reviews/2026-12-03-systematic-debugging.md`](reviews/2026-12-03-systematic-debugging.md). Chưa có run xanh cho commit này. Job `lighthouse` còn lại ở giai đoạn 5.
- [x] Branch protection trên `main` — cấu hình hiện vẫn là 1 approval, `enforce_admins=true`; required checks `static`, `test`, `build`, `e2e` với `strict=true` đã active từ 2026-11-28. PR #7–#14 được merge với 0 review bằng quyền admin của tác giả; PR #19 cũng được merge bằng quyền admin của `khanhtung2410` lúc `2026-11-30T02:56:29Z`. Required checks vẫn được enforce (bốn job của run `46122988347` pass), và protection được khôi phục `approvals=1`, `contexts=["static","test","build","e2e"]`, `strict=true`. Đây là ngoại lệ đã xảy ra, không phải trạng thái "không thể merge"; xem [`DEPLOY.md`](DEPLOY.md) mục 4 và [`2026-11-28-ci-deployment.md`](reviews/2026-11-28-ci-deployment.md).
- [ ] Kiểm chứng authentication: session JWT, cookie, rate limit, logout và thu hồi phiên.
- [ ] Kiểm chứng phân quyền: `requireRole`, quyền sở hữu, 404 và gọi trực tiếp Server Action.
- [ ] Kiểm chứng admin quản lý tài khoản và chặn admin cuối cùng bị khóa/hạ vai trò bằng PostgreSQL.
- [ ] Nối và kiểm chứng query/action vào Prisma cho từng trang; hiện nhiều route vẫn dùng mock.

### 3.2. Giai đoạn 3 — Làm bài

- [ ] Ngân hàng câu hỏi: tạo, sửa, lưu trữ, tag, lọc.
- [ ] Tạo/sửa đề; chọn câu; khung giờ; số lượt.
- [ ] Bắt đầu/làm tiếp; snapshot; seed; xáo thứ tự.
- [ ] Màn làm bài: đồng hồ, chọn đáp án, tự lưu, offline indicator.
- [ ] E2E: tải lại, mất mạng, hai tab.

**Trạng thái test hiện tại:** `npm test` đạt 35 file / 183 test tại commit `832e5c8`, bao gồm integration PostgreSQL cho schema hard-close và attempts service trên `exam_test`. Đây là bằng chứng chạy local, không phải CI xanh. E2E có 55/68 test đạt; 13 ca chromium desktop timeout nên chưa nghiệm thu luồng làm bài bằng E2E. Có code cho server expiry và IndexedDB queue; service worker và `AttemptQueueCleanup` chưa được mount vào UI, và các trang làm bài hiện vẫn dùng mock nên K1–K8 chưa được đánh dấu đạt.

### 3.3. Giai đoạn 4 — Chấm điểm

- [ ] Nộp bài idempotent; hết hạn lazy.
- [ ] Hàm chấm thuần + unit test bảng.
- [ ] Trang kết quả học viên; kết quả theo đề cho giáo viên.
- [ ] E2E quét rò đáp án K1.

### 3.4. Giai đoạn 5 — Hoàn thiện

- [ ] Lighthouse CI đạt ngưỡng.
- [ ] a11y: axe 0 serious/critical; bàn phím; 360 px.
- [x] `deploy.yml` — đã có workflow; deploy production, smoke test và link run vẫn chưa kiểm chứng vì thiếu secret và Vercel project.
- [ ] Tài khoản demo 3 vai trò — seed đã tạo `admin`/`teacher`/`student`; trang `/login` đã nối `LoginForm` và `loginAction`, nhưng nút đăng xuất chưa được mount vào shell và video demo ≤ 3 phút chưa có.
- [ ] Cập nhật `HANDOVER.md` cuối cùng.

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
| Mất đáp án khi mạng yếu | Cao | Lưu ngay, upsert, retry, chỉ báo câu chưa lưu, E2E offline |
| Lệch giờ server/client | Trung bình | Chỉ server quyết định; đồng bộ lại khi focus |
| Migration production làm hỏng dữ liệu | Trung bình | Migration tương thích ngược; gate duyệt; backup trước |
| Clone mới quên `npm run db:generate` | Trung bình | Client sinh vào `src/generated/prisma` (gitignore); README/DEPLOY ghi rõ thứ tự; CI có bước generate |
| Quá 12 PR | Trung bình | Gộp việc nhỏ; không làm Should trước Must |
| Thiếu bằng chứng khi báo cáo | Trung bình | Quy tắc "output trước, kết luận sau" trong AGENTS và CONTRIBUTING |
| E2E chromium desktop timeout trên máy local | Cao | Không báo E2E đạt; tách nhánh `fix/e2e-chromium-timeouts`; chạy lại ở CI với worker phù hợp |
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
