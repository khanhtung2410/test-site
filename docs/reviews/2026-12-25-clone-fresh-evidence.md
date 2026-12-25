# Bằng chứng clone mới (clean-clone evidence) — 2026-12-25

## Mục đích

D1 của yêu cầu chỉnh sửa: bằng chứng clone mới từ `main` sạch phải được lưu trong repo, không chỉ để trong PR body (#108). File này ghi lại toàn bộ lệnh chạy và `EXIT=` của từng lệnh khi thực hiện quy trình clone mới theo [`README.md`](../README.md) mục 4.

## Nguồn bằng chứng

Output gốc được ghi lại từ [`PR #108 body`](https://github.com/khanhtung2410/test-site/pull/108) (mục "D1 clean-clone evidence"), sau khi entry AI_LOG cũ ở commit `af7a539` bị xóa nhầm ở commit `1eb3906` do viết lại mojibake. File này là bản sao trong repo để reader tự kiểm chứng mà không cần vào GitHub PR body.

## Thông tin chạy

- Thư mục clone sạch: `C:\Users\Hello\AppData\Local\Temp\opencode\test-site-clean` (fresh `git clone` từ `main`)
- Ngày chạy: 2026-12-24 (ghi lại từ PR #108 body)
- Môi trường: Windows, PostgreSQL 17.6 cài sẵn local, Node 22, npm 10
- Secret: `DATABASE_URL` và `AUTH_SECRET` được ẩn đi (không ghi vào repo)

## Các lệnh và EXIT=

```text
git clone https://github.com/khanhtung2410/test-site.git test-site-clean
cd test-site-clean
Copy-Item .env.example .env
# set DATABASE_URL to local postgres; set AUTH_SECRET to random non-example value
npm ci
EXIT=0

npm run db:create
EXIT=0 (exists exam_dev/exam_test/exam_e2e)

npm run db:generate
EXIT=0

npm run db:migrate:deploy
EXIT=0

npm run db:seed
EXIT=0

$env:DATABASE_URL="postgresql://<redacted>@localhost:5432/exam_test?schema=public"; npm test
Test Files 67 passed (67)
Tests 544 passed (544)
EXIT=0

$env:DATABASE_URL="postgresql://<redacted>@localhost:5432/exam_e2e?schema=public"; $env:AUTH_SECRET="<random>"; npm run db:migrate:deploy
EXIT=0

$env:DATABASE_URL="postgresql://<redacted>@localhost:5432/exam_e2e?schema=public"; $env:AUTH_SECRET="<random>"; npm run db:seed
EXIT=0

$env:DATABASE_URL="postgresql://<redacted>@localhost:5432/exam_e2e?schema=public"; $env:AUTH_SECRET="<random>"; npm run test:e2e
104 passed (4.2m)
EXIT=0
```

## Tóm tắt

| Lệnh | EXIT= | Ghi chú |
|---|---|---|
| `git clone` | 0 | Tạo bản sao sạch từ `main` |
| `npm ci` | 0 | Cài dependency từ lockfile |
| `npm run db:create` | 0 | Tạo `exam_dev`, `exam_test`, `exam_e2e` |
| `npm run db:generate` | 0 | Sinh Prisma Client |
| `npm run db:migrate:deploy` | 0 | Áp migration |
| `npm run db:seed` | 0 | Dữ liệu demo local/test |
| `npm test` (exam_test) | 0 | 67 file, 544 test |
| `npm run test:e2e` (exam_e2e) | 0 | 104 test, 4.2 phút |

## Ghi hạn

- Output trên là bản ghi lại từ PR #108 body, chưa chạy lại trên nhánh `docs/fix-d1-d4-demo-evidence`. Nếu cần xác nhận lại trên nhánh hiện hành, hãy chạy lại toàn bộ chuỗi lệnh trên từ thư mục clone sạch và dán output mới vào file này.
- Mật khẩu và secret được ẩn đi theo quy tắc bảo mật (không ghi `AUTH_SECRET`, `DATABASE_URL` thật vào repo).
