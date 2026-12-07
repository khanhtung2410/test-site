# Production smoke test (DB + auth + Lighthouse) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** After a production deploy, seed temporary data, log in with a real temporary student, measure `/attempts/<id>` with mobile Lighthouse, assert Performance >= 0.85 / Accessibility >= 0.90 / CLS <= 0.1, and delete the temporary data.

**Architecture:** A Node script run with `tsx` reuses `seedAttempt` from the E2E fixture, logs in through the real `/login` form with Playwright using system Chrome, runs Lighthouse three times with the `exam_session` cookie, takes the median, asserts thresholds, and cleans up in `finally`. A second idempotent script cleans up from a manifest when the first script is killed. `deploy.yml` runs both after the Vercel deploy, with cleanup `if: always()` and the existing rollback step armed.

**Tech Stack:** Node 22, TypeScript via `tsx`, Playwright (`@playwright/test`, system Chrome), Lighthouse CLI via `npx`, PostgreSQL (`pg`), Next.js 16, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-07-production-smoke-perf-design.md`

## Global Constraints

- Only Vietnamese/English letters in every file; run `npm run check:language`.
- Never print `DATABASE_URL`, `AUTH_SECRET`, passwords, the `exam_session` cookie, or correct answers.
- Cleanup has two layers: `finally` in `scripts/smoke-perf.ts` and the `if: always()` step in `deploy.yml`.
- Performance numbers live only in `docs/PERFORMANCE.md`; PR and logs link there.
- `vercel.json` must set `git.deploymentEnabled: false`; deploys only through `deploy.yml`.
- The smoke runs only on `main` HEAD; never on PR/preview.
- Do not use `prisma migrate reset` or `--force-reset`.
- No K2-K7 logic changes; do not touch attempt, scoring, clock or authorization code.

## Review Focus

1. A missing or malformed Lighthouse report must fail the run, never pass silently.
2. A missing `exam_session` cookie or a login that does not reach `/exams` must fail with a clear message and still clean up.
3. A process killed mid-run must leave a manifest that the `if: always()` cleanup can use; a leftover row must be identifiable by the manifest ids.
4. A temporary attempt that redirects away from `/attempts/<id>` (expired, wrong owner) must fail before measuring.
5. An empty or one-element report list must not produce `NaN`; `median([])` must throw.

---

### Task 1: Pure Lighthouse helpers and tests

**Files:**
- Create: `scripts/smoke-lib.ts`
- Test: `scripts/smoke-lib.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces:
  - `export type Scores = { performance: number; accessibility: number; cls: number };`
  - `export const SMOKE_THRESHOLDS: Scores = { performance: 0.85, accessibility: 0.9, cls: 0.1 };`
  - `export function median(values: number[]): number;`
  - `export function readLhReport(json: unknown): Scores;`
  - `export function summarizeReports(reports: unknown[]): Scores;`
  - `export function thresholdViolations(scores: Scores, thresholds?: Scores): string[];`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from 'vitest';
import { median, readLhReport, summarizeReports, thresholdViolations } from './smoke-lib';

const report = (performance: number, accessibility: number, cls: number) => ({
  categories: {
    performance: { score: performance },
    accessibility: { score: accessibility },
  },
  audits: { 'cumulative-layout-shift': { numericValue: cls } },
});

describe('median', () => {
  it('trả về giá trị duy nhất', () => expect(median([0.9])).toBe(0.9));
  it('trả về phần tử giữa với mảng lẻ', () => expect(median([0.7, 0.9, 0.8])).toBe(0.8));
  it('trả về trung bình hai phần tử giữa với mảng chẵn', () => expect(median([0.7, 0.9])).toBe(0.8));
  it('ném lỗi với mảng rỗng', () => expect(() => median([])).toThrow('median: mang rong'));
});

describe('readLhReport', () => {
  it('đọc điểm hợp lệ', () => expect(readLhReport(report(0.9, 0.95, 0.05))).toEqual({ performance: 0.9, accessibility: 0.95, cls: 0.05 }));
  it('báo lỗi khi thiếu performance', () => expect(() => readLhReport({ categories: { accessibility: { score: 1 } }, audits: { 'cumulative-layout-shift': { numericValue: 0 } } })).toThrow('categories.performance.score'));
  it('báo lỗi khi thiếu CLS', () => expect(() => readLhReport({ categories: { performance: { score: 1 }, accessibility: { score: 1 } }, audits: {} })).toThrow('cumulative-layout-shift'));
});

