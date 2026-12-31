# TRIỂN KHAI VÀ VẬN HÀNH PRODUCTION

> **Trạng thái:** Production đã có Vercel project, database PostgreSQL managed, secret và URL. `deploy.yml` có liveness check, bootstrap admin, smoke production (seed tạm, đăng nhập thật, Lighthouse mobile trên màn làm bài), cleanup và rollback qua Vercel REST API. Run `47883175549` lỗi ở smoke và rollback; PR sửa hai lỗi đó đang mở.
> **Ngày:** 2026-11-26 (cập nhật 2026-12-08)
> **Liên quan:** [`ARCHITECTURE.md`](ARCHITECTURE.md), [`SECURITY.md`](SECURITY.md), [`PERFORMANCE.md`](PERFORMANCE.md).

Tài liệu này mô tả cách đưa ứng dụng lên production **chỉ qua GitHub Actions**, cách chạy migration, rollback và dọn dữ liệu thử. Không deploy tay từ máy cá nhân.

---

## 1. Môi trường

| Môi trường | Database | Mục đích |
|---|---|---|
| Local | PostgreSQL 17.6 cài sẵn (hoặc Docker `postgres:16`), database `exam_dev` | Phát triển |
| Test | PostgreSQL 17.6, database `exam_test` | Vitest unit/integration |
| E2E | PostgreSQL 17.6, database `exam_e2e` | Playwright trên production build |
| Production | PostgreSQL managed (Neon/Prisma Postgres/Vercel Postgres), có SSL | Người dùng thật |

Ba database local được tạo bằng `npm run db:create` và áp migration bằng `npm run db:migrate:dev` (`exam_dev`) rồi `npm run db:migrate:extra` (`exam_test`, `exam_e2e`). Không dùng `prisma migrate reset` hay `--force-reset`.

Không dùng SQLite ở bất kỳ môi trường nào: test đồng thời và transaction phải giống production.

### 1.1. Setup local từ clone mới

```bash
npm ci
npm run db:create      # tạo exam_dev, exam_test, exam_e2e nếu chưa có
npm run db:generate    # sinh client vào src/generated/prisma (gitignore)
npm run db:migrate:dev # áp migration cho exam_dev
npm run db:migrate:extra
npm run db:seed        # dữ liệu demo, chặn khi NODE_ENV=production
```

`npm ci` không chạy `prisma generate`; thiếu bước đó thì `npm run typecheck` đỏ vì không tìm thấy `@/generated/prisma/client`. CI cũng vì vậy có bước `npm run db:generate` trong job `static`, `test` và `build`. Job `test` chạy service `postgres:16` với `POSTGRES_DB=exam_test`, đặt `DATABASE_URL` ở mức job và chạy `npm run db:migrate:deploy` trước `npm test`; không dùng `prisma migrate reset`. Job `e2e` dùng database riêng `exam_e2e`. Chi tiết bằng chứng: [`reviews/2026-12-03-systematic-debugging.md`](reviews/2026-12-03-systematic-debugging.md).

---

## 2. Điều kiện trước khi deploy

- [ ] Repo GitHub có quyền admin để đặt branch protection.
- [ ] Vercel project đã tạo và liên kết repo (Git integration **tắt**).
- [ ] PostgreSQL production đã tạo; lấy chuỗi kết nối có SSL.
- [ ] GitHub Environment `production` đã tạo và chứa `PROD_ADMIN_USERNAME`, `PROD_ADMIN_PASSWORD`, `PROD_ADMIN_NAME`.
- [ ] GitHub Environment `migration-approval` có required reviewer.
- [ ] `AUTH_SECRET` production đã sinh bằng `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"`.
- [ ] **`AUTH_SECRET` đã có trong Vercel project env**, không chỉ trong GitHub secret, ở **project scope** cho target `production` (không dùng team-level shared env: `guard` chỉ đọc project env). Thiếu biến này thì `createSession()` ném lỗi và `POST /login` trả 500.
- [ ] `PROD_ADMIN_USERNAME` và `PROD_ADMIN_PASSWORD` đã đặt; đây là tài khoản ADMIN duy nhất được tạo tự động khi deploy.
- [ ] Tên miền production đã chọn (TBD).

---

## 3. Biến môi trường

