# Mutation proof - FR-24 PR 3 (CSV import action)

Date: 2026-12-25
Branch: `feat/fr24-csv-import-pr3`
Scope: `importQuestionsFromCsvAction` (`src/features/questions/actions.ts`)

Method: for each mutation, edit `src/features/questions/actions.ts`, run the target integration test with Node 22 + `vitest --project integration` and env from `.env.test` (`NO_COLOR=1`), confirm `EXIT=1`, restore file from backup (`node -e "require('fs').copyFileSync(...backup...,'src/features/questions/actions.ts')"`), run the same test again, confirm `EXIT=0`.

Command shape (captured via Node `spawnSync`, UTF-8, `NO_COLOR=1`):

```powershell
node --env-file=.env.test -e "const {spawnSync}=require('node:child_process'); const r=spawnSync('npx',['vitest','run','--project','integration','src/features/questions/csv-import-action.integration.test.ts','-t','<name>'],{encoding:'utf8',env:{...process.env,NO_COLOR:'1'},shell:true,timeout:300000}); const out=(r.stdout||'')+(r.stderr||''); console.log(out.slice(-N)); console.log('EXIT='+r.status);"
```

## (a) Bo dieu kien `authorId` khi so voi ngan hang

Mutation: in `tx.question.findMany(...)` changed `where: { authorId: session.id, archivedAt: null }` to `where: { archivedAt: null }`.

Target test: `trung trong file chi giu mot ban; trung voi cau cua chinh giao vien bi bo qua kem id; khac giao vien khong coi la trung; cau da luu tru khong tinh`

Red output (excerpt):

```text
 FAIL  |integration| src/features/questions/csv-import-action.integration.test.ts > importQuestionsFromCsvAction > trung trong file chi giu mot ban; trung voi cau cua chinh giao vien bi bo qua kem id; khac giao vien khong coi la trung; cau da luu tru khong tinh
AssertionError: expected 2 to be 3 // Object.is equality
- 3
+ 2
    487|     expect(result.importReport?.importedCount).toBe(3);
EXIT=1
```

Restore: `git checkout -- src/features/questions/actions.ts` (then rebuilt working file from backup because checkout returned to HEAD; see note below) / final proof used backup restore.

Green output (excerpt):

```text
 Test Files  1 passed (1)
      Tests  2 passed | 15 skipped (17)
EXIT=0
```

## (b) Bo khoa tu van (advisory lock)

Mutation: removed `await tx.$executeRaw\`SELECT pg_advisory_xact_lock(hashtextextended(${`csv-import:${session.id}`}, 0))\`;`

Target test: `nhap dong thoi: khoa advisory lock + pg_stat_activity, chay 3 lan lien tiep`

Red output (excerpt):

```text
 FAIL  |integration| src/features/questions/csv-import-action.integration.test.ts > importQuestionsFromCsvAction > nhap dong thoi: khoa advisory lock + pg_stat_activity, chay 3 lan lien tiep
Error: Khong thay phien cho khoa khop mau: %pg_advisory_xact_lock%hashtextextended%
 ❯ Module.waitForLockWait src/test/pg-barrier.ts:23:9
 ❯ src/features/questions/csv-import-action.integration.test.ts:632:9
EXIT=1
```

Restore: backup copy restored.

Green output (excerpt):

```text
 Test Files  1 passed (1)
      Tests  6 passed | 11 skipped (17)
EXIT=0
```

## (c) Bo viec loai cau trung o may chu

Mutation: replaced duplicate filtering loop with `for (const row of validRows) { rowsToImport.push(row); }` (no in-file / existing duplicate checks).

Target tests: duplicate group tests.

Red output (excerpt):

```text
 FAIL  |integration| src/features/questions/csv-import-action.integration.test.ts > importQuestionsFromCsvAction > tai lai cung file thi moi dong hop le bi bo qua vi trung; sua dong loi roi tai lai chi nhap dong vua sua
AssertionError: expected 2 to be +0 // Object.is equality
- 0
+ 2
    395|     expect(r2.importReport?.importedCount).toBe(0);

 FAIL  |integration| src/features/questions/csv-import-action.integration.test.ts > importQuestionsFromCsvAction > trung trong file chi giu mot ban; trung voi cau cua chinh giao vien bi bo qua kem id; khac giao vien khong coi la trung; cau da luu tru khong tinh
AssertionError: expected 5 to be 3 // Object.is equality
- 3
+ 5
    487|     expect(result.importReport?.importedCount).toBe(3);
EXIT=1
```

Restore: backup copy restored.

Green output (excerpt):

```text
 Test Files  1 passed (1)
      Tests  2 passed | 15 skipped (17)
EXIT=0
```

## (d) Bo transaction

Mutation: removed `prisma.$transaction(...)` wrapper and executed the same logic as `await (async (tx: typeof prisma) => { ... })(prisma)` (no transaction boundary).

Target test: `nguyen tu: loi ghi o buoc sau thi khong con cau nao tu lan nhap do`

Red output (excerpt):

```text
 FAIL  |integration| src/features/questions/csv-import-action.integration.test.ts > importQuestionsFromCsvAction > nguyen tu: loi ghi o buoc sau thi khong con cau nao tu lan nhap do
AssertionError: expected 2 to be +0 // Object.is equality
- 0
+ 2
    557|     expect(await questionCount()).toBe(beforeQuestions);
EXIT=1
```

Meaning: failure was injected at `questionTag.createMany` (later step). Without transaction, 2 questions were already committed, so atomicity was broken.

Restore: backup copy restored.

Green output (excerpt):

```text
 Test Files  4 passed | 16 skipped (20)
      Tests  4 passed | 229 skipped (233)
EXIT=0
```

## (e) De co chi kiem tra van ghi du lieu

Mutation: changed `if (!dryRun && rowsToImport.length > 0)` to `if (rowsToImport.length > 0)`.

Target test: `dry-run khong ghi du lieu va bao cao giong nhap that`

Red output (excerpt):

```text
 FAIL  |integration| src/features/questions/csv-import-action.integration.test.ts > importQuestionsFromCsvAction > dry-run khong ghi du lieu va bao cao giong nhap that
AssertionError: expected { importedCount: 2, …(4) } to deeply equal { importedCount: +0, …(4) }
-   "importedCount": 0,
-   "skippedDuplicates": [ ... 2 items ... ]
+   "importedCount": 2,
+   "skippedDuplicates": [],
EXIT=1
```

Meaning: dry-run wrote rows, so the following real import saw duplicates and report diverged.

Restore: backup copy restored.

Green output (excerpt):

```text
 Test Files  1 passed (1)
      Tests  1 passed | 16 skipped (17)
EXIT=0
```

## Note

I accidentally used `git checkout -- src/features/questions/actions.ts` after mutation (a) and lost uncommitted working changes (file returned to HEAD). I restored `actions.ts` from the working content I had written (reconstructed with a local Node script) before continuing. For mutations (b)-(e) I restored from a local backup copy instead of `git checkout --` to avoid repeating that mistake. Final working tree was verified by full checks.
