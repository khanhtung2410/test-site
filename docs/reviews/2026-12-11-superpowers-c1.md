# Code review - Task 13 (C1) login rate limit race (2026-12-11)

- **Skill:** superpowers (self-review)
- **Pham vi:** `src/features/auth/actions.ts`, `src/features/auth/actions.integration.test.ts`, `docs/SECURITY.md`, AI_LOG/review.
- **Base:** `cbcf5cd` | **Head:** working tree tren nhanh `fix/c1-login-rate-limit-race`
- **Prompt nguyen van:** xem `AI_LOG.md` muc `2026-12-11 - C1: login rate limit serialized against race`.

## Phuong phap

- Doc lai source that cua login action, session, security doc.
- Chay targeted integration auth test, sau do full clean-state verify.

## Phat hien va quyet dinh

| # | Muc do - file:line | Cach tai hien / anh huong | Quyet dinh |
|---|---|---|---|
| 1 | Important - `src/features/auth/actions.ts` | 10 request song song co the vuot gioi han 5 lan sai vi count/insert tach roi. | **Accepted (da sua)** - transaction + `pg_advisory_xact_lock(hashtext(username))`, dem/insert trong cung transaction, blocked tra invalid som. |
| 2 | Minor - `src/features/auth/actions.ts` | IP limit van dem theo window nhung khong co advisory lock theo IP; race IP it kha nang hon trong test nhung van ly thuyet ton tai. | **Accepted (gioi han)** - Task C1 yeu cau chong race username/burst test; giu scope nho. |

Khong co finding Critical.

## Khong danh gia

- Distributed/rate-limit theo Redis/proxy - ngoai scope.
- C2/C6/C4/C5.

## Doi chieu checklist voi bang chung

| Tuyen bo | Test hoac output | Ket qua |
|---|---|---|
| Burst 10 request sai dong thoi chi ghi 5 lan | `actions.integration.test.ts` PASS (4 tests) | dat |
| Full clean-state checks | `c1-clean-verify.txt` EXIT=0 | dat |

## Output kiem chung

Targeted:
```text

 RUN  v5.1.2 D:/thuc tap/test-site


 Test Files  1 passed (1)
      Tests  4 passed (4)
   Start at  12:15:19
   Duration  3.54s (tests 63%, setup 18%, import 13%, transform 6%)
```

Full verify summary (`C:/Users/Hello/AppData/Local/Temp/opencode/c1-clean-verify.txt`):
```text
HEAD=cbcf5cd74b11fc4cfe0962c6627404d27aefb5fe
BRANCH=fix/c1-login-rate-limit-race
STATUS=## fix/c1-login-rate-limit-race |  M docs/SECURITY.md |  M src/features/auth/actions.integration.test.ts |  M src/features/auth/actions.ts
===== clean-next =====
EXIT=0
===== npm-ci =====
EXIT=0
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

- Khong chay `npm run test:e2e` local.

Link entry AI_LOG: `AI_LOG.md` muc `2026-12-11 - C1: login rate limit serialized against race`.
