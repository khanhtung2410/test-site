# Code review - Task 14 (C2,C6) auth env setup (2026-12-11)

- **Skill:** superpowers (self-review)
- **Pham vi:** `src/features/auth/session.ts`, `src/features/auth/session.test.ts`, `prisma.config.ts`, `.env.example`, `scripts/setup-env.mjs`, `package.json`, `README.md`, AI_LOG.
- **Base:** `bd0d1e5` | **Head:** working tree tren nhanh `fix/c2-c6-auth-env-setup`
- **Prompt nguyen van:** xem `AI_LOG.md` muc `2026-12-11 - C2,C6: reject sample AUTH_SECRET in production and setup env script`.

## Phuong phap

- Doc lai source that cho session/prisma config/docs.
- Chay targeted unit test session secret.

## Phat hien va quyet dinh

| # | Muc do - file:line | Cach tai hien / anh huong | Quyet dinh |
|---|---|---|---|
| 1 | Important - `src/features/auth/session.ts` | Sample secret co the duoc dung ngoai y muon trong production neu chi check do dai. | **Accepted (da sua)** - reject dung sample khi `NODE_ENV=production`. |
| 2 | Minor - `prisma.config.ts` | Config chi doc DATABASE_URL, DIRECT_URL khong co tac dung. | **Accepted (da sua)** - uu tien DIRECT_URL ?? DATABASE_URL, throw neu thieu. |
| 3 | Minor - `README.md` | Huong dan openssl khong phu hop Windows. | **Accepted (da sua)** - them `npm run setup:env` dung Node crypto. |

Khong co finding Critical.

## Khong danh gia

- C3/C4/C5.

## Doi chieu checklist voi bang chung

| Tuyen bo | Test hoac output | Ket qua |
|---|---|---|
| Session secret reject sample in production | `session.test.ts` PASS (5/5) | dat |
| Prisma config nhan DIRECT_URL | code diff + build/typecheck se chung minh compile | cho full verify |

## Output kiem chung

Targeted:
```text

 RUN  v5.1.2 D:/thuc tap/test-site


 Test Files  1 passed (1)
      Tests  5 passed (5)
   Start at  12:37:43
   Duration  1.61s (import 46%, setup 40%, transform 12%, worker 1%, tests 1%)
```

## Gioi han

- Full clean-state verify chua chay luc viet review nay; se bo sung log trong PR body.

Link entry AI_LOG: `AI_LOG.md` muc `2026-12-11 - C2,C6: reject sample AUTH_SECRET in production and setup env script`.
