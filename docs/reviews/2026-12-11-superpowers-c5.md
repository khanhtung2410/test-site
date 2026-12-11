# Code review - Task 16 (C5) remove unused auth/exams mocks (2026-12-11)

- **Skill:** superpowers (self-review)
- **Pham vi:** Xoa `src/features/auth/mocks/` va `src/features/exams/mocks/` sau khi xac nhan khong con import runtime/src; cap nhat AI_LOG.
- **Base:** main sau #69 | **Head:** working tree tren nhanh `chore/c5-remove-unused-mocks`
- **Prompt nguyen van:** xem `AI_LOG.md` muc `2026-12-11 - C5: remove unused auth/exams mocks`.

## Phuong phap

- `rg "features/(auth|exams)/mocks" src` de xac nhan khong con tham chieu trong `src`.
- Tu review diff: chi la xoa file mock/test mock va them ghi chep.

## Phat hien va quyet dinh

| # | Muc do - file:line | Cach tai hien / anh huong | Quyet dinh |
|---|---|---|---|
| 1 | Minor - `src/features/auth/mocks/*`, `src/features/exams/mocks/*` | Mock khong con duoc app/runtime import; giu lai lam tang ma chet. | **Accepted (da sua)** - xoa ca hai thu muc. |

Khong co finding Critical/Important.

## Khong danh gia

- C3 (blocked).

## Doi chieu checklist voi bang chung

| Tuyen bo | Test hoac output | Ket qua |
|---|---|---|
| Khong con import mocks trong src | `rg "features/(auth|exams)/mocks" src` khong co output | dat |
| Full clean-state checks | se dan trong PR body / verify log | cho verify |

## Output kiem chung

```text
HEAD=c667dae97f7140f88454260b0483f8215b0e7617
BRANCH=chore/c5-remove-unused-mocks
STATUS=## chore/c5-remove-unused-mocks |  M AI_LOG.md |  D src/features/auth/mocks/session.test.ts |  D src/features/auth/mocks/session.ts |  D src/features/exams/mocks/exams.test.ts |  D src/features/exams/mocks/exams.ts |  D src/features/exams/mocks/mock-accessors.test.ts |  D src/features/exams/mocks/teacher-exams.ts | ?? docs/reviews/2026-12-11-superpowers-c5.md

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


 Test Files  61 passed (61)
      Tests  399 passed (399)
   Start at  13:25:11
   Duration  54.58s (environment 35%, setup 33%, tests 16%, import 11%, transform 4%, worker 1%)
EXIT=0

===== format-check =====
Checking formatting...
All matched files use Prettier code style!
EXIT=0

===== check-language =====
All tracked text files use Vietnamese and English letters only.
EXIT=0

===== build-prisma-generate =====

✔ Generated Prisma Client (7.10.1) to .\src\generated\prisma in 404ms


Prisma schema loaded from prisma\schema.prisma.
EXIT=0

===== build-next =====
- Environments: .env.production, .env
✓ Running next.config.ts took 211ms
- Cache Components enabled
- Partial Prefetching enabled

  Creating an optimized production build ...
✓ Compiled successfully in 13.0s
  Running TypeScript ...
  Finished TypeScript in 13.6s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/17) ...
  Generating static pages using 7 workers (4/17) 
  Generating static pages using 7 workers (8/17) 
  Generating static pages using 7 workers (12/17) 
✓ Generating static pages using 7 workers (17/17) in 2000ms
  Finalizing page optimization ...

Route (app)
┌ ○ /


○  (Static)             prerendered as static content
◐  (Partial Prerender)  prerendered as static HTML with dynamic server-streamed content
EXIT=0

RESULT=PASS
```

## Gioi han

- Khong chay e2e local (khong doi runtime behavior).

Link entry AI_LOG: `AI_LOG.md` muc `2026-12-11 - C5: remove unused auth/exams mocks`.
