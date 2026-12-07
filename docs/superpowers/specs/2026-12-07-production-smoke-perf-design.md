# Thiết kế: Production smoke test có DB + đo hiệu năng màn làm bài

- **Ngày:** 2026-12-07
- **Trạng thái:** chờ duyệt
- **Phạm vi:** một PR, chạy sau deploy production, chỉ trên `main` HEAD
- **Liên quan:** [`AGENTS.md`](../../../AGENTS.md) mục 2 (K1, K2, K3, K5) và mục 7, [`docs/PERFORMANCE.md`](../../PERFORMANCE.md), [`docs/DEPLOY.md`](../../DEPLOY.md), [`docs/CONTRIBUTING.md`](../../CONTRIBUTING.md), [`.github/workflows/deploy.yml`](../../../.github/workflows/deploy.yml)

## 1. Bối cảnh

- `deploy.yml` hiện chỉ `curl` `/` và `/login` trên production: chứng minh site sống, nhưng không chứng minh màn làm bài hoạt động với một tài khoản thật và không đo hiệu năng.
- Job `lighthouse` trong CI chỉ đo `/login` (proxy), không phải màn làm bài, nên chưa thể hiện tiêu chí "Lighthouse mobile trên màn làm bài".
- Chủ dự án chọn hướng B: đo trên production sau deploy, chỉ chạy trên `main` HEAD để tiết kiệm tài nguyên. Job Lighthouse CI đo `/login` được giữ làm gate nhẹ trước merge.

## 2. Mục tiêu

1. Sau khi deploy, tự động seed tạm một giáo viên + học viên + đề + lượt làm `IN_PROGRESS` trong DB production.
2. Đăng nhập bằng form thật với tài khoản vừa tạo, mở `/attempts/<id>` bằng trình duyệt thật.
3. Chạy Lighthouse mobile trên màn làm bài, chặn deploy nếu Performance < 0.85, Accessibility < 0.90 hoặc CLS > 0.1.
4. Xoá sạch dữ liệu tạm sau khi đo, kể cả khi bước đo lỗi hoặc job bị huỷ.
5. Rollback về deployment production trước đó nếu smoke thất bại (tái dùng bước rollback hiện có).
6. Không log mật khẩu, cookie, `DATABASE_URL` hay đáp án đúng.

## 3. Không nằm trong phạm vi

- Không thay đổi logic chấm điểm, attempt, clock hay authorization (K1-K8).
- Không thêm endpoint "check answer" hay UI mới.
- Không chạy smoke này trên PR/preview; chỉ chạy trong `deploy.yml` khi CI của `main` xanh.
- Không tắt Vercel Preview (nếu cần tiết kiệm chỗ hơn nữa, làm PR riêng).
- Không sửa job `lighthouse` CI hiện có (vẫn đo `/login`).

## 4. Ràng buộc

- DB production: Vercel Postgres (Neon-backed); `DATABASE_URL` là URL pooled có SSL, `DIRECT_URL` là URL direct cho migration.
- Chỉ ghi/xoá dữ liệu qua `DATABASE_URL` production; mọi bản ghi có tag duy nhất theo `github.run_id`/`github.run_attempt`.
- Tài khoản là user tạm trong DB production (role `STUDENT`), đăng nhập qua `loginAction` thật; không dùng tài khoản của người thật.
- Cookie `exam_session` là httpOnly + secure; production chạy HTTPS. Không in cookie ra log.
- Playwright dùng Chrome có sẵn trên runner (`channel: 'chrome'`), Lighthouse dùng cùng Chrome hệ thống; không tải thêm browser để tiết kiệm.
- Cleanup hai lớp: `finally` trong script và bước `if: always()` trong workflow.
- Chỉ chữ Việt/Anh trong file mới; chạy `npm run check:language`.
- Không `prisma migrate reset`/`--force-reset`.

## 5. Phương án đã cân nhắc

| Quyết định | Chọn | Lý do / phương án bị loại |
|---|---|---|
| Nơi chạy | Production deploy (B) | Chủ dự án chọn; sát môi trường thật |
| Đăng nhập | Form thật qua Playwright (`channel: 'chrome'`) | Dùng đúng `loginAction`, không cần `AUTH_SECRET` production. Ký cookie bằng `jose` bị loại vì phải thêm secret và bỏ qua auth thật |
| Đo | `npx lighthouse` 3 lần, lấy median | Không thêm dependency; khớp chính sách median của `PERFORMANCE.md`. LHCI bị loại vì phải ghi cookie ra file cấu hình |
| Dữ liệu | Tái dùng `seedAttempt` (`e2e/helpers/attempt-fixture.ts`) | Đã được E2E kiểm chứng, id rõ ràng, cleanup theo khóa ngoại |
| Cleanup | `finally` + manifest `.smoke/manifest.json` + bước `if: always()` | Sống sót khi bước đo fail hoặc job bị huỷ giữa chừng |
| Gate trước merge | Giữ Lighthouse `/login` hiện có | Rẻ; perf màn làm bài là post-deploy theo lựa chọn B |

## 6. Thiết kế chi tiết

### 6.1 `scripts/smoke-perf.ts`

