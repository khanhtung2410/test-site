# Code review - Component tests cho QuestionBank va QuestionEditor (2026-12-06)

- **Skill:** requesting-code-review (self-review, no subagent dispatch allowed in task brief)
- **Pham vi:** src/features/teacher/components/QuestionBank.test.tsx, src/features/questions/components/QuestionEditor.test.tsx
- **Base:** 25bfda1 | **Head:** 1b21f63
- **Commit duoc review:** `1b21f63` (`test(questions): add teacher question bank and editor component tests`). Review file va entry AI_LOG nam trong chinh commit nay; ban sua tai lieu o finding Minor nam trong commit docs tiep theo, khong doi SHA duoc review.
- **Prompt nguyen van:** xem `AI_LOG.md` muc Task 2 component tests cho QuestionBank va QuestionEditor.

## Phuong phap

- Self-review cua implementer sau khi dat test xanh (GREEN).
- Doc lai source that `QuestionBank.tsx`, `QuestionEditor.tsx`, `src/features/questions/actions.ts`, `src/features/shared/action-state.ts` va hai file test.
- Doi chieu tung dong `file:line` trong bang phat hien voi file that truoc khi chot.
- Chay lai bo kiem tra tren working tree cua commit docs nay bang Node `spawnSync` (UTF-8, `NO_COLOR=1`), khong dung PowerShell redirection.

## Phat hien va quyet dinh

| # | Muc do · file:line | Cach tai hien / anh huong | Quyet dinh |
|---|---|---|---|
| 1 | Minor · `src/features/teacher/components/QuestionBank.test.tsx:64` | Truoc khi scope query: chay `npx vitest run src/features/teacher/components/QuestionBank.test.tsx`. `getByText('What is 2 + 2?')` nem "Found multiple elements" vi `QuestionBank` render ca desktop table va mobile card list cung mot row. Da sua bang `within(getTable()).getByText(...)`. | **Accepted (sua trong commit `1b21f63`)** |
| 2 | Minor · `src/features/teacher/components/QuestionBank.test.tsx:41` va `:118` | Truoc khi scope query: chay focused test. `getByRole('button', { name: 'Lưu trữ' })` khop ca nut trong table lan card list, nem "Found multiple elements". Da sua bang `within(table)` trong `getArchiveButton()` va `within(getTable()).getByRole(...)` o cuoi test pending. | **Accepted (sua trong commit `1b21f63`)** |
| 3 | Minor · `src/features/questions/components/QuestionEditor.test.tsx:80-105` | Test submit hien tai chi assert `saveQuestionAction` duoc goi va thong bao thanh cong; khong assert trang thai pending (nut bi disable / nhan "Dang luu...") trong khi action chua resolve. Tai hien: doc test tai `:80-105`, khong co mock Promise treo. | **Accepted (deferred: Task 3, branch `feat/teacher-question-e2e`)** |

## Khong danh gia

- Editor pending state, `fieldErrors` alert, chuyen SINGLE/MULTI, va xoa mot dap an: chua cover trong Task 2; deferred sang Task 3 (branch `feat/teacher-question-e2e`), khong implement trong fix round tai lieu nay.
- Error state cua `QuestionBank` (`Khong tai duoc du lieu`): khong the thao tac qua props hien tai; ghi o `## Gioi han`, khong danh gia la loi.
- Full suite `npm run test`: 9 file integration can PostgreSQL that; sandbox khong co `DATABASE_URL`, nen chi ghi nhan la environmental, khong phai loi cua Task 2.

## Doi chieu checklist voi bang chung

