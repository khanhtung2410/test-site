# TRIỂN KHAI VÀ VẬN HÀNH PRODUCTION

> **Trạng thái:** Chưa có Vercel project, database production, secret hay URL. `deploy.yml` đã có liveness check, smoke production (seed tạm, đăng nhập thật, Lighthouse mobile trên màn làm bài), cleanup và rollback; chưa chạy vì thiếu secret. `vercel.json` đã có với `git.deploymentEnabled: false`.
> **Ngày:** 2026-11-26 (cập nhật 2026-12-07)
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
- [ ] GitHub Environment `production` đã tạo, chứa secret.
- [ ] GitHub Environment `migration-approval` có required reviewer.
- [ ] `AUTH_SECRET` production đã sinh bằng `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"`.
- [ ] Tên miền production đã chọn (TBD).

---

## 3. Biến môi trường

| Biến | Bắt buộc | Môi trường | Ghi chú |
|---|---:|---|---|
| `DATABASE_URL` | Có | local, test, e2e, production | Chuỗi kết nối PostgreSQL; production có SSL |
| `DIRECT_URL` | Không | production | Chỉ khi dùng connection pooler; dùng cho migration |
| `AUTH_SECRET` | Có | tất cả | Khóa ký JWT; tối thiểu 32 byte; không commit |
| `SITE_URL` | Có | production | Origin thật, dùng cho metadata và redirect |
| `NODE_ENV` | Tự động | tất cả | `production` trên Vercel |

`.env.example` chỉ chứa tên biến và giá trị mẫu, không chứa secret thật. `.env*` đã nằm trong `.gitignore`.

**GitHub Environment `production`:** `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`, `DATABASE_URL`, `DIRECT_URL` (dùng cho migration), `SITE_URL`. `guard` yêu cầu đủ cả sáu giá trị; thiếu thì mọi job deploy bị skip. Không đặt secret ở cấp repository.

---

## 4. Workflow CI

File: `.github/workflows/ci.yml`. Chạy trên push vào `main` và mọi pull request. Mọi job dùng Node 22 và `npm ci`; không cache `.next`.

| Job | Việc | Điều kiện xanh |
|---|---|---|
| `static` | `npm ci`, `npm run db:generate` (với `DATABASE_URL` giả), lint, typecheck, format:check, check:language, `npm audit --omit=dev --audit-level=high` | Không lỗi |
| `test` | `npm ci`, `npm test` (Vitest) | Toàn bộ unit pass |
| `build` | `npm ci`, `npm run db:generate`, `npm run build` (có `DATABASE_URL` giả), upload artifact `.next` | Build thành công |
| `e2e` | `npm ci`, tải artifact `.next`, `npx playwright install --with-deps chromium`, `npm run test:e2e` | Toàn bộ E2E route pass |

Job `e2e` phụ thuộc `build` vì `playwright.config.ts` chạy `next start` và cần `.next` có sẵn. Job `lighthouse` chưa có; dự kiến ở giai đoạn 5 theo [`PERFORMANCE.md`](PERFORMANCE.md).

Run CI đầu tiên được kiểm chứng: `46122988347` (`https://github.com/khanhtung2410/test-site/actions/runs/46122988347`), bốn job `static`, `test`, `build`, `e2e` đều pass. Đây là bằng chứng workflow CI chạy được trên GitHub; không phải bằng chứng deploy production.

Branch protection trên `main` **đã bật** ngày 2026-11-26: 1 approval review, dismiss stale review, conversation resolution, branch phải up-to-date (`strict=true`), cấm force push và xóa branch, áp dụng cả admin. Required status checks **đã active** từ 2026-11-28 với `contexts=["static","test","build","e2e"]` và `strict=true`, khớp đúng bốn tên job của `ci.yml`. Trước đó API trả `contexts=[]`; payload PUT và GET kiểm chứng sau PUT được ghi nguyên văn trong [`2026-11-28-ci-deployment.md`](reviews/2026-11-28-ci-deployment.md). Các trường khác vẫn giữ nguyên: `protected=true`, `reviews=1`, `enforce_admins=true`, `force_pushes=false`.

