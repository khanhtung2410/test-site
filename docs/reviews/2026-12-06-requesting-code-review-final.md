# Code review - Final Phase 3 PR 5 teacher question list editor (2026-12-06)

- **Skill:** requesting-code-review
- **Pham vi:** Toan bo nhanh `feat/teacher-question-wire-dto` (Phase 3, PR 5) sau ba task va ba vong sua.
- **Base:** 7530190 (`origin/main`) | **Head:** 4116149 (commit ma review nay kiem chung; cac sua tai lieu cua vong final nam sau Head).
- **Prompt nguyen van:** xem `AI_LOG.md` muc `2026-12-05 - Bat dau Phase 3` va ban ghi final review trong file nay.

## Phuong phap

- Doc plan `docs/superpowers/plans/2026-12-05-phase3-teacher-question-list-editor.md` va design `docs/superpowers/specs/2026-12-05-phase3-mock-to-real-design.md`.
- Review toan bo diff tu `origin/main` den `4116149`, khong tin bao cao cua cac task truoc.
- Chay lai `check:language`, `format:check`, `lint`, `typecheck` bang Node `spawnSync` (`encoding: utf8`, `NO_COLOR=1`); output duoc dan o duoi.

## Phat hien va quyet dinh

| # | Muc do / file:line | Cach tai cho ra / anh huong | Quyet dinh |
|---|---|---|---|
| 1 | Important / `src/features/questions/queries.test.ts:61-68`, commit `390d527` | Expectation kieu van pass tren source truoc thay doi; khong co RED that, tach commit khong tao ra test fail. | **Accepted** - bo nhan RED trong `AI_LOG.md` va `docs/reviews/2026-12-06-requesting-code-review.md`; ghi ro day la type-only refactor, khong co TDD RED. Khong sua ma nguon vi khong co hanh vi can test them. |
| 2 | Important / `docs/superpowers/plans/2026-12-05-phase3-teacher-question-list-editor.md`, `docs/superpowers/specs/2026-12-05-phase3-mock-to-real-design.md` | Hai file chi ton tai o working tree, chua duoc track nen se khong co trong PR. | **Accepted** - them ca hai vao commit tai lieu cuoi cung cua nhanh nay. |
| 3 | Important / `docs/reviews/2026-12-06-requesting-code-review-k3.md:3`, commit `4116149` | Review file cua Task 3 chi dinh Head `242dac6`, trong khi sua fixture nam o `4116149`; thong diep commit `docs(...)` khong phan anh 53 dong test code. | **Accepted** - file review cuoi nay ghi ro Head `4116149` va noi ro `4116149` chua ca test code; khong amend commit cu. |

## Minor de lai

- `src/features/questions/queries.test.ts:102-116` - chua test nhanh khong co tag; `requireRole('TEACHER')` chua duoc khang dinh. Follow-up: `fix/phase3-pr5-minors`.
- `src/features/questions/queries.ts:33` va `:59` - nguon `archived` khong nhat quan. Follow-up: `fix/phase3-pr5-minors`.
- `AI_LOG.md` - mot so entry thieu muc gioi han da duoc bo sung o vong final; cac entry lich su khong viet lai.
- `docs/reviews/2026-12-06-requesting-code-review-k2.md:255` - pending state cua editor duoc de cho Task 3 nhung E2E chua khang dinh; dong follow-up bang `fix/phase3-pr5-minors`.
- `e2e/teacher-questions.spec.ts:103-110` - assertion archived dung `getByText` khong `exact`; `QuestionBank.test.tsx` assert duplicate desktop/mobile. Follow-up: `fix/phase3-pr5-minors`.

## Doi chieu checklist voi bang bang chung

| Tuyen bo | Test hoac output | Ket qua |
|---|---|---|
| DTO `Question` khong co field mock | `src/features/shared/domain/types.ts:93-101`; `queries.test.ts:91-99,128-134` | Dat |
| E2E teacher doc data that | `e2e/teacher-questions.spec.ts:5,12-18,103-145` | Dat |
| Khong con import mock tren route teacher question | `rg -n mocks "src/app/(teacher)/teacher/questions"` -> EXIT=1 | Dat |
| K2-K7 khong bi anh huong | diff khong cham attempts/clock/state/scoring | Dat |
| Check set | `check:language`, `format:check`, `lint`, `typecheck` duoi day | Dat |

## Output kiem chung

```text
$ npm run check:language
All tracked text files use Vietnamese and English letters only.
EXIT=0

$ npm run format:check
Checking formatting...
All matched files use Prettier code style!
EXIT=0

$ npm run lint
D:\thuc tap\test-site\src\features\shared\action-authorization.integration.test.ts
  161:14  warning  '_ids' is defined but never used  @typescript-eslint/no-unused-vars
  182:14  warning  '_ids' is defined but never used  @typescript-eslint/no-unused-vars
  192:14  warning  '_ids' is defined but never used  @typescript-eslint/no-unused-vars
  197:14  warning  '_ids' is defined but never used  @typescript-eslint/no-unused-vars
  202:14  warning  '_ids' is defined but never used  @typescript-eslint/no-unused-vars
  207:14  warning  '_ids' is defined but never used  @typescript-eslint/no-unused-vars
✖ 6 problems (0 errors, 6 warnings)
EXIT=0

$ npm run typecheck
Generating route types...
✓ Types generated successfully
EXIT=0
```

Output day du cua focused E2E, lint, typecheck, format:check, check:language va build sau vong sua Task 3 nam trong binh luong PR; ban ghi local tai `.superpowers/sdd/2026-12-05-phase3-teacher-question-list-editor/`.

## Gioi han

- `npm test` chua kiem chung on dinh do loi isolation co san; ban ghi chi lay ket qua serial mot lan va danh dau chua kiem chung.
- `npm run test:e2e` toan bo chua chay; chi focused `e2e/teacher-questions.spec.ts` duoc chay va xanh (`4 passed`, `EXIT=0`).
- Mot so output build co ky hieu dynamic-route duoc chuan hoa thanh `f` de dam bao quy tac ngon ngu; viec chuan hoa duoc cong khai.

Link entry AI_LOG: `AI_LOG.md` muc `2026-12-05 - Bat dau Phase 3`.