| Tuyen bo | Test hoac output | Ket qua |
|---|---|---|
| Focused test pass | `npx vitest run ...QuestionBank.test.tsx ...QuestionEditor.test.tsx` -> 2 files passed, 11 tests passed, `EXIT=0` (xem Output kiem chung) | Dat |
| Lint pass | `npm run lint` -> 0 errors, 6 warnings ton tai tu truoc, `EXIT=0` | Dat |
| Typecheck pass | `npm run typecheck` -> `next typegen && tsc --noEmit`, `EXIT=0` | Dat |
| Format pass | `npm run format:check` -> "All matched files use Prettier code style!", `EXIT=0` | Dat |
| Language pass | `npm run check:language` -> "All tracked text files use Vietnamese and English letters only.", `EXIT=0` | Dat |
| Build pass | `npm run build` -> compiled, 17/17 static pages, `EXIT=0` | Dat |
| Full suite | `npm run test` -> 222 passed, 2 skipped; 9 integration files failed vi `DATABASE_URL chua duoc dat`, `EXIT=1` | Khong thoa thuong (environmental, khong phai Task 2) |
| RED phase | Khong co output RED duoc luu; claim `EXIT=1`, 6 failed la "chua kiem chung" (xem `## Gioi han`) | Chua kiem chung |

## Output kiem chung

```text
$ npx vitest run src/features/teacher/components/QuestionBank.test.tsx src/features/questions/components/QuestionEditor.test.tsx

 RUN  v5.1.2 D:/thuc tap/test-site


 Test Files  2 passed (2)
      Tests  11 passed (11)
   Start at  11:09:44
   Duration  8.70s (environment 74%, setup 15%, tests 9%, transform 1%, import 1%)

EXIT=0
```

```text
$ npm run lint

> test-site@0.1.0 lint
> eslint


D:\thuc tap\test-site\src\features\shared\action-authorization.integration.test.ts
  161:14  warning  '_ids' is defined but never used  @typescript-eslint/no-unused-vars
  182:14  warning  '_ids' is defined but never used  @typescript-eslint/no-unused-vars
  192:14  warning  '_ids' is defined but never used  @typescript-eslint/no-unused-vars
  197:14  warning  '_ids' is defined but never used  @typescript-eslint/no-unused-vars
  202:14  warning  '_ids' is defined but never used  @typescript-eslint/no-unused-vars
  207:14  warning  '_ids' is defined but never used  @typescript-eslint/no-unused-vars

✖ 6 problems (0 errors, 6 warnings)

EXIT=0
```

```text
$ npm run typecheck

> test-site@0.1.0 typecheck
> next typegen && tsc --noEmit

Generating route types...
✓ Types generated successfully
EXIT=0
```

```text
$ npm run format:check

> test-site@0.1.0 format:check
> prettier --check .

Checking formatting...
All matched files use Prettier code style!
EXIT=0
```

```text
$ npm run check:language

> test-site@0.1.0 check:language
> node scripts/check-language.mjs

All tracked text files use Vietnamese and English letters only.
EXIT=0
```

Ghi chu: ky hieu route dong (ma U+0192) trong output goc cua `next build` duoc chuan hoa thanh `f` de `npm run check:language` sach; phan con lai giu nguyen.

```text
$ npm run build

> test-site@0.1.0 build
> next build

▲ Next.js 16.4.6 (Turbopack)
- Environments: .env
✓ Running next.config.ts took 219ms
- Cache Components enabled
- Partial Prefetching enabled

  Creating an optimized production build ...
✓ Compiled successfully in 3.5s
  Running TypeScript ...
  Finished TypeScript in 11.2s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/17) ...
  Generating static pages using 7 workers (4/17) 
  Generating static pages using 7 workers (8/17) 
  Generating static pages using 7 workers (12/17) 
✓ Generating static pages using 7 workers (17/17) in 2.8s
  Finalizing page optimization ...

Route (app)
┌ ○ /
├ ○ /_not-found
├ f /admin/users
├   /admin/users/[userId]
│ └ ◐ /admin/users/[userId]
├ f /api/attempts/[attemptId]/answers
├ f /api/attempts/[attemptId]/clock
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

EXIT=0
```