| Biến | Bắt buộc | Môi trường | Ghi chú |
|---|---:|---|---|
| `DATABASE_URL` | Có | local, test, e2e, production | Chuỗi kết nối PostgreSQL; production có SSL |
| `DIRECT_URL` | Không | production | Chỉ khi dùng connection pooler; dùng cho migration |
| `AUTH_SECRET` | Có | tất cả | Khóa ký JWT; tối thiểu 32 byte; không commit |
| `SITE_URL` | Có | production | Origin thật, dùng cho metadata và redirect |
| `PROD_ADMIN_USERNAME` | Có | production | Username ADMIN đầu tiên; chữ thường, số, `.`, `_`, `-`, 3-32 ký tự |
| `PROD_ADMIN_PASSWORD` | Có | production | Mật khẩu ADMIN đầu tiên; tối thiểu 12 ký tự; không commit |
| `PROD_ADMIN_NAME` | Không | production | Tên hiển thị; mặc định "Quản trị viên" |
| `NODE_ENV` | Tự động | tất cả | `production` trên Vercel |

`.env.example` chỉ chứa tên biến và giá trị mẫu, không chứa secret thật. `.env*` đã nằm trong `.gitignore`.

**GitHub secret hiện tại:** cấp **repository** gồm `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`, `DATABASE_URL`, `DIRECT_URL`, `SITE_URL`, `AUTH_SECRET`; cấp **environment `production`** gồm `PROD_ADMIN_USERNAME`, `PROD_ADMIN_PASSWORD`, `PROD_ADMIN_NAME`. `guard` yêu cầu đủ mười giá trị trên; thiếu thì mọi job deploy bị skip.

**Vì sao tách hai cấp:** `migrate` chạy trong environment `migration-approval` nên cần `DATABASE_URL` ở cấp repository (một job chỉ dùng được một environment); các biến còn lại không có lý do đó. `PROD_ADMIN_PASSWORD` là mật khẩu của tài khoản ADMIN duy nhất, nên nó **không** đặt ở cấp repository: bất kỳ workflow nào chạy code của repo cũng đọc được repo secret, còn environment secret chỉ job khai báo `environment: production` mới thấy.

**Vercel project env (khác GitHub secret):** `DATABASE_URL`, `POSTGRES_URL`, `DATABASE_URL_POOLED`, `PRISMA_DATABASE_URL`, và `AUTH_SECRET` (thêm ngày 2026-12-08). Vercel chỉ áp biến môi trường cho deployment mới, nên thêm biến xong phải deploy lại mới có hiệu lực.

**Giới hạn của `guard`:** bước kiểm tra đọc `GET /v9/projects/{id}/env` và chỉ thấy biến ở project scope; biến team-level shared env không được kiểm tra. Giá trị encrypted cũng không trả về nội dung, nên `guard` không kiểm tra được `AUTH_SECRET` dài ≥ 32 byte — việc đó do smoke production chứng minh (đăng nhập thật thành công).

---

## 4. Workflow CI

File: `.github/workflows/ci.yml`. Chạy trên push vào `main` và mọi pull request. Mọi job dùng Node 22 và `npm ci`; không cache `.next`.

| Job | Việc | Điều kiện xanh |
|---|---|---|
| `static` | `npm ci`, `npm run db:generate` (với `DATABASE_URL` giả), lint, typecheck, format:check, check:language, `npm audit --omit=dev --audit-level=high` | Không lỗi |
| `test` | `npm ci`, `npm test` (Vitest) | Toàn bộ unit pass |
| `build` | `npm ci`, `npm run db:generate`, `npm run build` (có `DATABASE_URL` giả), upload artifact `.next` | Build thành công |
| `e2e` | `npm ci`, tải artifact `.next`, `npx playwright install --with-deps chromium`, `npm run test:e2e` | Toàn bộ E2E route pass |
| `lighthouse` | Tải artifact `.next`, chạy `npx @lhci/cli autorun` trên `/login`, artifact `.lighthouseci` | Accessibility và CLS đạt; performance là `warn` |

Job `e2e` phụ thuộc `build` vì `playwright.config.ts` chạy `next start` và cần `.next` có sẵn. Job `lighthouse` đo `/login` (màn bổ sung) với `categories:performance` ở mức `warn`; gate PERF-01 cho màn làm bài nằm ở smoke production, xem [`PERFORMANCE.md`](PERFORMANCE.md) mục 3.3 và 3.6.