Ngoại lệ đã xảy ra: PR #7–#14 được merge với 0 review bằng quyền admin của tác giả. PR #19 cũng được merge bằng quyền admin của `khanhtung2410` lúc `2026-11-30T02:56:29Z` mà không có approval. Required checks vẫn được enforce trong lần merge đó: bốn job của run `46122988347` đều pass. Sau khi merge, protection được khôi phục `approvals=1`, `contexts=["static","test","build","e2e"]`, `strict=true`. Mọi tuyên bố về branch protection phải nêu rõ các ngoại lệ này.

Kiểm chứng phải chạy từ trạng thái sạch: `rm -rf .next && npm ci` rồi mới chạy bộ check. **Lịch sử:** ở HEAD `39d4c2d`, script `tsc --noEmit` trả `EXIT=2` (`TS2304: Cannot find name 'LayoutProps'`) và ESLint 10 xung đột peer. **Hiện tại:** script là `next typegen && tsc --noEmit`, ESLint đã về `^9`, Dependabot `ignore` major cho `typescript`/`eslint`. Bộ check từ trạng thái sạch đã `EXIT=0`; output đầy đủ nằm trong [`2026-11-27-mentor-document-state.md`](reviews/2026-11-27-mentor-document-state.md) mục "Bổ sung sau fix". Repo đã có `npm test` (Vitest) và `npm run test:e2e` (Playwright); kết quả kiểm chứng từ trạng thái sạch được ghi trong báo cáo thực hiện task CI.

---

## 5. Workflow deploy

File: `.github/workflows/deploy.yml`. Chỉ chạy bằng GitHub Actions; không có `workflow_dispatch`, không deploy tay.

```text
CI hoàn thành trên main, conclusion = success
  └── guard: kiểm tra secret trong environment production
        ├── thiếu secret → mọi job skip (không deploy tay)
        └── đủ secret
              ├── migrate-check: prisma migrate status
              │     ├── không có migration mới → migrate skip
              │     └── có migration mới → job migrate (environment migration-approval)
              │           └── prisma migrate deploy
              └── deploy (environment production)
                    └── vercel pull → vercel build --prod → vercel deploy --prebuilt --prod
                          ├── liveness check URL production
                          ├── production smoke: seed tạm → đăng nhập thật → Lighthouse mobile /attempts/<id> → assert
                          ├── smoke cleanup (if: always())
                          └── thất bại → vercel rollback deployment trước
```

| Job | Environment | Vai trò |
|---|---|---|
| `guard` | `production` | Đọc secret; xuất `ready=true` khi đủ `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`, `DATABASE_URL`, `DIRECT_URL`, `SITE_URL` |
| `migrate-check` | `production` | `npx prisma migrate status`, xuất `pending` |
| `migrate` | `migration-approval` | `npx prisma migrate deploy` khi có migration pending; cần reviewer |
| `deploy` | `production` | Build và deploy Vercel prebuilt, liveness check, production smoke (auth + perf), cleanup, rollback |