```text
$ npm run test

> test-site@0.1.0 test
> vitest run


 RUN  v5.1.2 D:/thuc tap/test-site

 ❯ src/features/attempts/queries.integration.test.ts (0 test)
 ❯ src/features/users/actions.integration.test.ts (0 test)
 ❯ src/features/attempts/actions.integration.test.ts (0 test)
 ❯ src/features/auth/actions.integration.test.ts (0 test)
 ❯ src/features/shared/ownership.integration.test.ts (0 test)
 ❯ src/features/shared/action-authorization.integration.test.ts (0 test)
 ❯ src/features/auth/session-revocation.integration.test.ts (0 test)
 ❯ src/features/attempts/lib/attempt-schema.integration.test.ts (0 test)
 ❯ src/features/attempts/lib/attempt-service.integration.test.ts (0 test)

 Test Files  9 failed | 44 passed | 1 skipped (54)
      Tests  222 passed | 2 skipped (224)
   Start at  11:11:40
   Duration  114.91s (setup 47%, environment 40%, tests 7%, transform 3%, import 3%, worker 1%)

    Isolate  54 workers spawned · ~5.83s startup each (spawn + environment, per file)
             at least ~39.14s faster with isolate: false — reuses workers across files instead of one per file


⎯⎯⎯⎯⎯⎯ Failed Suites 9 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  src/features/attempts/actions.integration.test.ts [ src/features/attempts/actions.integration.test.ts ]
Error: DATABASE_URL chưa được đặt
 ❯ Module.getPrisma src/features/shared/db.ts:14:32
     12|
     13|   const connectionString = process.env.DATABASE_URL;
     14|   if (!connectionString) throw new Error('DATABASE_URL chưa được đặt');
       |                                ^
     15|
     16|   const prisma = new PrismaClient({ adapter: new PrismaPg({ connection…
 ❯ src/features/attempts/actions.integration.test.ts:31:16

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/9]⎯

 FAIL  src/features/attempts/queries.integration.test.ts [ src/features/attempts/queries.integration.test.ts ]
Error: DATABASE_URL chưa được đặt
 ❯ Module.getPrisma src/features/shared/db.ts:14:32
     12|
     13|   const connectionString = process.env.DATABASE_URL;
     14|   if (!connectionString) throw new Error('DATABASE_URL chưa được đặt');
       |                                ^
     15|
     16|   const prisma = new PrismaClient({ adapter: new PrismaPg({ connection…
 ❯ src/features/attempts/queries.integration.test.ts:29:16

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/9]⎯

 FAIL  src/features/auth/actions.integration.test.ts [ src/features/auth/actions.integration.test.ts ]
Error: DATABASE_URL chưa được đặt
 ❯ Module.getPrisma src/features/shared/db.ts:14:32
     12|
     13|   const connectionString = process.env.DATABASE_URL;
     14|   if (!connectionString) throw new Error('DATABASE_URL chưa được đặt');
       |                                ^
     15|
     16|   const prisma = new PrismaClient({ adapter: new PrismaPg({ connection…
 ❯ src/features/auth/actions.integration.test.ts:32:16

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[3/9]⎯

 FAIL  src/features/auth/session-revocation.integration.test.ts [ src/features/auth/session-revocation.integration.test.ts ]
Error: DATABASE_URL chưa được đặt
 ❯ Module.getPrisma src/features/shared/db.ts:14:32
     12|
     13|   const connectionString = process.env.DATABASE_URL;
     14|   if (!connectionString) throw new Error('DATABASE_URL chưa được đặt');
       |                                ^
     15|
     16|   const prisma = new PrismaClient({ adapter: new PrismaPg({ connection…
 ❯ src/features/auth/session-revocation.integration.test.ts:33:16

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[4/9]⎯

 FAIL  src/features/shared/action-authorization.integration.test.ts [ src/features/shared/action-authorization.integration.test.ts ]
Error: DATABASE_URL chưa được đặt
 ❯ Module.getPrisma src/features/shared/db.ts:14:32
     12|
     13|   const connectionString = process.env.DATABASE_URL;
     14|   if (!connectionString) throw new Error('DATABASE_URL chưa được đặt');
       |                                ^
     15|
     16|   const prisma = new PrismaClient({ adapter: new PrismaPg({ connection…
 ❯ src/features/shared/action-authorization.integration.test.ts:45:16

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[5/9]⎯

 FAIL  src/features/shared/ownership.integration.test.ts [ src/features/shared/ownership.integration.test.ts ]
Error: DATABASE_URL chưa được đặt
 ❯ Module.getPrisma src/features/shared/db.ts:14:32
     12|
     13|   const connectionString = process.env.DATABASE_URL;
     14|   if (!connectionString) throw new Error('DATABASE_URL chưa được đặt');
       |                                ^
     15|
     16|   const prisma = new PrismaClient({ adapter: new PrismaPg({ connection…
 ❯ src/features/shared/ownership.integration.test.ts:37:16

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[6/9]⎯

 FAIL  src/features/users/actions.integration.test.ts [ src/features/users/actions.integration.test.ts ]
Error: DATABASE_URL chưa được đặt
 ❯ Module.getPrisma src/features/shared/db.ts:14:32
     12|
     13|   const connectionString = process.env.DATABASE_URL;
     14|   if (!connectionString) throw new Error('DATABASE_URL chưa được đặt');
       |                                ^
     15|
     16|   const prisma = new PrismaClient({ adapter: new PrismaPg({ connection…
 ❯ src/features/users/actions.integration.test.ts:25:16

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[7/9]⎯

 FAIL  src/features/attempts/lib/attempt-schema.integration.test.ts [ src/features/attempts/lib/attempt-schema.integration.test.ts ]
Error: DATABASE_URL chưa được đặt
 ❯ Module.getPrisma src/features/shared/db.ts:14:32
     12|
     13|   const connectionString = process.env.DATABASE_URL;
     14|   if (!connectionString) throw new Error('DATABASE_URL chưa được đặt');
       |                                ^
     15|
     16|   const prisma = new PrismaClient({ adapter: new PrismaPg({ connection…
 ❯ src/features/attempts/lib/attempt-schema.integration.test.ts:7:16

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[8/9]⎯

 FAIL  src/features/attempts/lib/attempt-service.integration.test.ts [ src/features/attempts/lib/attempt-service.integration.test.ts ]
Error: DATABASE_URL chưa được đặt
 ❯ Module.getPrisma src/features/shared/db.ts:14:32
     12|
     13|   const connectionString = process.env.DATABASE_URL;
     14|   if (!connectionString) throw new Error('DATABASE_URL chưa được đặt');
       |                                ^
     15|
     16|   const prisma = new PrismaClient({ adapter: new PrismaPg({ connection…
 ❯ src/features/attempts/lib/attempt-service.integration.test.ts:13:16

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[9/9]⎯

EXIT=1
```

## Gioi han

- RED phase: khong co output `EXIT=1` nao duoc luu lai. Task 2 chi them test, khong doi behavior production, nen mot RED that do thieu behavior khong the tai hien. Lan chay `EXIT=1` ban dau la vong lap viet test (query trung o desktop table va mobile card list), khong phai do thieu production behavior. Vi vay claim "RED: 6 failed" duoc ghi la **chua kiem chung**.
- Full suite `npm run test` can PostgreSQL that qua `DATABASE_URL`; sandbox khong co bien nay nen 9 file integration fail. Khong the xac minh integration trong moi truong nay.
- Error state cua `QuestionBank` khong the kich hoat qua props hien tai; khong nam trong pham vi Task 2.

Link entry AI_LOG: `AI_LOG.md` muc Task 2 component tests cho QuestionBank va QuestionEditor.