Run CI đầu tiên được kiểm chứng: `46122988347` (`https://github.com/khanhtung2410/test-site/actions/runs/46122988347`), bốn job `static`, `test`, `build`, `e2e` đều pass. Đây là bằng chứng workflow CI chạy được trên GitHub; không phải bằng chứng deploy production.

Branch protection trên `main` đã bật ngày 2026-11-26. Kiểm chứng 2026-12-21 bằng `gh api repos/khanhtung2410/test-site/branches/main/protection` (tài khoản có quyền admin): `required_approving_review_count=0`, `required_status_checks.strict=true`, `required_status_checks.contexts=["static","test","build","e2e"]`, `enforce_admins=true`, `required_linear_history=false`, `allow_force_pushes=false`, `allow_deletions=false`. Trước đó (2026-11-28) required checks đã được kích hoạt với 4 context khớp `ci.yml`; payload PUT/GET được ghi trong [`2026-11-28-ci-deployment.md`](reviews/2026-11-28-ci-deployment.md).

Các PR #7–#14 và #19 được merge với 0 review bằng quyền admin (ngoại lệ đã ghi). Kiểm chứng thực tế 2026-12-21 cho thấy `required_approving_review_count=0` và các PR gần đây (ví dụ #63–#95) cũng merge với 0 approval; đây là trạng thái/quy ước hiện tại, không phải "đã khôi phục approvals=1". Required status checks vẫn được áp dụng (`strict=true`, 4 context). Mọi tuyên bố về branch protection phải nêu rõ trạng thái này.

Kiểm chứng phải chạy từ trạng thái sạch: `rm -rf .next && npm ci` rồi mới chạy bộ check. **Lịch sử:** ở HEAD `39d4c2d`, script `tsc --noEmit` trả `EXIT=2` (`TS2304: Cannot find name 'LayoutProps'`) và ESLint 10 xung đột peer. **Hiện tại:** script là `next typegen && tsc --noEmit`, ESLint đã về `^9`, Dependabot `ignore` major cho `typescript`/`eslint`. Bộ check từ trạng thái sạch đã `EXIT=0`; output đầy đủ nằm trong [`2026-11-27-mentor-document-state.md`](reviews/2026-11-27-mentor-document-state.md) mục "Bổ sung sau fix". Repo đã có `npm test` (Vitest) và `npm run test:e2e` (Playwright); kết quả kiểm chứng từ trạng thái sạch được ghi trong báo cáo thực hiện task CI.

---

## 5. Workflow deploy

File: `.github/workflows/deploy.yml`. Chỉ chạy bằng GitHub Actions; không có `workflow_dispatch`, không deploy tay.

```text
CI hoàn thành trên main, conclusion = success
  └── guard: kiểm tra secret trong environment production
        ├── thiếu secret → mọi job skip (không deploy tay)
        ├── AUTH_SECRET thiếu trong Vercel project env → fail ngay
        └── đủ secret
              ├── migrate-check: prisma migrate status
              │     ├── không có migration mới → migrate skip
              │     └── có migration mới → job migrate (environment migration-approval)
              │           └── prisma migrate deploy
              └── bootstrap-admin: tạo đúng 1 tài khoản ADMIN (idempotent)
                    └── deploy (environment production)
                          └── vercel pull → vercel build --prod → vercel deploy --prebuilt --prod
                                ├── đảm bảo domain production trỏ đúng deployment mới (promote nếu cần)
                                ├── liveness check URL production
                                ├── production smoke: seed tạm → đăng nhập thật → Lighthouse mobile /attempts/<id> → assert
                                ├── smoke cleanup (if: always())
                                └── thất bại → rollback bằng POST /v9/projects/{id}/rollback/{dpl}
```

| Job | Environment | Vai trò |
|---|---|---|
| `guard` | `production` | Đọc secret; xuất `ready=true` khi đủ `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`, `DATABASE_URL`, `DIRECT_URL`, `SITE_URL`, `AUTH_SECRET`, `PROD_ADMIN_USERNAME`, `PROD_ADMIN_PASSWORD`; kiểm tra `AUTH_SECRET` có trong Vercel project env |
| `migrate-check` | `production` | `npx prisma migrate status`, xuất `pending` |
| `migrate` | `migration-approval` | `npx prisma migrate deploy` khi có migration pending; cần reviewer |
| `bootstrap-admin` | `production` | `npx tsx scripts/seed-prod-admin.ts` tạo đúng một ADMIN; chạy lại không đổi `passwordHash`/`locked`; username đã thuộc role khác thì dừng |
| `deploy` | `production` | Build và deploy Vercel prebuilt, đảm bảo domain production trỏ đúng deployment mới (promote nếu cần), liveness check, production smoke (auth + perf), cleanup, rollback chỉ khi smoke fail |

