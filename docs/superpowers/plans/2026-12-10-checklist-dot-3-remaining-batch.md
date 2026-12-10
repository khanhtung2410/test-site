# Checklist dot 3 - ke hoach batch con lai (A6,B2,B3,B4,B5,B6,C1,C2,C6,C3,C4,C5)

> Muc tieu: hoan tat cac phan con lai cua `docs/superpowers/plans/2026-12-09-checklist-dot-3-remediation.md` sau khi PR #54-#57 da merge va PR #58 (A4/A5/B1) da merge vao `main` (`dae550f`). Mot PR nho cho mot viec; TDD cho A/B khi plan yeu cau.

## Trang thai hien tai (da merge tren `main`)

- Task 1 (A1), Task 2 (A2), Task 3 (A3), Task 4 (A4), Task 5 (A5), Task 8 (B1): da xong.
- Con lai: Task 6, 7, 9, 10, 11, 12, 13, 14, 15, 16 (va C3 co the bi blocked quyet dinh owner).

## Rang buoc bat buoc (tom tat)

- Khong lam tren `main`; moi task/nhom PR: `git fetch origin`, nhan tu `origin/main` moi nhat.
- PR < 400 dong khong tinh lockfile; mot viec mot PR (tranh goi C3+C4 neu chua quyet dinh C3).
- A/B theo TDD: commit test do truoc commit sua; B-series can mutation proof theo plan goc (ghi `EXIT=1`/`EXIT=0`).
- Truoc moi PR chay day du: `npm run lint`, `npm run typecheck`, `npm test`, `npm run format:check`, `npm run build`, `npm run check:language`; them `npm run test:e2e` khi hanh vi doi.
- K1: khong ro `isCorrect`/dap an dung vao DTO/RSC/action response; khong them endpoint "kiem tra dap an".
- K2-K8 theo AGENTS.md va invariants da dung trong code (khong relax).
- Khong log secret/dap an dung; chi DB `exam_test`/`exam_e2e`; khong `migrate reset --force`.
- Chi chu Viet/Anh trong file/commit/PR body; chay `npm run check:language`.
- Moi PR: prepend `AI_LOG.md`, luu review `docs/reviews/2026-12-09-requesting-code-review-<ma>.md` theo `docs/reviews/TEMPLATE.md`.

## Thu tu de xuat (giam xung dot)

1. **Task 6 (A6)** - migration `hiddenFromStudents`, truy van hoc sinh, fixture/smoke/cleanup/deploy, docs ERD. (lon, tach migration + code + deploy neu can; co the tach nhieu PR nhung can canh than)
2. **Task 7 (A7)** - `scripts/migrate-status.ts` + tests + workflow `deploy.yml`. (doc lap voi A6)
3. **Task 12 (B5,B6)** mot phan nhe: them case K7 SINGLE sai + assert DB trong `action-authorization.integration.test.ts`; roi tao bang nghiem thu moi `docs/reviews/2026-12-09-acceptance-k1-k8.md` va cap nhat `docs/HANDOVER.md`. (co the gan voi PR test khac hoac PR rieng nho)
4. **Task 9 (B2)** - test concurrent submit/expiry tren PG that (`attempt-service.integration.test.ts`).
5. **Task 10 (B3)** - `src/features/exams/actions.integration.test.ts` + dieu chinh test K5 neu can.
6. **Task 11 (B4)** - test shuffle determinisitic qua `startAttempt` (thay SQL fixture).
7. **Task 13 (C1)** - rate limit login chong race, test burst, cap nhat `docs/SECURITY.md`.
8. **Task 14 (C2,C6)** - reject sample `AUTH_SECRET` production, `DIRECT_URL`, `setup-env`, README.
9. **Task 15 (C4)** truoc (khong blocked): `notFoundResponse()` khong tai su dung `Response` + tests; **C3** chi lam sau khi owner chon Option A hoac B (ghi ro trong PR mo ta khong lam C3).
10. **Task 16 (C5)** - xoa `src/features/auth/mocks`, `src/features/exams/mocks` neu khong con import (`rg` xac nhan).

## Nhiem vu chi tiet (tom tat thao tac)

### Task 6 (A6) - smoke/production khong de lai du lieu dung duoc

- Files chinh (tham khao plan goc): `prisma/schema.prisma`, migration `prisma/migrations/20261209120000_exam_hidden_from_students/migration.sql`, `docs/ERD.md`, `src/features/attempts/queries.ts` (loc `hiddenFromStudents:false`), `e2e/helpers/attempt-fixture.ts`, `scripts/smoke-perf.ts`, `scripts/smoke-lib.ts`, `scripts/smoke-cleanup.ts`, `.github/workflows/deploy.yml`.
- Test do: integration test `listStudentExams` khong tra de hidden; sau do implement + migration + cleanup anchored prefix theo `smoke-...`, `hashRounds`/password random khi smoke.
- Bat buoc: validate tag prefix `smoke-`, do dai toi thieu, khong wildcard injection; trong transaction count + abort neu vuot nguong; khong delete theo substring title mo ho.
- Verify local: migrate dev/test DB local nhu workflow, chay smoke local voi `SMOKE_TAG=smoke-local-verify-...`, cleanup, query xac nhan khong con row.