describe('summarizeReports', () => {
  it('lấy median của ba lần chạy', () => expect(summarizeReports([report(0.7, 0.9, 0.2), report(0.9, 0.95, 0.1), report(0.8, 1, 0.15)])).toEqual({ performance: 0.8, accessibility: 0.95, cls: 0.15 }));
  it('báo lỗi khi không có report', () => expect(() => summarizeReports([])).toThrow('median: mang rong'));
});

describe('thresholdViolations', () => {
  it('đạt khi bằng ngưỡng', () => expect(thresholdViolations({ performance: 0.85, accessibility: 0.9, cls: 0.1 })).toEqual([]));
  it('báo performance dưới ngưỡng', () => expect(thresholdViolations({ performance: 0.84, accessibility: 0.9, cls: 0.1 })).toEqual(['performance 0.84 < 0.85']));
  it('báo accessibility dưới ngưỡng', () => expect(thresholdViolations({ performance: 0.9, accessibility: 0.89, cls: 0.1 })).toEqual(['accessibility 0.89 < 0.90']));
  it('báo CLS trên ngưỡng', () => expect(thresholdViolations({ performance: 0.9, accessibility: 0.9, cls: 0.11 })).toEqual(['cls 0.11 > 0.10']));
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run scripts/smoke-lib.test.ts`
Expected: FAIL because `scripts/smoke-lib.ts` does not exist.

- [ ] **Step 3: Implement `scripts/smoke-lib.ts`**

`median` throws `new Error('median: mang rong')` on empty, sorts a copy, and for even length averages the two middle values. `readLhReport` reads `categories.performance.score`, `categories.accessibility.score`, `audits['cumulative-layout-shift'].numericValue`, validates each is a finite number, and throws an error naming the missing path. `summarizeReports` maps `readLhReport` then medians each field. `thresholdViolations` pushes `performance X < 0.85`, `accessibility X < 0.90` (two decimals) and `cls X > 0.10` (two decimals); equality passes.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run scripts/smoke-lib.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add scripts/smoke-lib.ts scripts/smoke-lib.test.ts
git commit -m "feat(smoke): add Lighthouse score helpers"
```

---

### Task 2: Manifest and idempotent DB cleanup

**Files:**
- Modify: `scripts/smoke-lib.ts`
- Test: `scripts/smoke-lib.test.ts`
- Modify: `e2e/helpers/attempt-fixture.ts` (add `closeAttemptFixtureClient`)
- Test: `scripts/smoke-db.integration.test.ts`

**Interfaces:**
- Consumes: `seedAttempt`, `readAttemptRow` from `e2e/helpers/attempt-fixture.ts`.
- Produces:
  - `export type SmokeManifest = { smokeTag: string; studentUsername: string; examId: string; attemptId: string; questionIds: string[] };`
  - `export const MANIFEST_PATH = '.smoke/manifest.json';`
  - `export function writeManifest(manifest: SmokeManifest, path?: string): void;`
  - `export function readManifest(path?: string): SmokeManifest | null;`
  - `export function removeManifest(path?: string): void;`
  - `export async function deleteSmokeRows(connectionString: string, manifest: SmokeManifest): Promise<void>;`
  - `export async function closeAttemptFixtureClient(): Promise<void>;` in the fixture.

- [ ] **Step 1: Write the failing tests**

In `scripts/smoke-lib.test.ts`, add a temp-dir round trip using `node:fs`, `node:os`, `node:path`:

```ts
it('ghi, đọc, xoá manifest', () => {
  const dir = mkdtempSync(join(tmpdir(), 'smoke-'));
  const path = join(dir, 'manifest.json');
  const manifest = { smokeTag: 't1', studentUsername: 'student_t1', examId: 'exam_t1', attemptId: 'attempt_t1', questionIds: ['q1'] };
  writeManifest(manifest, path);
  expect(readManifest(path)).toEqual(manifest);
  removeManifest(path);
  expect(readManifest(path)).toBeNull();
});
```

Create `scripts/smoke-db.integration.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { seedAttempt, readAttemptRow, closeAttemptFixtureClient } from '../e2e/helpers/attempt-fixture';
import { deleteSmokeRows, type SmokeManifest } from './smoke-lib';

const connectionString = process.env.DATABASE_URL;

describe.skipIf(!connectionString)('deleteSmokeRows', () => {
  it('xoá attempt, exam, question và user', async () => {
    const fixture = await seedAttempt({ questionCount: 1 });
    if (!fixture.attemptId) throw new Error('fixture không có attempt');
    const manifest: SmokeManifest = { smokeTag: 'it', studentUsername: fixture.studentUsername, examId: fixture.examId, attemptId: fixture.attemptId, questionIds: fixture.questionIds };
    await deleteSmokeRows(connectionString!, manifest);
    expect(await readAttemptRow(fixture.attemptId)).toBeNull();
    await closeAttemptFixtureClient();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run scripts/smoke-lib.test.ts scripts/smoke-db.integration.test.ts`
Expected: FAIL because the functions do not exist.

- [ ] **Step 3: Implement**

`writeManifest` creates the parent directory with `mkdirSync(dirname(path), { recursive: true })`, then writes JSON. `readManifest` returns `null` when the file is absent, otherwise parses. `removeManifest` uses `rmSync(path, { force: true })`.

`deleteSmokeRows` uses `pg.Client`, and in a `try/finally` runs, in order: select `Exam.authorId` and `Attempt.studentId` before deletion; `DELETE FROM "Attempt" WHERE "examId" = $1` (also `DELETE FROM "Attempt" WHERE id = $1` when `examId` is empty); `DELETE FROM "Exam" WHERE id = $1`; `DELETE FROM "Question" WHERE id = ANY($1::text[])` when `questionIds` is not empty; `DELETE FROM "User" WHERE id = ANY($1::text[])` with the non-null author and student ids; `DELETE FROM "LoginAttempt" WHERE username = $1`. Always `await client.end()`.

In `e2e/helpers/attempt-fixture.ts`, add:

```ts
export async function closeAttemptFixtureClient(): Promise<void> {
  if (!clientPromise) return;
  const client = await clientPromise;
  await client.end();
  clientPromise = undefined;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run scripts/smoke-lib.test.ts scripts/smoke-db.integration.test.ts`
Expected: PASS when `DATABASE_URL` points at `exam_test`; the integration test is skipped otherwise.

- [ ] **Step 5: Commit**

```bash
git add scripts/smoke-lib.ts scripts/smoke-lib.test.ts scripts/smoke-db.integration.test.ts e2e/helpers/attempt-fixture.ts
git commit -m "feat(smoke): add manifest and idempotent DB cleanup"
```

---

### Task 3: Production smoke script

**Files:**
- Create: `scripts/smoke-perf.ts`
- Modify: `package.json` (add `smoke:perf`)

**Interfaces:**
- Consumes: `seedAttempt`, `closeAttemptFixtureClient`, `writeManifest`, `removeManifest`, `deleteSmokeRows`, `readLhReport`, `summarizeReports`, `thresholdViolations`, `SMOKE_THRESHOLDS`.
- Produces: exit code `0` when all thresholds pass and cleanup succeeds; `1` otherwise.

- [ ] **Step 1: Implement `scripts/smoke-perf.ts`**

Required env: `SITE_URL`, `DATABASE_URL`. Optional: `SMOKE_TAG` (default `local-<Date.now()>`), `CHROME_PATH`.

Flow:

1. `mkdirSync('.smoke', { recursive: true })`.
2. `const fixture = await seedAttempt({ questionCount: 5, answeredCount: 2, title: \`Đề smoke ${SMOKE_TAG}\` })`; throw if `!fixture.attemptId`.
3. Build the manifest and call `writeManifest(manifest)` immediately before login.
4. Launch `chromium.launch({ channel: 'chrome', headless: true })`, create a context with `baseURL: SITE_URL`.
5. `goto('/login')`, fill `Tên đăng nhập` with `fixture.studentUsername`, fill `Mật khẩu` with `Demo@12345`, click `Đăng nhập`, `waitForURL('**/exams', { timeout: 20_000 })`.
6. Read `exam_session` from `context.cookies()`; throw `Không lấy được cookie exam_session` when absent.
7. `goto(\`/attempts/${fixture.attemptId}\`)`, `waitForURL(\`**/attempts/${fixture.attemptId}\`, { timeout: 20_000 })`, then `getByText(fixture.examTitle).first().waitFor({ timeout: 20_000 })`.
8. Loop `run = 1..3`: write `.smoke/report-<run>.json`; spawn `npx` (`npx.cmd` on Windows) with `['--yes', 'lighthouse@12', \`${SITE_URL}/attempts/${fixture.attemptId}\`, '--output=json', \`--output-path=.smoke/report-${run}.json\`, '--only-categories=performance,accessibility', '--form-factor=mobile', '--throttling-method=simulate', '--quiet', \`--extra-headers=${JSON.stringify({ Cookie: \`exam_session=${session.value}\` })}\`]`; throw when `status !== 0`.
9. Parse the three files, `summarizeReports`, print `performance=... accessibility=... cls=...`, then `thresholdViolations` and throw when non-empty.
10. `finally`: close the browser, `await deleteSmokeRows(DATABASE_URL, manifest)` and `removeManifest()` only when deletion succeeds, then `await closeAttemptFixtureClient()`.
11. Top-level `main().catch(...)` prints only `error.message` and sets exit code `1`.

Add to `package.json`: `"smoke:perf": "tsx scripts/smoke-perf.ts"`.

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit`
Expected: PASS (the file is included by `**/*.ts`).

- [ ] **Step 3: Commit**

```bash
git add scripts/smoke-perf.ts package.json
git commit -m "feat(smoke): add production auth and Lighthouse smoke"
```

---

### Task 4: Idempotent cleanup script

**Files:**
- Create: `scripts/smoke-cleanup.ts`
- Modify: `package.json` (add `smoke:cleanup`)

**Interfaces:**
- Consumes: `readManifest`, `deleteSmokeRows`, `removeManifest`.
- Produces: exit `0` when the manifest is absent or cleanup succeeds; `1` when cleanup throws.

- [ ] **Step 1: Implement `scripts/smoke-cleanup.ts`**

Read `DATABASE_URL` (required). `const manifest = readManifest()`. When absent, print `Không có manifest smoke; bỏ qua.` and exit `0`. Otherwise `await deleteSmokeRows(DATABASE_URL, manifest); removeManifest(); console.log(\`Đã xoá dữ liệu smoke ${manifest.smokeTag}.\`)`. Catch prints only `error.message` and sets exit code `1`.

Add to `package.json`: `"smoke:cleanup": "tsx scripts/smoke-cleanup.ts"`.

- [ ] **Step 2: Typecheck and commit**

Run: `npx tsc --noEmit`
Expected: PASS.

```bash
git add scripts/smoke-cleanup.ts package.json
git commit -m "feat(smoke): add manifest-based cleanup"
```

---

### Task 5: Vercel and gitignore

**Files:**
- Create: `vercel.json`
- Modify: `.gitignore`

- [ ] **Step 1: Create `vercel.json`**

```json
{
  "git": { "deploymentEnabled": false }
}
```

- [ ] **Step 2: Add `.smoke/` to `.gitignore`**

Append a block after the Vercel block: `.smoke/`.

- [ ] **Step 3: Commit**

```bash
git add vercel.json .gitignore
git commit -m "chore(deploy): disable Vercel git deploys and ignore smoke output"
```

---

### Task 6: Deploy workflow

**Files:**
- Modify: `.github/workflows/deploy.yml`

- [ ] **Step 1: Add `DATABASE_URL` to the `deploy` job env**

After `SITE_URL: ${{ secrets.SITE_URL }}` in the `deploy` job env, add `DATABASE_URL: ${{ secrets.DATABASE_URL }}`.

- [ ] **Step 2: Rename the existing curl step and insert the smoke steps**

Rename `Smoke test` to `Liveness check`. After `Deploy prebuilt bundle`, insert:

```yaml
      - name: Production smoke (auth + perf)
        timeout-minutes: 15
        env:
          SITE_URL: ${{ secrets.SITE_URL }}
          DATABASE_URL: ${{ secrets.DATABASE_URL }}
          SMOKE_TAG: ${{ github.run_id }}-${{ github.run_attempt }}
        run: npx tsx scripts/smoke-perf.ts
      - name: Smoke cleanup
        if: always()
        continue-on-error: true
        env:
          DATABASE_URL: ${{ secrets.DATABASE_URL }}
        run: npx tsx scripts/smoke-cleanup.ts
      - name: Upload smoke report
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: production-smoke
          path: .smoke/report-*.json
          if-no-files-found: ignore
          retention-days: 7
```

Keep `Rollback on smoke failure` last, unchanged (`if: failure() && steps.previous.outputs.id != ''`).

- [ ] **Step 3: Validate YAML**

Run: `npx --yes yaml-lint .github/workflows/deploy.yml` (or `node -e "require('js-yaml')"` when available).
Expected: no parse error.

- [ ] **Step 4: Commit**

```bash
git add .github/workflows/deploy.yml
git commit -m "ci(deploy): run production smoke and cleanup"
```

---

### Task 7: Documentation

**Files:**
- Modify: `docs/PERFORMANCE.md`
- Modify: `docs/DEPLOY.md`
- Modify: `README.md`
- Modify: `AI_LOG.md`

- [ ] **Step 1: `docs/PERFORMANCE.md`**

Add a section "Đo trên production": three Lighthouse mobile runs on `${SITE_URL}/attempts/<id>`, median, thresholds `performance 0.85`, `accessibility 0.90`, `cls 0.10`; link the deploy workflow artifact. Add a table row with `chưa có run` until the first green deploy; after the deploy fill the numbers and the run link. No numbers outside this file.

- [ ] **Step 2: `docs/DEPLOY.md`**

Update the status block: Vercel project, production DB and secrets are created during the external deployment step. Document the smoke: what it creates (one teacher, one student, one exam, one attempt, one login attempt), what it deletes, the `DATABASE_URL` requirement in `deploy`, the two-layer cleanup, and `vercel.json`.

- [ ] **Step 3: `README.md`**

Add `npm run smoke:perf` and `npm run smoke:cleanup`, with `SITE_URL` and `DATABASE_URL`, and the local note that `secure` cookies need `next dev`.

- [ ] **Step 4: `AI_LOG.md`**

Prepend one entry dated 2026-12-07 with the verbatim prompt, what was self-verified, `AI sai ở đâu` with concrete examples, and limitations (external deployment pending owner secrets). Verify the previous `##` header is still directly below the new `---`.

- [ ] **Step 5: Language and format**

Run: `npm run check:language; npm run format:check`
Expected: both pass.

- [ ] **Step 6: Commit**

```bash
git add docs/PERFORMANCE.md docs/DEPLOY.md README.md AI_LOG.md
git commit -m "docs(deploy): document the production smoke"
```

---

### Task 8: Local verification and PR

- [ ] **Step 1: Full check set**

Run with output captured via Node `spawnSync` in UTF-8 and `NO_COLOR=1`: `npm run db:generate`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run format:check`, `npm run check:language`, `npm run build`. Record every `EXIT=`.

- [ ] **Step 2: Local smoke dry run**

Start `npm run dev` on `http://localhost:3000` with `exam_dev`. Run `SMOKE_TAG=local1 DATABASE_URL=... SITE_URL=http://localhost:3000 npm run smoke:perf`. Expect exit `0`; then query the manifest ids and expect zero rows. Stop the dev server.

- [ ] **Step 3: Push and open the PR**

Push `feat/deploy-smoke-perf`; `gh pr create --base main --title "feat(deploy): add production DB smoke and attempt-screen Lighthouse" --body-file <captured-output-file>`. The body must contain the full check output with every `EXIT=` line and a link to the spec. Do not merge.

---

### Task 9: External deployment (owner secrets required)

**Files:** none; this is operational.

- [ ] **Step 1: Create `.env.production`** (gitignored) with `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`, `DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET`, `SITE_URL`.

- [ ] **Step 2: Create the Vercel project and Postgres.** Use the Vercel API with `VERCEL_TOKEN` to create the project and set Production env (`DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET`, `SITE_URL`). Create the Postgres store in the Vercel dashboard (or via the Neon integration) and copy the pooled and direct URLs.

- [ ] **Step 3: Set GitHub secrets without printing values.** Create the `migration-approval` environment. Set `production` secrets `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`, `DATABASE_URL`, `DIRECT_URL`, `SITE_URL`; set `migration-approval` secrets `DATABASE_URL`, `DIRECT_URL`. Read values from `.env.production` and pipe to `gh secret set` stdin.

- [ ] **Step 4: Merge and deploy.** After the PR is approved and merged, wait for CI on `main`, then the Deploy workflow. Record the run link (`gh run view <id> --web`). Confirm the smoke step passed and the cleanup step shows no leftover rows.

- [ ] **Step 5: Record numbers.** Update `docs/PERFORMANCE.md` in a follow-up `docs(perf): record production smoke baseline` PR with the scores and the run link. Verify the production DB has no rows for the manifest ids.
