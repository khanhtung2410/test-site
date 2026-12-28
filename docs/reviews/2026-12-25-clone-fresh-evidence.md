# Bằng chứng clone mới (clean-clone evidence) - 2026-12-28

## Mục đích

D1: bằng chứng chạy mới từ thư mục clone sạch trên `main` sau khi PR #125 đã merge. File này thay bản ghi chép lại từ PR #108.

## Thông tin chạy

- Thư mục clone sạch: `C:\Users\Hello\AppData\Local\Temp\opencode\d1-clean` (fresh `git clone` từ `origin/main`)
- Commit: `1e49523` (`fix: address review findings B1-B4 for FR-24 and FR-27 (#125)`)
- Ngày chạy: 2026-12-28
- Môi trường: Windows, PostgreSQL local, Node/npm local
- Secret: `DATABASE_URL` và `AUTH_SECRET` lấy từ `.env` local, không ghi vào repo/log công khai.

## Lệnh đã chạy (theo yêu cầu D1)

1. `git clone ...` (clone sạch)
2. `Copy-Item .env.example .env` + đặt `DATABASE_URL`/`AUTH_SECRET` local (ẩn)
3. `npm ci`
4. `npm run db:create`
5. `npm run db:generate`
6. `npm run db:migrate:deploy` (exam_dev)
7. `npm run db:seed` (exam_dev)
8. `npm test` (exam_test)
9. `npm run build` (cần cho Playwright production webServer)
10. `npm run db:migrate:deploy` + `npm run db:seed` (exam_e2e)
11. `npm run test:e2e` (exam_e2e)

## Output và EXIT từng lệnh

### npm ci

```text
added 604 packages, and audited 611 packages in 4m

184 packages are looking for funding
  run `npm fund` for details

1 low severity vulnerability

To address all issues, run:
  npm audit fix

Run `npm audit` for details.
npm warn deprecated eslint@9.39.5: This version is no longer supported. Please see https://eslint.org/version-support for other options.

EXIT=0 (252.6s)
```

### npm run db:create

```text
> test-site@0.1.0 db:create
> node scripts/create-databases.mjs

exists exam_dev
exists exam_test
exists exam_e2e

EXIT=0 (2.4s)
```

### npm run db:generate

```text
> test-site@0.1.0 db:generate
> prisma generate


✔ Generated Prisma Client (7.10.1) to .\src\generated\prisma in 310ms

Loaded Prisma config from prisma.config.ts.

Prisma schema loaded from prisma\schema.prisma.

EXIT=0 (7.6s)
```

### npm run db:migrate:deploy (exam_dev)

```text
> test-site@0.1.0 db:migrate:deploy
> prisma migrate deploy

Datasource "db": PostgreSQL database "exam_dev", schema "public" at "localhost:5432"

6 migrations found in prisma/migrations


No pending migrations to apply.
Loaded Prisma config from prisma.config.ts.

Prisma schema loaded from prisma\schema.prisma.
┌─────────────────────────────────────────────────────────┐
│  Update available 7.10.1 -> 8.0.1                       │
│                                                         │
│  This is a major update - please follow the guide at    │
│  https://pris.ly/d/major-version-upgrade                │
│                                                         │
│  Run the following to update                            │
│    npm i --save-dev prisma@latest                       │
│    npm i @prisma/client@latest                          │
└─────────────────────────────────────────────────────────┘

EXIT=0 (4.7s)
```

### npm run db:seed (exam_dev)

```text
> test-site@0.1.0 db:seed
> prisma db seed

Running seed command `tsx prisma/seed.ts` ...
{"users":31,"tags":3,"questions":31,"exams":27,"attempts":14,"attemptQuestions":41,"attemptOptions":99,"attemptAnswers":27,"loginAttempts":1102}

The seed command has been executed.
Loaded Prisma config from prisma.config.ts.


EXIT=0 (7.0s)
```

### npm test (exam_test)

```text
> test-site@0.1.0 test
> vitest run


 RUN  v5.1.2 C:/Users/Hello/AppData/Local/Temp/opencode/d1-clean


 Test Files  75 passed (75)
      Tests  681 passed (681)
   Start at  12:52:40
   Duration  102.10s (setup 38%, environment 26%, tests 24%, import 8%, transform 3%, worker 1%)


EXIT=0 (106.1s)
```

### npm run build (clean clone)

```text
> test-site@0.1.0 build
> prisma generate && next build


✔ Generated Prisma Client (7.10.1) to .\src\generated\prisma in 387ms

▲ Next.js 16.5.1 (Turbopack)
- Environments: .env
✓ Running next.config.ts took 117ms
- Cache Components enabled
...[đã rút gọn 31 dòng giữa, giữ đầu/cuối]...
├ f /exams
├ ○ /login
├ f /results
├ f /teacher/classes
├   /teacher/classes/[classId]
│ └ ◐ /teacher/classes/[classId]
├ f /teacher/exams
├   /teacher/exams/[examId]
│ └ ◐ /teacher/exams/[examId]
├   /teacher/exams/[examId]/results
│ └ ◐ /teacher/exams/[examId]/results
├ f /teacher/questions
├   /teacher/questions/[questionId]
│ └ ◐ /teacher/questions/[questionId]
├ f /teacher/questions/import
└ f /teacher/questions/new


○  (Static)             prerendered as static content
◐  (Partial Prerender)  prerendered as static HTML with dynamic server-streamed content
f  (Dynamic)            server-rendered on demand

Loaded Prisma config from prisma.config.ts.

Prisma schema loaded from prisma\schema.prisma.
⚠ Warning: Next.js ignored package-lock.json in C:\Users\Hello because it is outside the current Git repository (C:\Users\Hello\AppData\Local\Temp\opencode\d1-clean).
 To use this directory, set `turbopack.root` in your Next.js config.


EXIT=0 (48.5s)
```

