# Code review - Component tests cho QuestionBank va QuestionEditor (2026-12-06)

- **Skill:** requesting-code-review (self-review, no subagent dispatch allowed in task brief)
- **Pham vi:** src/features/teacher/components/QuestionBank.test.tsx, src/features/questions/components/QuestionEditor.test.tsx
- **Base:** 25bfda1 | **Head:** 25bfda1
- **Prompt nguyen van de goi:** xem `AI_LOG.md` muc Task 2 component tests cho QuestionBank va QuestionEditor.

## Phuong phap

- Self-review cua implementer sau khi dat test xanh (GREEN).
- Re-dao qua source component, action mock, query duplicate, and coverage.

## Phan hien va quyet dinh

| STT | Dinh ky file:hang | Muc do | Phuong phap phoi tu | Quyet dinh |
|---|---|---|---|---|
| 1 | src/features/teacher/components/QuestionBank.test.tsx:58 | Minor | Query text "What is 2 + 2?" duplicate o table + card list | Accepted (fixed in this PR) |
| 2 | src/features/teacher/components/QuestionBank.test.tsx:77 | Minor | Query button "Lưu trữ" duplicate o table + card list | Accepted (fixed in this PR) |
| 3 | src/features/questions/components/QuestionEditor.test.tsx:104 | Minor | Khong cover submit pending state cho saveQuestionAction | Accepted (scheduled in task 3 / PR sau) |

## Khong bi anh huong

- Du an task 2 chi them test component, khong doi behavior production.

## Checklist voi bang chung

| Mục trong checklist cua mentor hoac do agent chon | Test hoac output | Ket qua |
|---|---|---|
| Focused test pass | vitest run ... -> 2 files passed, 11 tests passed, EXIT=0 | Dat |
| Lint pass | npm run lint -> EXIT=0 (6 pre-existing warnings) | Dat |
| Typecheck pass | npm run typecheck -> EXIT=0 | Dat |
| Format pass | npm run format:check -> EXIT=0 | Dat |
| Language pass | npm run check:language -> EXIT=0 | Dat |
| Build pass | npm run build -> EXIT=0 | Dat |
| Full suite | npm run test -> 222 passed, 2 skipped; 9 integration files failed do DATABASE_URL chua duoc dat | Khong thoa thuong (environmental) |

## Output kiem tra

- Focused test: EXIT=0.
- npm run lint: EXIT=0.
- npm run typecheck: EXIT=0.
- npm run format:check: EXIT=0.
- npm run check:language: EXIT=0.
- npm run build: EXIT=0.
- npm run test: EXIT=1 (integration environmental).

## Ket luận

- Task 2 hoan thanh: GREEN focused suite, khong doi production behavior.

Link entry AI_LOG: `AI_LOG.md` muc Task 2 component tests cho QuestionBank va QuestionEditor.
