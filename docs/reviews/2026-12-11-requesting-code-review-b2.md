# Code review - Task 9 (B2) concurrent submit/expiry (2026-12-11)

- **Skill:** requesting-code-review
- **Pham vi:** Test B2/K3 trong `src/features/attempts/lib/attempt-service.integration.test.ts` (2 submit song song, submit vs expire song song), doi ten test idempotent start, cap nhat AI_LOG va bang K1-K8.
- **Base:** `30850cd` | **Head:** working tree tren nhanh `test/b2-concurrent-submit-expiry`
- **Prompt nguyen van:** xem `AI_LOG.md` muc `2026-12-11 - B2: concurrent submit and expiry integration proof (K3)`.

## Phuong phap

- Tu review doc lap tren diff va doc lai source that: `attempt-service.integration.test.ts`, `attempt-service.ts`, `actions.ts`, `actions.integration.test.ts`, `docs/superpowers/plans/2026-12-09-checklist-dot-3-remediation.md` Task 9.
- Chay lai test muc tieu 3 lan va full clean-state verify.

## Phat hien va quyet dinh

| # | Muc do - file:line | Cach tai hien / anh huong | Quyet dinh |
|---|---|---|---|
| 1 | Important - `src/features/attempts/lib/attempt-service.integration.test.ts:586` | Ban dau test moi dung `seeded.correctOptionId` (ID option cua Question goc) khi tao `AttemptAnswer`; scoring dung snapshot option ID nen test FAIL (score=0) 2/2 lan. Day la loi test, khong phai bug K3. | **Accepted (da sua)** - doc snapshot option `isCorrect` tu `AttemptQuestion` va dung ID snapshot. |
| 2 | Minor - `src/features/attempts/lib/attempt-service.integration.test.ts:619` | Test goi truc tiep `finalizeAttempt` trong transaction service, khong di qua `submitAttemptAction`. Van bao ve race o finalize/DB nhung chua bao phu wiring action/session. | **Accepted (gioi han da ghi)** - khong mo rong scope Task 9; action da duoc cover boi integration test rieng va hanh vi khong doi. |

Khong co finding Critical.

## Khong danh gia

- Kiem tra `submitAttemptAction` end-to-end duoi race that (can harness session/redirect/clock control) - ngoai scope Task 9.
- B3/B4/C-series - chua lam.

## Doi chieu checklist voi bang chung

| Tuyen bo | Test hoac output | Ket qua |
|---|---|---|
| B2: 2 submit song song cho ket qua duy nhat | `attempt-service.integration.test.ts -t "song song"` 3 lan PASS | dat |
| B2: submit vs expire song song cho 1 trang thai cuoi | cung test file, 3 lan PASS | dat |
| Rename test cu theo plan | diff dong 274 | dat |
| Clean-state full checks | `b2-clean-verify.txt` tat ca EXIT=0 | dat |

## Output kiem chung

```text
===== targeted B2 (3 runs) =====
RUN 1 EXIT=0

 Test Files  1 passed (1)
      Tests  2 passed | 23 skipped (25)
   Start at  10:50:19
   Duration  1.27s (tests 50%, setup 23%, transform 14%, import 13%, worker 1%)



RUN 2 EXIT=0

 Test Files  1 passed (1)
      Tests  2 passed | 23 skipped (25)
   Start at  10:50:21
   Duration  1.14s (tests 60%, setup 24%, import 11%, transform 4%, worker 1%)



RUN 3 EXIT=0

 Test Files  1 passed (1)
      Tests  2 passed | 23 skipped (25)
   Start at  10:50:23
   Duration  1.08s (tests 57%, setup 25%, import 12%, transform 5%, worker 1%)

===== clean-state full verification =====
HEAD=30850cdfefe94a6194dcc448a07b310bd9dec85b
BRANCH=test/b2-concurrent-submit-expiry
STATUS=## test/b2-concurrent-submit-expiry |  M src/features/attempts/lib/attempt-service.integration.test.ts

===== clean-next =====
removed .next
EXIT=0

===== npm-ci =====

added 599 packages, and audited 606 packages in 2m

182 packages are looking for funding
  run `npm fund` for details

1 low severity vulnerability

To address all issues, run:
  npm audit fix

Run `npm audit` for details.
npm warn deprecated eslint@9.39.5: This version is no longer supported. Please see https://eslint.org/version-support for other options.
EXIT=0

===== lint =====
EXIT=0

===== typecheck-next-typegen =====
Generating route types...
✓ Types generated successfully
EXIT=0

===== typecheck-tsc =====
EXIT=0

===== test =====

 RUN  v5.1.2 D:/thuc tap/test-site


 Test Files  62 passed (62)
      Tests  395 passed (395)
   Start at  10:54:19
   Duration  33.18s (setup 41%, environment 26%, tests 18%, import 9%, transform 5%, worker 1%)
EXIT=0

===== format-check =====
Checking formatting...
All matched files use Prettier code style!
EXIT=0

===== check-language =====
All tracked text files use Vietnamese and English letters only.
EXIT=0

===== build-prisma-generate =====

✔ Generated Prisma Client (7.10.1) to .\src\generated\prisma in 252ms

Loaded Prisma config from prisma.config.ts.

Prisma schema loaded from prisma\schema.prisma.
EXIT=0

===== build-next =====
▲ Next.js 16.4.6 (Turbopack)
- Environments: .env.production, .env
✓ Running next.config.ts took 35ms
- Cache Components enabled
- Partial Prefetching enabled

  Creating an optimized production build ...
✓ Compiled successfully in 11.8s
  Running TypeScript ...
  Finished TypeScript in 7.8s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/17) ...
  Generating static pages using 7 workers (4/17) 
  Generating static pages using 7 workers (8/17) 
  Generating static pages using 7 workers (12/17) 
✓ Generating static pages using 7 workers (17/17) in 1114ms
  Finalizing page optimization ...

Route (app)
┌ ○ /
├ ○ /_not-found
├  /admin/users
├   /admin/users/[userId]
│ └ ◐ /admin/users/[userId]
├  /api/attempts/[attemptId]/answers
├  /api/attempts/[attemptId]/clock
├  /api/health
├   /attempts/[attemptId]
│ └ ◐ /attempts/[attemptId]
├   /attempts/[attemptId]/result
│ └ ◐ /attempts/[attemptId]/result
├  /exams
├ ○ /login
├  /results
├  /teacher/exams
├   /teacher/exams/[examId]
│ └ ◐ /teacher/exams/[examId]
├   /teacher/exams/[examId]/results
│ └ ◐ /teacher/exams/[examId]/results
├  /teacher/questions
├   /teacher/questions/[questionId]
│ └ ◐ /teacher/questions/[questionId]
└  /teacher/questions/new


○  (Static)             prerendered as static content
◐  (Partial Prerender)  prerendered as static HTML with dynamic server-streamed content
  (Dynamic)            server-rendered on demand
EXIT=0

RESULT=PASS
```

## Gioi han

- Khong chay `npm run test:e2e` local vi khong doi hanh vi app.
- Khong test truc tiep `submitAttemptAction` duoi race that.

Link entry AI_LOG: `AI_LOG.md` muc `2026-12-11 - B2: concurrent submit and expiry integration proof (K3)`.