### npm run db:migrate:deploy (exam_e2e)

```text
> test-site@0.1.0 db:migrate:deploy
> prisma migrate deploy

Datasource "db": PostgreSQL database "exam_e2e", schema "public" at "localhost:5432"

6 migrations found in prisma/migrations


No pending migrations to apply.
Loaded Prisma config from prisma.config.ts.

Prisma schema loaded from prisma\schema.prisma.

EXIT=0 (3.8s)
```

### npm run db:seed (exam_e2e)

```text
> test-site@0.1.0 db:seed
> prisma db seed

Running seed command `tsx prisma/seed.ts` ...
{"users":10,"tags":8,"questions":11,"exams":58,"attempts":8,"attemptQuestions":18,"attemptOptions":48,"attemptAnswers":17,"loginAttempts":1541}

The seed command has been executed.
Loaded Prisma config from prisma.config.ts.


EXIT=0 (5.6s)
```

### npm run test:e2e (exam_e2e, clean clone)

```text
> test-site@0.1.0 test:e2e
> playwright test


Running 108 tests using 4 workers

  ok   3 [chromium] › e2e\admin-classes.spec.ts:74:1 › giao vien truy cap /admin/classes nhan 404 chung (7.8s)
  ok   2 [chromium] › e2e\attempt-edge-cases.spec.ts:54:1 › đề bị ẩn giữa lượt: vào thẳng URL lượt đang làm nhận 404 (10.9s)
  ok   5 [chromium] › e2e\attempt-edge-cases.spec.ts:69:1 › đề bị ẩn giữa lượt: đồng bộ /clock nhận 404, rời sang /exams và hiện thông báo (7.7s)
  ok   1 [chromium] › e2e\attempt-edge-cases.spec.ts:6:1 › hai tab nộp cùng lúc: một bản ghi điểm và cùng kết quả (17.1s)
...[đã rút gọn 97 dòng giữa, giữ đầu/cuối]...
  ok 100 [pixel7] › e2e\shared-layout.spec.ts:705:1 › a teacher-created exam appears for the student (7.8s)
  ok 104 [pixel7] › e2e\student-attempt.spec.ts:37:1 › tải lại trang giữ nguyên đáp án đã lưu (4.4s)
  ok 107 [pixel7] › e2e\teacher-questions.spec.ts:103:1 › teacher thấy danh sách câu hỏi thật từ seed (2.5s)
  ok 103 [pixel7] › e2e\student-attempt.spec.ts:10:1 › học viên bắt đầu, trả lời, nộp bài và thấy kết quả thật (7.9s)
  ok 106 [pixel7] › e2e\student-attempt.spec.ts:119:1 › hết giờ thì chuyển sang trang kết quả (7.2s)
  ok 108 [pixel7] › e2e\teacher-questions.spec.ts:114:1 › teacher mở câu hỏi, sửa và lưu thật vào máy chủ (2.5s)
  ok 105 [pixel7] › e2e\student-attempt.spec.ts:56:1 › đáp án chọn ngoại tuyến được đẩy lên khi có mạng lại (20.6s)

  108 passed (3.9m)
[WebServer] ⚠ Warning: Next.js ignored package-lock.json in C:\Users\Hello because it is outside the current Git repository (C:\Users\Hello\AppData\Local\Temp\opencode\d1-clean).
[WebServer]  To use this directory, set `outputFileTracingRoot` in your Next.js config.
[WebServer] 
(node:5024) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:19500) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:2920) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:15996) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:9124) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:9164) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:8428) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:13848) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)

EXIT=0 (237.4s)
```


## Tóm tắt

| Lệnh | EXIT |
|---|---|
| `npm ci` | 0 |
| `npm run db:create` | 0 |
| `npm run db:generate` | 0 |
| `npm run db:migrate:deploy` (exam_dev) | 0 |
| `npm run db:seed` (exam_dev) | 0 |
| `npm test` (exam_test) | 0 |
| `npm run build` (clean clone) | 0 |
| `npm run db:migrate:deploy` (exam_e2e) | 0 |
| `npm run db:seed` (exam_e2e) | 0 |
| `npm run test:e2e` (exam_e2e) | 0 |

## Ghi chú

- Đây là output chạy thật ngày 2026-12-28 từ clone sạch, không phải bản chép từ PR body.
- Đã thêm bước `npm run build` trước E2E vì Playwright dùng production server (`next start`); bước này không có trong danh sách tối thiểu D1 nhưng cần để E2E chạy được.
- Mật khẩu/secret/connection string đã được ẩn.
