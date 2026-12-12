# Code review - Task 10 (B3) K5 real teacher actions (2026-12-11)

- **Skill:** superpowers (self-review)
- **Pham vi:** `src/features/exams/actions.integration.test.ts` (moi), doi ten baseline K5 SQL trong `src/features/attempts/lib/attempt-service.integration.test.ts`, cap nhat AI_LOG va bang K1-K8.
- **Base:** `60e4516` | **Head:** working tree tren nhanh `test/b3-k5-real-actions`
- **Prompt nguyen van:** xem `AI_LOG.md` muc `2026-12-11 - B3: K5 real teacher actions integration tests`.

## Phuong phap

- Tu review diff va doc lai source that: `exams/actions.ts`, `questions/actions.ts`, `validation.ts`, `attempt-service.ts`, test integration moi.
- Chay targeted integration test, sau do full clean-state verify.

## Phat hien va quyet dinh

| # | Muc do - file:line | Cach tai hien / anh huong | Quyet dinh |
|---|---|---|---|
| 1 | Important - `src/features/exams/actions.integration.test.ts:236` | Assertion closesAt ban dau so sanh ISO UTC sai voi input local +07:00, lam test fail sai. | **Accepted (da sua)** - doi expectation sang `2026-12-03T03:40:00.000Z` (tuong ung 10:40 +07:00). |
| 2 | Minor - `src/features/exams/actions.integration.test.ts:220` | Luc sua bang shell, file bi chen nham `10:40:00Z` khien action tra `ok:false`; da phat hien khi test fail. | **Accepted (da sua)** - sua lai input `2026-12-03T10:40` dung schema datetime-local. |

Khong co finding Critical.

## Khong danh gia

- Cac action sua de/cau hoi khac ngoai `saveExamAction`/`saveQuestionAction` - ngoai scope B3.
- B4/C-series.

## Doi chieu checklist voi bang chung

| Tuyen bo | Test hoac output | Ket qua |
|---|---|---|
| Sua cau hoi sau start khong doi snapshot/diem | `exams/actions.integration.test.ts` PASS | dat |
| Sua de sau start khong doi expiresAt/windowClosesAt cua luot dang lam | `exams/actions.integration.test.ts` PASS | dat |
| Full clean-state checks | `b3-clean-verify.txt` + `b3-final-verify2.txt` EXIT=0 | dat |

## Output kiem chung

Targeted (PASS):
```text

 RUN  v5.1.2 D:/thuc tap/test-site


 Test Files  1 passed (1)
      Tests  2 passed (2)
   Start at  11:14:36
   Duration  1.21s (tests 46%, setup 24%, import 18%, transform 11%)
```

Full verify summary (log day du: `C:/Users/Hello/AppData/Local/Temp/opencode/b3-final-verify3.txt`; clean-state baseline co npm ci: `C:/Users/Hello/AppData/Local/Temp/opencode/b3-clean-verify.txt`):
```text
HEAD=60e451646f87c9222cf3b3a6bb89f36f76543606
BRANCH=test/b3-k5-real-actions
STATUS=## test/b3-k5-real-actions |  M AI_LOG.md |  M src/features/attempts/lib/attempt-service.integration.test.ts | ?? src/features/exams/actions.integration.test.ts
===== lint =====
EXIT=0
===== typecheck-next-typegen =====
EXIT=0
===== typecheck-tsc =====
EXIT=0
===== test =====
EXIT=0
===== format-check =====
EXIT=0
===== check-language =====
EXIT=0
===== build-prisma-generate =====
EXIT=0
===== build-next =====
EXIT=0
RESULT=PASS
```

## Gioi han

- Khong chay `npm run test:e2e` local vi khong doi hanh vi runtime/UI.
- Chi chung minh K5 qua 2 action that duoc liet ke.

Link entry AI_LOG: `AI_LOG.md` muc `2026-12-11 - B3: K5 real teacher actions integration tests`.
