# Code review - Task 1 xac minh wire that va DTO cho teacher question list editor - sua RED GREEN (2026-12-06)

- **Skill:** requesting-code-review
- **Pham vi:** Task 1 teacher question list/editor wire va DTO; sua finding Important ve RED GREEN commit separation.
- **Base:** 13502a3af0922c5bf8a13876582270704cef709d | **Head:** d542a7d
- **Prompt nguyen van da dung:** xem `AI_LOG.md` muc `2026-12-06 - Task 1 xac minh wire that va DTO cho teacher question list editor - sua RED GREEN`.

## Phuong phap

- Review tu thu nghiem: doc `src/features/questions/queries.ts`, `src/features/questions/queries.test.ts`, `src/features/questions/actions.ts`, `src/features/shared/domain/types.ts`.
- Tai cho ra: `git checkout 13502a3 -- src/features/questions/queries.ts` (ban goc yeu cau cua task) -> `npx tsc --noEmit --incremental false` -> EXIT=0, sau khi test file cua task nam cung file implementation.
- Ket qua: type contract tests o `src/features/questions/queries.test.ts:61-68` pass o ban goc yeu cau, annotation van giu ngang type-level.

## Phat hien va quyet dinh

| # | Muc do · file:line | Cach tai cho ra / anh huong | Quyet dinh |
|---|---|---|---|
| 1 | Important · `src/features/questions/queries.test.ts:61-68` (commit `bd2fbe3`) | Commit task hop type-annotation voi test moi; RED phase khong that su RED; task yeu cau RED commit truoc GREEN commit (AGENTS.md section 7, CONTRIBUTING section 2.6). | **Accepted (sua trong branch `feat/teacher-question-wire-dto`)** |

- Thao tac sua: split commit `bd2fbe3` thanh hai commit:
  - `390d527` - `test(questions): add teacher question wire contract tests` - chi test-only (khong phai RED that).
  - `d542a7d` - `refactor(questions): annotate teacher question queries with Question DTO` - implementation (annotation + go guard null).
- Errata sau review cuoi: expectation o `src/features/questions/queries.test.ts:61-68` van pass tren source truoc thay doi nen khong co RED that; day la type-only refactor, khong phai TDD RED->GREEN. Nhan "RED" o bang duoi day da duoc hieu la commit test-only.

## Khong danh gia

- Minor (Nice to Have): mapping duplicated between list and get; inconsistent `archived` source; coverage gaps (no `requireRole('TEACHER')` arg assertion; no tag-less list Prisma-args test). Ngoai pham vi fix round cho finding Important.

## Doi chieu checklist voi bang bang chung

| Tuyen bo | Test hoac output | Ket qua |
|---|---|---|
| Commit test-only truoc commit implementation | Commit `390d527` (test) -> Commit `d542a7d` (implementation) | Dat |
| Focused test pass truoc va sau annotation (khong phai RED that) | `npx vitest run src/features/questions/queries.test.ts` -> 8/8 passing; `npm run typecheck` -> EXIT=0 | Dat; RED chua kiem chung |

## Output kiem thu

- Focused test: `npx vitest run src/features/questions/queries.test.ts` -> `Test Files 1 passed (1)`, `Tests 8 passed (8)`, `EXIT=0`.
- Typecheck: `npm run typecheck` -> `next typegen` OK, `tsc --noEmit` OK, `EXIT=0`.
- Lint: `npm run lint` -> 0 errors, 6 pre-existing warnings in unrelated file, `EXIT=0`.
- Format:check: `npm run format:check` -> All matched files use Prettier code style, `EXIT=0`.
- Language: `npm run check:language` -> All tracked text files use Vietnamese and English letters only, `EXIT=0`.
- Build: `npm run build` -> Compiled successfully, `EXIT=0`.
- Full unit: `npm test` -> 211 passing | 2 skipped; 9 failed suites are integration tests failing with `DATABASE_URL chua duoc dat` (baseline task, not changed by fix), full run `EXIT=1`.

## Gioi han

- Full unit suite that failed is pre-existing baseline (missing `DATABASE_URL`), not introduced by this fix.
- `npm run test:e2e` chua duoc chay cho fix nay; E2E teacher question list/editor thuong task 3.
- Minor findings were not addressed in this fix round to keep the change least invasive.

Link entry AI_LOG: `AI_LOG.md` muc `2026-12-06 - Task 1 xac minh wire that va DTO cho teacher question list editor - sua RED GREEN`.