**Secret:** 7 secret hạ tầng ở cấp repository (`VERCEL_*`, `DATABASE_URL`, `DIRECT_URL`, `SITE_URL`, `AUTH_SECRET`); 3 secret `PROD_ADMIN_*` ở environment `production`. `migrate` cần `DATABASE_URL` trong `migration-approval` vì một job chỉ dùng được một environment.

**Điều kiện chạy job:** mọi job sau `guard` đều yêu cầu `needs.guard.result == 'success'` **và** `needs.guard.outputs.ready == 'true'`. Chỉ kiểm tra `outputs.ready` là không đủ: GitHub cho job có điều kiện `if` chạy tiếp khi job phía trước fail, nên bước `Check Vercel runtime environment` fail vẫn có thể đi tới deploy.

Khi không có migration pending, job `migrate` bị skip, và GitHub skip mọi job `needs` khi job đó không có `always()` trong điều kiện `if`. Vì vậy `bootstrap-admin` và `deploy` phải bắt đầu bằng `always() && !cancelled()`; điều kiện `if` của từng job vẫn tự kiểm tra `needs.<job>.result` để guard fail hoặc migrate fail vẫn chặn deploy.

Khi thiếu secret, `guard` ghi thông báo rõ và các job phía sau bị skip — không có bước nào chạy deploy. Checkout luôn dùng `github.event.workflow_run.head_sha` để deploy đúng commit đã qua CI. Guard chỉ nhận `workflow_run` có `event == 'push'` và `head_repository.full_name == github.repository`, nên PR từ fork (kể cả với branch `main`) không trigger deploy.

`vercel.json` đặt `"git": { "deploymentEnabled": false }` để Vercel không tự deploy khi push; file đã có trong repo. Mọi deploy đi qua workflow.

**Bằng chứng:** mỗi lần deploy phải lưu link run GitHub Actions và output smoke test. Không ghi "đã deploy" nếu không có link.

---

## 6. Migration

### 6.1. Quy tắc

- Mọi thay đổi schema phải có migration trong `prisma/migrations/`.
- Không sửa database production bằng tay; không dùng `prisma db push` cho production.
- Migration phải **tương thích ngược** với bản đang chạy: thêm cột nullable hoặc có default trước, backfill, rồi mới thêm ràng buộc.
- Migration phá vỡ tương thích phải chia thành nhiều PR và có kế hoạch rollback.
- Không dùng `--force-reset` (Prisma 7 chặn AI agent và có thể xóa dữ liệu).

### 6.2. Lệnh dự kiến

```bash
npm run db:migrate:dev        # local: tạo migration mới
npm run db:migrate:deploy     # production: áp dụng migration
npm run db:migrate:status     # kiểm tra trạng thái
npm run db:generate           # generate Prisma Client
npm run db:seed               # dữ liệu demo local/test
npx tsx scripts/seed-prod-admin.ts   # tạo admin đầu tiên cho production
```

Các script `db:create`, `db:generate`, `db:migrate:dev`, `db:migrate:deploy`, `db:migrate:extra`, `db:seed` đã có trong `package.json`. Admin production dùng `scripts/seed-prod-admin.ts` (đọc `DATABASE_URL`, `PROD_ADMIN_USERNAME`, `PROD_ADMIN_PASSWORD`, `PROD_ADMIN_NAME`), không dùng `npm run db:seed`: `prisma/seed.ts` chặn `NODE_ENV=production` và chỉ cho database local.

`seed-prod-admin.ts` có ba lớp chặn: từ chối database `localhost`/`127.0.0.1`/`[::1]` (chặn database local, không phân biệt production với staging), từ chối mật khẩu dưới 12 ký tự, và chỉ in `username` + `id` — không in mật khẩu.

