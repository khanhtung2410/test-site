# Code review — CI test job database (2026-12-03)

- **Skill:** systematic-debugging
- **Phạm vi:** job `test` trong `.github/workflows/ci.yml`, hai integration suite và đường migrate trên database sạch.
- **Base:** `0ec66136b9c802dd3d35431858de2fc55b44645e` | **Head:** `c3dffa4b7500d77199701bdd620f993683773429`
- **Prompt nguyên văn:** xem `AI_LOG.md` mục `2026-12-03 — CI test job fails without DATABASE_URL`.

## Phương pháp

Load skill `systematic-debugging` bằng id trước khi sửa. Phase 1: đọc stack trace từ output CI do người dùng cung cấp, chạy lại `npm test -- src/features/attempts/lib/attempt-schema.integration.test.ts` với `DATABASE_URL` bị xoá để tái hiện `EXIT=1`. Phase 2: so sánh job `test` với job `e2e` trong cùng file — job `e2e` có `services.postgres`, `env.DATABASE_URL` và bước `db:migrate:deploy`, job `test` không có cả ba. Phase 3: giả thuyết duy nhất là job `test` không cung cấp database cho `npm test`. Phase 4: viết script kiểm tra một lần (`check-ci-test-job.cjs`), chạy đỏ, sửa, chạy xanh; sau đó tạo database sạch `exam_ci_verify` để chạy migrate và toàn bộ test như CI.

## Phát hiện và quyết định

| # | Mức độ · file:line | Cách tái hiện / ảnh hưởng | Quyết định |
|---|---|---|---|
| 1 | Critical · `.github/workflows/ci.yml:37` (trước sửa) | Job `test` chạy `npm test` không có `env.DATABASE_URL` và không có service PostgreSQL. Hai suite integration gọi `getPrisma()` lúc import module nên fail ngay: `DATABASE_URL chưa được đặt`, 33 file pass / 2 file fail, EXIT=1. | **Accepted (sửa trong commit `c3dffa4`)** — thêm service `postgres:16` với `POSTGRES_DB=exam_test`, đặt `DATABASE_URL` ở mức job, chạy `db:migrate:deploy` trước `npm test`. |
| 2 | Important · `attempt-schema.integration.test.ts:28` (trước sửa) | Trên database sạch sau migrate, `cleanup()` xoá bảng `AttemptTimeAdjustment` đã bị loại khỏi schema và migration, gây lỗi `relation does not exist`. Lỗi này không xuất hiện trên database cũ còn bảng dư. | **Accepted (sửa trong commit `c3dffa4`)** — bỏ câu DELETE đó; các bảng còn lại vẫn được dọn. |
| 3 | Minor · script kiểm tra một lần | Script đọc CI YAML bằng `indexOf('  test:\n')` nhưng file đang dùng CRLF, nên trả FAIL cả sau khi đã sửa đúng. | **Rejected** — lỗi của script kiểm chứng, không phải lỗi repo; chuẩn hoá CRLF về LF trong script rồi chạy lại xanh bốn mục. |

## Không đánh giá

- Job `e2e`: vẫn có 13 ca chromium desktop timeout như đã ghi ở review trước; không đổi trong commit này.
- Deploy production: không có secret; không chạy.
- Skip integration test khi thiếu `DATABASE_URL` trên máy dev: design spec `2026-12-02-test-suite-coverage-design.md` có đề xuất này, nhưng chưa làm trong PR này. Người dùng local phải đặt `DATABASE_URL` rõ ràng như trước.

## Đối chiếu checklist với bằng chứng

| Tuyên bố | Test hoặc output | Kết quả |
|---|---|---|
| Cấu hình CI có service và env | `check-ci-test-job.cjs`: 4/4 PASS, EXIT=0 | đạt/pass |
| YAML hợp lệ | `js-yaml.load` đọc được `jobs.test.services.postgres`, `POSTGRES_DB=exam_test` | đạt/pass |
| Migrate trên DB sạch | `exam_ci_verify`: 3 migration áp dụng, EXIT=0 | đạt/pass |
| `npm test` như CI | `DATABASE_URL=exam_ci_verify npm test`: 35 file / 183 test, EXIT=0 | đạt/pass |
| Full check sau sửa | lint, typecheck, test, format:check, check:language, build đều EXIT=0 | đạt/pass |

## Output kiểm chứng

### Tái hiện lỗi trước sửa

```
COMMAND: npm test -- src/features/attempts/lib/attempt-schema.integration.test.ts  (DATABASE_URL unset)
Error: DATABASE_URL chưa được đặt
 ❯ Module.getPrisma src/features/shared/db.ts:14:32
 ❯ src/features/attempts/lib/attempt-schema.integration.test.ts:7:16
 Test Files  1 failed (1)
EXIT=1
```

### Script kiểm tra cấu hình CI

```
FAIL test job has postgres service        (trước sửa)
FAIL test job sets exam_test DATABASE_URL (trước sửa)
FAIL test job runs migrate deploy         (trước sửa)
FAIL migrate runs before npm test         (trước sửa)
EXIT=1

PASS test job has postgres service        (sau sửa)
PASS test job sets exam_test DATABASE_URL (sau sửa)
PASS test job runs migrate deploy         (sau sửa)
PASS migrate runs before npm test         (sau sửa)
EXIT=0
```

### Parse YAML và migrate trên database sạch

```
service image: postgres:16
service db: exam_test
DATABASE_URL: postgresql://postgres:postgres@localhost:5432/exam_test?schema=public
steps: Checkout | Setup Node | Install dependencies | Generate Prisma client | Prepare test database | Unit and integration tests
EXIT=0

Applying migration `20261201034417_init`
Applying migration `20261201171154_attempt_review_snapshot`
Applying migration `20261203154823_attempt_clock_hard_close`
All migrations have been successfully applied.
MIGRATE_EXIT=0
```

### npm test trên database sạch

```
RUN  v5.1.2 (local simulation: D:/thuc tap/test-site)

 Test Files  35 passed (35)
      Tests  183 passed (183)
   Duration  14.80s
TEST_EXIT=0
```

### Full check sau commit `c3dffa4`

```
02-lint: EXIT=0
03-typecheck: EXIT=0
04-test: EXIT=0
05-format-check: EXIT=0
06-check-language: EXIT=0
07-build: EXIT=0
```

## Giới hạn

- Không có quyền chạy GitHub Actions tại máy này; output CI trong prompt là của người dùng, không phải lần chạy của agent. Việc sửa được kiểm chứng bằng mô phỏng cấu hình và chạy local với database sạch, không phải bằng run CI xanh.
- Database `exam_ci_verify` đã bị xoá sau khi kiểm chứng; không dùng `prisma migrate reset`.
- Chưa thay đổi job `e2e`; E2E vẫn chưa đạt như ghi ở review trước.
- Script `check-ci-test-job.cjs` nằm ở thư mục tạm, không được commit; không có test thường trực protecting cấu hình CI này.

Link entry AI_LOG: `AI_LOG.md` mục `2026-12-03 — CI test job fails without DATABASE_URL`.