- Đọc env: `DATABASE_URL`, `SITE_URL`, `SMOKE_TAG` (mặc định `local-<timestamp>`).
- Gọi `seedAttempt({ questionCount: 5, answeredCount: 2 })` từ `e2e/helpers/attempt-fixture.ts`; ghi ngay `.smoke/manifest.json` chứa `studentUsername`, `examId`, `attemptId`, `questionIds` để bước cleanup sau đọc lại.
- Playwright chromium `channel: 'chrome'`:
  - `goto('/login')`, điền `Tên đăng nhập` / `Mật khẩu` (mật khẩu của fixture), bấm `Đăng nhập`, chờ URL `/exams`.
  - `goto('/attempts/<attemptId>')`, chờ trang render xong, đọc cookie `exam_session` từ context.
- Spawn `npx --yes lighthouse@12 <SITE_URL>/attempts/<id>` 3 lần bằng `spawnSync`, mỗi lần `--output=json --output-path=.smoke/report-<n>.json --only-categories=performance,accessibility --form-factor=mobile --throttling-method=simulate --quiet --extra-headers={"Cookie":"exam_session=..."}`. Cookie truyền qua tham số tiến trình, không in ra log.
- Parse 3 report; lấy median của `categories.performance.score`, `categories.accessibility.score`, `audits['cumulative-layout-shift'].numericValue`; in một dòng `performance=... accessibility=... cls=...`; exit 1 nếu dưới ngưỡng.
- `finally`: đóng browser, `fixture.cleanup()`, `DELETE FROM "LoginAttempt" WHERE username = $1`, xoá `.smoke/manifest.json`.

### 6.2 `scripts/smoke-cleanup.ts`

- Nếu `.smoke/manifest.json` tồn tại: xoá `Attempt` theo `attemptId`/`examId`, `Exam`, `Question`, `User`, `LoginAttempt` của `studentUsername`; xoá manifest. Idempotent, an toàn khi chạy nhiều lần.

### 6.3 `.github/workflows/deploy.yml`

- Thêm `DATABASE_URL: ${{ secrets.DATABASE_URL }}` vào `env` của job `deploy`.
- Sau bước `Deploy prebuilt bundle`, thêm:
  - `Production smoke` (timeout 15 phút): `npx tsx scripts/smoke-perf.ts` với `SMOKE_TAG=${{ github.run_id }}-${{ github.run_attempt }}`, `SITE_URL`, `DATABASE_URL`.
  - `Smoke cleanup` với `if: always()`: `npx tsx scripts/smoke-cleanup.ts`.
- Giữ `curl` liveness hiện có; giữ bước `Rollback on smoke failure` (`if: failure()`).
- Upload `.smoke/report-1.json` thành artifact `production-smoke` (retention 7 ngày) để có bằng chứng; report không chứa cookie hay đáp án.

### 6.4 Tài liệu

- `docs/PERFORMANCE.md`: thêm mục "Đo trên production" và bảng số mới; chỉ nơi đây chứa số.
- `docs/DEPLOY.md`: mô tả smoke, dữ liệu tạo/xoá, secret, rollback.
- `README.md`: lệnh chạy local.
- `AI_LOG.md`: entry theo mẫu, gồm prompt nguyên văn, phần tự kiểm chứng, "AI sai ở đâu", hạn chế.

## 7. Kiểm chứng

- Local: chạy `next dev` với `exam_dev`, `SMOKE_TAG=local1 DATABASE_URL=... SITE_URL=http://localhost:3000 npx tsx scripts/smoke-perf.ts`; kiểm tra exit 0 và DB sạch (`SELECT COUNT(*)` = 0 cho các bảng liên quan). Lưu ý cookie `secure` chỉ bật khi `NODE_ENV=production`, nên local dùng `next dev`.
- CI: PR chạy `lint`, `typecheck`, `format:check`, `check:language`, `build`, `test` (không chạy smoke).
- Deploy: run trên `main` phải xanh; dán link run deploy cuối cùng. Mọi kết luận kèm output `EXIT=`.

## 8. Rủi ro và giảm thiểu

- **Ghi DB production:** chỉ bản ghi có tag; cleanup hai lớp; nếu cleanup lỗi thì log rõ nhưng không chặn rollback (`continue-on-error: true`).
- **Độ trễ deploy:** poll `SITE_URL/login` tới 60 giây trước khi smoke.
- **Rate limit login:** chỉ một lần đăng nhập, username ngẫu nhiên.
- **Perf nhiễu:** 3 lần chạy, median theo `PERFORMANCE.md`; nếu vẫn fail thì rollback.
- **Runner thiếu Chrome:** fallback `npx playwright install chromium` và đặt `CHROME_PATH`.

## 9. Quyết định đã chốt

- "only deploy on head to save space": smoke chỉ chạy trên `main` HEAD (deploy.yml đã chỉ trigger từ `main`), không chạy trên PR. Thêm `vercel.json` với `git.deploymentEnabled: false` để Vercel không tự deploy khi push, chỉ deploy qua workflow.
- DB production: Vercel Postgres.
- Rollback: chỉ arm trên lần deploy xanh bình thường; không chạy một lần fail có kiểm soát để chứng minh rollback.