Chạy lại là idempotent và **không sửa trạng thái đã có**: tài khoản đã là ADMIN thì giữ nguyên `passwordHash` và `locked` (khoá có chủ đích không bị mở lại khi deploy), script chỉ in `created=false locked=<giá trị>`. Nếu username đã tồn tại nhưng role khác ADMIN, script **dừng với lỗi** thay vì tự nâng quyền — người vận hành đổi secret hoặc xử lý thủ công.

### 6.3. Sửa dữ liệu cũ trước khi thêm ràng buộc `attempt_state_chk`

Migration `20261203154823_attempt_clock_hard_close` tạo ràng buộc
`attempt_state_chk` yêu cầu `submittedAt IS NULL OR submittedAt <= expiresAt`
với mọi dòng `SUBMITTED`/`EXPIRED`. Database có dữ liệu từ trước migration này
phải được sửa trước, nếu không `prisma migrate deploy` sẽ thất bại.

```bash
# 1. Dry run: chỉ đếm dòng lỗi, không ghi
node scripts/repair-attempt-submitted-at.mjs

# 2. Áp dụng: đặt submittedAt = LEAST(submittedAt, expiresAt)
node scripts/repair-attempt-submitted-at.mjs --apply

# 3. Xác nhận không còn dòng lỗi (found=0) rồi mới migrate
npm run db:migrate:deploy
```

Script đọc `DATABASE_URL`, idempotent: chạy lại khi đã sạch trả `found=0`,
`updated=0`.

### 6.4. Database local từng chạy nhánh thử `clientId` chưa merge

Nhánh thử A2 từng áp một migration `20261209150000_add_client_id_to_attempt_answer`
(migration này **không** có trong repo). Database nào đã chạy nó sẽ có cột
`AttemptAnswer.clientId` kiểu nullable, không default, kèm unique index sai
`AttemptAnswer_attemptId_clientId_key`, và một dòng lịch sử không còn file tương ứng.
Migration chính thức `20261209110000_attempt_answer_client_id` tự xóa cột/index sai
rồi thêm lại cột đúng, nhưng **không** xóa dòng lịch sử kia.

Với database dev/test bị ảnh hưởng, xóa đúng một dòng lịch sử rồi chạy lại deploy
(không dùng `migrate reset`):

```sql
DELETE FROM _prisma_migrations
WHERE migration_name = '20261209150000_add_client_id_to_attempt_answer';
```

Sau đó `npm run db:migrate:deploy` (hoặc `npm run db:migrate:extra`) và kiểm tra
`column_default` của `AttemptAnswer.clientId` là `''::text`, không còn unique index
`AttemptAnswer_attemptId_clientId_key`. Database chưa từng chạy nhánh thử không cần
bước này.

---

## 7. Smoke test production

`deploy.yml` chạy hai lớp sau khi deploy:

1. **Liveness check** (chỉ đọc): `GET /` và `GET /login` trả 200–399.
2. **Production smoke (auth + perf)**:
   - `scripts/smoke-perf.ts` seed tạm một giáo viên, một học viên, một đề, một lượt làm `IN_PROGRESS` trong DB production; ghi `.smoke/manifest.json`.
   - Đăng nhập thật qua `/login` bằng tài khoản học viên tạm (không dùng tài khoản người thật); chờ URL `/exams` bằng `expect(page).toHaveURL(/\/exams$/)` giống `e2e/helpers/auth.ts`, không chờ sự kiện `load`.
   - Nếu đăng nhập hoặc mở màn làm bài thất bại, script ghi `.smoke/login-failure.*` hoặc `.smoke/attempt-failure.*` (URL hiện tại, nội dung `role=alert`, console error, 500 ký tự đầu của body) rồi mới ném lỗi. Không ghi mật khẩu, cookie hay `AUTH_SECRET`; hàm chẩn đoán tự bắt lỗi để không che mất lỗi gốc.
   - Chạy Lighthouse mobile **13.7.0** (ghim đúng bản đã đo) trên `/attempts/<id>` 3 lần, lấy median; assert theo PERF-01 đến PERF-03 trong [`PERFORMANCE.md`](PERFORMANCE.md). Không chép lại ngưỡng ở đây.
   - Xoá dữ liệu tạm trong `finally`.
   - `scripts/smoke-cleanup.ts` chạy ở bước `if: always()` để xoá lại nếu bước trên bị kill hoặc lỗi; idempotent theo manifest.
   - Artifact `production-smoke` lưu report và các file `*-failure.*` 7 ngày; không chứa cookie hay đáp án.
   - Chỉ chạy trên `main` HEAD; không chạy trên PR/preview.
   - Không log `DATABASE_URL`, mật khẩu, cookie hay đáp án.