### Task 7 (A7) - migrate status fail-closed

- Tao `scripts/migrate-status.ts`, `scripts/migrate-status.test.ts` (fixture Prisma 7.10.1: up-to-date/pending/failed/unreachable/drift/empty/mismatch; thu tu check failed truoc pending).
- Sua `.github/workflows/deploy.yml` buoc migrate status: go bo `|| true`, dung script, output `pending` giong cu.
- Test: unit cho `classifyMigrateStatus`; thu tay voi DB that/bad URL.

### Task 12 (B5,B6)

- `src/features/scoring/score-attempt.test.ts`: them case `SINGLE` chon sai.
- `src/features/shared/action-authorization.integration.test.ts`: trong nhanh duoc phep, doc lai DB xac nhan ghi da thay doi (khong chi khong 404).
- Tao `docs/reviews/2026-12-09-acceptance-k1-k8.md` (tham chieu test Task 1-11/12 da co), sua `docs/HANDOVER.md` link den file moi; khong sua file cũ `2026-12-06-acceptance-k1-k8.md`.

### Task 9 (B2) - concurrent submit/expiry (real PG)

- Sua `src/features/attempts/lib/attempt-service.integration.test.ts`: them 2 test `Promise.allSettled` submit vs submit va submit vs `expireDueAttemptsForStudent`, chay lap 3 lan (khong tang timeout de "giau" race).
- Rename test o dong 274 thanh `resumes an existing active attempt when one already exists` (neu con dung ten cu trong file).

### Task 10 (B3) - K5 qua action that

- Tao `src/features/exams/actions.integration.test.ts`: sua cau hoi sau start khong doi snapshot/diem; sua de sau start khong doi `expiresAt`/`windowClosesAt` cua luot dang lam.
- Dieu chinh comment/test cu neu mo ta K5 qua SQL khong con du.

### Task 11 (B4) - K6 deterministic qua startAttempt

- Trong `attempt-service.integration.test.ts` them test: hai luot khac nhau co thu tu theo seed, reload giu nguyen, so sanh voi `shuffle(...)` expected.

### Task 13 (C1) - login rate limit chong race

- Sua `src/features/auth/actions.ts`: tach `reserveLoginAttempt` trong transaction + `pg_advisory_xact_lock(hashtext(username))`, dem theo username/IP, chi ghi that bai hop le; neu bi chan khong chay bcrypt.
- Test integration burst 10 request sai song song -> chi 5 ban ghi (`LoginAttempt`/logic tuong duong theo implement).
- Cap nhat `docs/SECURITY.md`.

### Task 14 (C2,C6)

- `prisma.config.ts`: `DIRECT_URL ?? DATABASE_URL`, throw ro rang neu thieu ca hai.
- `src/features/auth/session.ts`: export sample constant, production neu `AUTH_SECRET === SAMPLE_AUTH_SECRET` thi throw (va test). Giu quy tac do dai >=32 byte cho secret that.
- Them `scripts/setup-env.mjs` (Node crypto, Windows), `package.json` script `setup:env`; sua `.env.example` + `README.md` huong dan dung script, khong huong dan openssl bat buoc.
- Test unit cho session env behavior.

### Task 15 (C4) va (C3 blocked)

- **C4 (lam ngay):** `src/app/api/attempts/[attemptId]/answers/route.ts`, `clock/route.ts`: thay cac Response 404 dung chung bang `notFoundResponse()` tao moi moi lan goi; test 404 hai lan tra hai instance khac nhau.
- **C3:** khong implement cho den khi owner quyet dinh Option A (per-session `jti` revocation) hoac B (global logout). Neu lam, tach PR rieng va cap nhat docs/SECURITY/HUONG_DAN theo lua chon.

### Task 16 (C5)

- `rg "features/(auth|exams)/mocks"`; xoa thu muc mock neu khong con reference; chay full test.

## Checklist truoc moi PR (copy vao body)

- [ ] `npm run lint` EXIT=0
- [ ] `npm run typecheck` EXIT=0
- [ ] `npm test` EXIT=0
- [ ] `npm run format:check` EXIT=0
- [ ] `npm run build` EXIT=0
- [ ] `npm run check:language` EXIT=0
- [ ] `npm run test:e2e` EXIT=0 (neu hanh vi doi)
- [ ] AI_LOG prepend + review file trong `docs/reviews/`
- [ ] Khong co secret/dap an dung trong log; khong sua lich su da merge

## Ghi chu

- Plan goc day du buoc (code mau) nam o `docs/superpowers/plans/2026-12-09-checklist-dot-3-remediation.md` Task 6,7,9,10,11,12,13,14,15,16 — file nay la roadmap thuc thi tu `main` hien tai.