**Secret:** `guard` và `migrate-check` đọc secret từ `production`; `migrate` cần `DATABASE_URL` trong `migration-approval` vì một job chỉ dùng được một environment. Prisma sẽ được thêm ở giai đoạn 2; trước đó `migrate-check` trả `pending=false`.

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
npm run db:create-admin       # tạo admin đầu tiên cho production
```

Các script `db:create`, `db:generate`, `db:migrate:dev`, `db:migrate:deploy`, `db:migrate:extra`, `db:seed` đã có trong `package.json`. Script `db:create-admin` cho production chưa có.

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

---

## 7. Smoke test production

`deploy.yml` chạy hai lớp sau khi deploy:

1. **Liveness check** (chỉ đọc): `GET /` và `GET /login` trả 200–399.
2. **Production smoke (auth + perf)**:
   - `scripts/smoke-perf.ts` seed tạm một giáo viên, một học viên, một đề, một lượt làm `IN_PROGRESS` trong DB production; ghi `.smoke/manifest.json`.
   - Đăng nhập thật qua `/login` bằng tài khoản học viên tạm (không dùng tài khoản người thật).
   - Chạy Lighthouse mobile trên `/attempts/<id>` 3 lần, lấy median; assert Performance ≥ 0.85, Accessibility ≥ 0.90, CLS ≤ 0.1.
   - Xoá dữ liệu tạm trong `finally`.
   - `scripts/smoke-cleanup.ts` chạy ở bước `if: always()` để xoá lại nếu bước trên bị kill hoặc lỗi; idempotent theo manifest.
   - Artifact `production-smoke` lưu report 7 ngày; không chứa cookie hay đáp án.
   - Chỉ chạy trên `main` HEAD; không chạy trên PR/preview.
   - Không log `DATABASE_URL`, mật khẩu, cookie hay đáp án.

Nếu smoke fail: dừng, không thông báo hoàn thành; rollback theo mục 8. Cleanup có `continue-on-error: true` nên không kích hoạt rollback; nếu cleanup fail, kiểm tra `.smoke/manifest.json` và chạy lại `npm run smoke:cleanup`.

---

## 8. Rollback

1. Xác định deployment production đang lỗi trên Vercel Dashboard.
2. Chọn deployment trước đó còn tốt, bấm **Promote to Production** (hoặc dùng Vercel API với `VERCEL_TOKEN`).
3. Nếu lỗi do migration: **không** chạy down migration tự động. Đánh giá migration có phá dữ liệu không; nếu có, khôi phục backup và mở PR sửa.
4. Ghi lại thời điểm, deployment ID, lý do và kết quả vào PR/issue tương ứng.
5. Chạy lại smoke test sau rollback.

Không rollback bằng cách revert commit rồi deploy lại nếu migration đã chạy; ưu tiên promote deployment cũ.

---

## 9. Vệ sinh dữ liệu thử trên production

Mọi dữ liệu tạo khi kiểm tra production phải được xóa ngay sau khi kiểm tra:

- Tài khoản tạm, câu hỏi tạm, đề tạm, lượt làm tạm.
- Nếu cần giữ một bản ghi làm bằng chứng, ghi rõ trong PR đó là bản ghi nào và ai chịu trách nhiệm xóa.
- Không để lại mật khẩu demo yếu trên production.
- Kiểm tra lại bằng truy vấn đếm trước khi kết thúc kiểm tra.

Smoke production tự xoá dữ liệu tạm; bước `if: always()` là lớp thứ hai. Sau mỗi lần chạy, kiểm tra lại bằng truy vấn đếm theo id trong manifest (manifest bị xoá khi cleanup thành công).

---

## 10. Trạng thái hiện tại

| Hạng mục | Trạng thái |
|---|---|
| Vercel project | Chưa tạo |
| Database production | Chưa tạo |
| `ci.yml` | Đã có bốn job `static`, `test`, `build`, `e2e` và job `lighthouse` |
| `deploy.yml` | Đã có trigger `workflow_run`, liveness check, smoke production, cleanup, rollback; chưa có run thật |
| `vercel.json` | Đã có (`git.deploymentEnabled: false`) |
| Smoke production | Đã có `scripts/smoke-perf.ts` và `scripts/smoke-cleanup.ts`; chưa chạy production |
| Secret cho `production` và `migration-approval` | Chưa đặt; `guard` sẽ skip deploy |
| URL production | TBD |
| Lần deploy đầu tiên | Chưa có |

Khi có thông tin thật, cập nhật bảng này và link run deploy cuối cùng. Không ghi URL giả.

---

## 11. Xử lý sự cố thường gặp

| Triệu chứng | Nguyên nhân thường gặp | Cách xử lý |
|---|---|---|
| Build báo `PrismaClientInitializationError` | Chưa `prisma generate` hoặc thiếu `DATABASE_URL` | Kiểm tra bước generate trong build; kiểm tra env |
| Build báo bảng không tồn tại (`P2021`) | Chưa chạy migration | Chạy `prisma migrate deploy` trước/sau deploy theo quy trình |
| Học viên không lưu được đáp án | Lượt đã hết hạn hoặc mất mạng | Kiểm tra `expiresAt`, log action, trạng thái mạng |
| Nộp bài báo lỗi nhưng đã có điểm | Request thua trong race | Đọc lại lượt; không tạo điểm mới |
| Đăng nhập đúng nhưng bị đăng xuất | `sessionVersion` đổi do khóa/đổi vai trò/đặt lại mật khẩu | Đăng nhập lại; kiểm tra log admin |
| Rate limit chặn nhầm | Nhiều người dùng chung IP (Wi-Fi trường) | Điều chỉnh ngưỡng IP; ưu tiên đếm theo username |