**Lỗi đã gặp ở run `47883175549`:** smoke dừng ở `page.waitForURL: Timeout 20000ms exceeded. waiting for navigation to "**/exams" until "load"`. Nguyên nhân không phải navigation chậm: `POST /login` trả **500** vì Vercel project thiếu `AUTH_SECRET`, nên `createSession()` ném lỗi và không có redirect. Đã thêm `AUTH_SECRET` vào Vercel project env và đổi bước chờ URL; deploy lại mới áp biến môi trường mới.

**Lỗi đã gặp ở run `51049461951` (Deploy #73, sha `7eff553`, PR #103, 2026-12-22):** các job `guard`, `migrate-check`, `bootstrap-admin` xanh, `migrate` skip; job `deploy` fail ở bước **Production smoke (auth + perf)**. Liveness check (`GET /` → 307, `GET /login` → 308) qua, và `guard` xác nhận `AUTH_SECRET` có trong Vercel project env (nên không phải lỗi thiếu `AUTH_SECRET` như run trước). Smoke-perf tạo lượt làm tạm `smoke-51049461951-1` trong database production, rồi Playwright điều hướng tới `/attempts/smoke-51049461951-1-attempt` nhận **HTTP 404** ("Không tìm thấy trang"), console `Failed to load resource: the server responded with a status of 404 ()`; smoke sinh artifact `attempt-failure` và rollback về `dpl_DyowcKcL2tfs3mt6cL9qeNwSXVAU`. Đã so với run xanh `52465657796` (sha `2ba8e1e`, 2026-12-29): cùng workflow, các job `guard/migrate-check/bootstrap-admin/deploy` đều xanh và bước **Production smoke (auth + perf)** pass. Từ log sẵn có chưa kết luận được nguyên nhân gốc duy nhất của 404 (khả năng phù hợp: deployment mới bị smoke nhưng route/attempt lookup không khớp trạng thái lúc đó; không có bằng chứng thiếu `AUTH_SECRET`/liveness fail). Nếu tái diễn, cần tải artifact `production-smoke` và đối chiếu deployment URL/DB target của run lỗi.

Nếu smoke fail: dừng, không thông báo hoàn thành; rollback theo mục 8. Cleanup có `continue-on-error: true` nên không kích hoạt rollback; nếu cleanup fail, kiểm tra `.smoke/manifest.json` và chạy lại `npm run smoke:cleanup`.

---

## 8. Rollback

1. Xác định deployment production đang lỗi trên Vercel Dashboard.
2. Chọn deployment trước đó còn tốt, bấm **Promote to Production** hoặc gọi Vercel REST API.
3. Nếu lỗi do migration: **không** chạy down migration tự động. Đánh giá migration có phá dữ liệu không; nếu có, khôi phục backup và mở PR sửa.
4. Ghi lại thời điểm, deployment ID, lý do và kết quả vào PR/issue tương ứng.
5. Chạy lại smoke test sau rollback.

### 8.1. API dùng trong workflow

```text
# Lấy deployment đang đứng sau domain production (qua alias của domain)
GET  https://api.vercel.com/v4/aliases?domain={domain}&teamId={org}&limit=100
     -> aliases[].deploymentId (lọc đúng aliases[].alias == domain)

# Resolve deployment id từ URL mà `vercel deploy` in ra
GET  https://api.vercel.com/v13/deployments/{deploymentHost}?teamId={org}
     -> id

# Đảm bảo domain production trỏ đúng deployment mới (promote nếu cần)
POST https://api.vercel.com/v10/projects/{projectId}/promote/{dpl}?teamId={org}
     Authorization: Bearer $VERCEL_TOKEN
     Content-Type: application/json
     body: {}

# Rollback
POST https://api.vercel.com/v9/projects/{id}/rollback/{dpl}?teamId={org}
     Authorization: Bearer $VERCEL_TOKEN
     Content-Type: application/json
     body: {}
```

Không dùng `npx vercel rollback` hay `npx vercel ls` trong workflow. Token ở đây là **team token**: mọi lệnh CLI gọi `GET /v2/user` trước và nhận `404 User not found`, nên `vercel rollback dpl_...` fail với `Error: User not found. (404)` dù deployment id hoàn toàn hợp lệ. Run `47883175549` là bằng chứng.

Kiểm chứng API ngày 2026-12-08 (không đổi production): `POST .../rollback/dpl_6BtJZg6rCjhHK895emuQLENkP6jW` trả `HTTP 422` với `Cannot rollback to this deployment, as it the current production deployment.` — endpoint đúng, token hợp lệ, chỉ từ chối vì đó là bản đang chạy. Trước đó cùng deployment id được `GET /v6/deployments?target=production` trả về, nên id không sai.

**Khi nào workflow rollback:** chỉ khi deployment mới đã lên production (`steps.vercel.outcome == 'success'`) **và** chính bước smoke fail. Nếu `vercel pull`/`vercel build`/`vercel deploy` fail thì bản đang chạy vẫn là bản cũ, nên rollback không có gì để làm và Vercel trả 422; bước rollback coi 422 là "không cần rollback" và thoát 0, các mã khác mới fail. HTTP code và deployment id được ghi vào `$GITHUB_STEP_SUMMARY`.

**Hai giới hạn đã biết:**

- Trước ngày 2026-12-31, bước lấy deployment "trước" dùng `GET /v6/deployments?...&limit=1`, trả deployment READY **mới nhất**, không phải deployment đang phục vụ traffic. Sau một lần rollback, bản vừa bị gỡ vẫn READY và mới hơn bản tốt, nên lần deploy sau sẽ bắt đúng bản lỗi đó. Ngày 2026-12-31, `deploy.yml` thay bằng `GET /v4/aliases?domain={domain}&teamId={org}` để lấy đúng deployment đang đứng sau domain production; id rollback giờ nhắm vào đúng deployment đó.
- Endpoint `/v9/projects/{id}/rollback` (và `/v9/projects/{id}/env`) trước đó được ghi nhận là không còn trong OpenAPI công bố của Vercel nhưng vẫn trả lời đúng (422 ở trên là bằng chứng). Riêng `/v4/aliases` và `/v10/projects/{id}/promote` hiện có trong tài liệu/OpenAPI chính thức (trường `aliases[].deploymentId`; promote nhận body JSON `{}` và trả 201/202, 422 nếu deployment không phải production target). Khi Vercel bỏ phiên bản cũ thì chuyển sang đường dẫn mới và chạy lại đúng phép thử 422 trước khi merge.

**Bước đảm bảo domain production (mới):** sau `vercel deploy --prebuilt --prod` và trước liveness check/smoke, workflow kiểm tra domain production (`SITE_URL`) có trỏ đúng deployment mới (so sánh id qua alias của domain). Nếu domain vẫn trỏ bản cũ, gọi `POST /v10/projects/{projectId}/promote/{dpl}` để promote deployment mới, rồi kiểm lại; nếu vẫn sai, job `deploy` fail trước smoke. Nếu domain đã trỏ đúng deployment mới, không promote. Bằng chứng của bước này cần một lần chạy deploy thật với log id domain và id deployment khớp.

Không rollback bằng cách revert commit rồi deploy lại nếu migration đã chạy; ưu tiên promote deployment cũ.

---

## 9. Vệ sinh dữ liệu thử trên production

Mọi dữ liệu tạo khi kiểm tra production phải được xóa ngay sau khi kiểm tra:

- Tài khoản tạm, câu hỏi tạm, đề tạm, lượt làm tạm.
- Nếu cần giữ một bản ghi làm bằng chứng, ghi rõ trong PR đó là bản ghi nào và ai chịu trách nhiệm xóa.
- Không để lại mật khẩu demo yếu trên production.
- Kiểm tra lại bằng truy vấn đếm trước khi kết thúc kiểm tra.

Smoke production tự xoá dữ liệu tạm; bước `if: always()` là lớp thứ hai. Sau mỗi lần chạy, kiểm tra lại bằng truy vấn đếm theo id trong manifest (manifest bị xoá khi cleanup thành công).

**Ngoại lệ có chủ đích:** đúng một tài khoản ADMIN do `scripts/seed-prod-admin.ts` tạo (hiện tại username `admin`) là tài khoản vận hành thật, không phải dữ liệu thử; không xoá. Id của tài khoản ghi trong `AI_LOG.md` như bằng chứng chạy hai lần của bootstrap, không ghi ở đây. Mật khẩu của tài khoản này không ghi trong repo hay tài liệu — lấy từ secret `PROD_ADMIN_PASSWORD` (environment `production`) và nên đổi qua UI sau lần đăng nhập đầu.

---

## 10. Trạng thái hiện tại

| Hạng mục | Trạng thái |
|---|---|
| Vercel project | Đã tạo (project id trong secret `VERCEL_PROJECT_ID`) |
| Database production | Đã tạo (PostgreSQL managed, có SSL) |
| `ci.yml` | Đã có năm job `static`, `test`, `build`, `e2e`, `lighthouse` |
| `deploy.yml` | Đã có trigger `workflow_run`, guard (kể cả kiểm tra Vercel env), bootstrap admin, liveness check, smoke production, cleanup, rollback qua REST API |
| `vercel.json` | Đã có (`git.deploymentEnabled: false`) |
| Smoke production | `scripts/smoke-perf.ts` + `scripts/smoke-cleanup.ts`; xem mục 7 để biết các lần fail/so sánh log |
| Secret | 7 ở cấp repository, 3 `PROD_ADMIN_*` ở environment `production`; đủ để `guard` chạy |
| Admin production | Đã tạo (`admin`, id `cmxe6sbrt0000dwwmzjyqmzgo`) |
| URL production | https://test-site-kappa-dusky.vercel.app |
| Lần deploy xanh gần nhất | [Deploy run 52465657796](https://github.com/khanhtung2410/test-site/actions/runs/52465657796) (success, 2026-12-29, SHA `2ba8e1e`, PR #137). CI tương ứng: [52465036782](https://github.com/khanhtung2410/test-site/actions/runs/52465036782). |

Khi có run deploy xanh, cập nhật bảng này và link run. Không ghi "đã deploy" nếu không có link.

---

## 11. Xử lý sự cố thường gặp

| Triệu chứng | Nguyên nhân thường gặp | Cách xử lý |
|---|---|---|
| `POST /login` trả 500, React error #441 | Vercel project env thiếu `AUTH_SECRET`; `createSession()` ném lỗi | Thêm `AUTH_SECRET` vào Vercel project env rồi deploy lại; `guard` đã kiểm tra biến này |
| `vercel rollback` báo `User not found. (404)` | Token là team token, CLI gọi `/v2/user` | Dùng `POST /v9/projects/{id}/rollback/{dpl}?teamId=...` như mục 8.1 |
| `vercel ls` / `vercel inspect` / `vercel logs` báo `not_linked` hoặc 404 | Thiếu `--scope`/`--project`, hoặc cùng lý do team token | Dùng REST API với `teamId` |
| Bootstrap admin báo `không chạy trên database localhost` | Chạy nhầm với `.env` local | Đặt `DATABASE_URL` production trong môi trường chạy, không dựa vào `.env` |
| Bootstrap admin báo `phải dài ít nhất 12 ký tự` | `PROD_ADMIN_PASSWORD` là mật khẩu demo | Đặt mật khẩu thật ≥ 12 ký tự trong secret |
| Build báo `PrismaClientInitializationError` | Chưa `prisma generate` hoặc thiếu `DATABASE_URL` | Kiểm tra bước generate trong build; kiểm tra env |
| Build báo bảng không tồn tại (`P2021`) | Chưa chạy migration | Chạy `prisma migrate deploy` trước/sau deploy theo quy trình |
| Học viên không lưu được đáp án | Lượt đã hết hạn hoặc mất mạng | Kiểm tra `expiresAt`, log action, trạng thái mạng |
| Nộp bài báo lỗi nhưng đã có điểm | Request thua trong race | Đọc lại lượt; không tạo điểm mới |
| Đăng nhập đúng nhưng bị đăng xuất | `sessionVersion` đổi do khóa/đổi vai trò/đặt lại mật khẩu | Đăng nhập lại; kiểm tra log admin |
| Rate limit chặn nhầm | Nhiều người dùng chung IP (Wi-Fi trường) | Điều chỉnh ngưỡng IP; ưu tiên đếm theo username |
