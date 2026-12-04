# Student Flow + Real States Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the student path (`/exams` -> attempt -> result) read and write PostgreSQL, and replace `?state=` demos with data-driven empty, error and loading states.

**Architecture:** RSC pages call `queries.ts`; writes go through one service function per operation in `lib/attempt-service.ts`, reused by Server Actions and the two REST route handlers the browser needs (clock resync, offline flush). DTOs stay explicit and never carry `isCorrect`.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript 5, Prisma 7 + PostgreSQL, Zod 4, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-03-student-flow-real-states-design.md`

## Global Constraints

- HARD_CLOSE: `expiresAt = LEAST(startedAt + duration, windowClosesAt)`; server clock decides save/submit/expire.
- K1: never send `isCorrect`, correct option IDs or answer keys to the browser during an attempt.
- K3: only `IN_PROGRESS -> SUBMITTED` or `IN_PROGRESS -> EXPIRED`; `updateMany` guard; start/submit idempotent.
- K4 x K2: an answer queued offline and flushed after `expiresAt` is not scored; show "N câu chưa lưu trước khi hết giờ không được tính"; clear the queue on `SUBMITTED`/`EXPIRED` and logout.
- K5: scoring uses `AttemptQuestion`/`AttemptOption` snapshot rows, never live `Question`.
- K8: every page, action and route handler checks the session and ownership; unauthorized returns the same 404 as unknown.
- Vietnamese UI copy; English identifiers. Only Vietnamese and English letters in written text.
- Run every verification command from a clean state with Node `spawnSync` UTF-8 and `NO_COLOR=1`; record full output with `EXIT=`.
- Tests that touch PostgreSQL use `exam_test`; E2E uses `exam_e2e`. Never `prisma migrate reset`/`--force-reset`.

## Review Focus

- Start with less than one duration left before `closesAt`: `expiresAt == closesAt`, insert succeeds, no 500.
- Submit after `expiresAt`: status becomes `EXPIRED`, `submittedAt == expiresAt`, no constraint violation, repeat submit is idempotent.
- Expiry path with saved answers: score and per-question `isCorrect`/`awardedPoints` are written, not `null`.
- Result DTO with two questions that share the same prompt: distinct `questionId` and a separate `prompt` field.
- Save with an older `clientSeq`: ignored, the newer stored answer stays.
- Duplicate/parallel start for the same exam and student: exactly one `IN_PROGRESS` attempt.

---

## File Structure

- Modify: `src/features/attempts/lib/attempt-service.ts` — single start/save/clock/expire implementation; snapshot rows created on start.
- Modify: `src/features/attempts/queries.ts` — DTO fields for `/exams`, attempt and result (I9).
- Modify: `src/features/attempts/actions.ts` — thin actions over the service; coded `ActionState`.
- Modify: `src/features/attempts/lib/offline-answers.ts` — `clientSeq` in the queue.
- Modify: `src/features/attempts/components/AttemptView.tsx`, `AttemptHeader.tsx`, `Timer.tsx` — real save/submit, clock resync, K2>K4 message.
- Modify: `src/features/attempts/components/ResultSummary.tsx`, `ResultTable.tsx`, `LockedResultScreen.tsx` — DTO-driven result UI.
- Create: `src/app/api/attempts/[attemptId]/clock/route.ts`, `src/app/api/attempts/[attemptId]/answers/route.ts`.
- Create: `src/app/(student)/error.tsx`, `src/app/(student)/loading.tsx`.
- Modify: `src/app/(student)/exams/page.tsx`, `exams-client.tsx`, `attempts/[attemptId]/page.tsx`, `attempts/[attemptId]/result/page.tsx`, `layout.tsx`.
- Modify: `src/features/shared/components/ExamCard.tsx`, `src/features/shared/domain/types.ts`, `src/features/shared/validation.ts`, `src/features/shared/action-state.ts`.
- Create: `scripts/repair-attempt-submitted-at.mjs` + test.
- Docs: `docs/SPEC.md`, `docs/REQUIREMENTS.md`, `docs/ERD.md`, `docs/ARCHITECTURE.md`, `docs/HANDOVER.md`, `docs/DEPLOY.md`, `AI_LOG.md`.

### Task 1: Fix late-start and late-submit constraints (C2, C3, I3)

**Files:**
- Modify: `src/features/attempts/lib/attempt-service.ts`
- Modify: `src/features/attempts/actions.ts`
- Test: `src/features/attempts/lib/attempt-service.integration.test.ts`
- Test: `src/features/attempts/actions.integration.test.ts` (create)

**Interfaces:**
- Produces: `attemptStartFailure(code: 'NOT_FOUND' | 'NOT_OPEN' | 'NO_ATTEMPTS')` -> `never`; `startAttempt({ examId, studentId, now })` creates snapshot `AttemptQuestion`/`AttemptOption` rows and throws `AttemptStartError` with `code`.
- Produces: `finalizeAttempt(transaction, attemptId, status, now)` writes `submittedAt = finalStatus === 'EXPIRED' ? attempt.expiresAt : now`.
- Produces: `expireDueAttemptsForStudent(studentId, now)` loads due ids and calls `finalizeAttempt` for each so answers are scored.

- [ ] **Step 1: Write failing tests**

Add to the integration file: submit after expiry returns `EXPIRED`, `submittedAt == expiresAt`; expired attempt with a saved answer has non-null `score`, `isCorrect` and `awardedPoints`; real `Promise.all` start creates one active attempt; start via the Server Action with `closesAt - now < duration` succeeds with `expiresAt == closesAt`.

```ts
it('late submit finalizes as EXPIRED with submittedAt == expiresAt', async () => {
  const result = await getPrisma().$transaction((tx) =>
    finalizeAttempt(tx, lateAttemptId, 'SUBMITTED', new Date('2026-12-03T10:31:00.000Z')),
  );
  const row = await getPrisma().attempt.findUnique({ where: { id: lateAttemptId } });
  expect(result).toBe('EXPIRED');
  expect(row?.submittedAt).toEqual(row?.expiresAt);
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `$env:DATABASE_URL='postgresql://postgres:Zaa135%40%23@localhost:5432/exam_test?schema=public'; npm test -- src/features/attempts`
Expected: FAIL on the constraint `attempt_state_chk` and on the unscored expiry.

- [ ] **Step 3: Implement**

Change `submittedAtValue` to use `finalStatus`. Replace the raw `expireDueAttemptsForStudent` update with `findMany` + `finalizeAttempt` inside one transaction. Move start logic and snapshot creation into `startAttempt`; make `startAttemptAction` call it and map `AttemptStartError.code` to `ActionState` messages.

- [ ] **Step 4: Run tests to verify they pass**

Run: same command. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/attempts/lib/attempt-service.ts src/features/attempts/actions.ts src/features/attempts/lib/attempt-service.integration.test.ts src/features/attempts/actions.integration.test.ts
git commit -m "fix(attempts): enforce hard close on start and late submit"
```

### Task 2: Idempotent pre-deploy repair for legacy attempts (I8)

**Files:**
- Create: `scripts/repair-attempt-submitted-at.mjs`
- Test: `scripts/repair-attempt-submitted-at.test.ts`
- Modify: `docs/DEPLOY.md`

**Interfaces:**
- Produces: `repairAttemptSubmittedAt(client, { apply })` where `client` has `query(text, values?)`; returns `{ found: number; updated: number }`. Default `apply` is `false` (dry run).
- CLI: `node scripts/repair-attempt-submitted-at.mjs [--apply]`, reading `DATABASE_URL`.

- [ ] **Step 1: Write the failing test**

Use a `pg` `Client` on `DATABASE_URL`, `SET search_path TO pg_temp`, create a temp `"Attempt"(id, status, "submittedAt", "expiresAt")` table with one violating `SUBMITTED` row and one valid row. Assert dry run reports `found: 1, updated: 0` and leaves the row; `--apply` sets `submittedAt = expiresAt`; a second apply reports `found: 0`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- scripts/repair-attempt-submitted-at.test.ts`
Expected: FAIL because the module does not exist.

- [ ] **Step 3: Implement the script**

SQL must match the design exactly:

```sql
UPDATE "Attempt"
SET "submittedAt" = LEAST("submittedAt", "expiresAt")
WHERE "status" IN ('SUBMITTED','EXPIRED')
  AND "submittedAt" IS NOT NULL
  AND "submittedAt" > "expiresAt";
```

- [ ] **Step 4: Run test to verify it passes**

Run: same command. Expected: PASS.

- [ ] **Step 5: Document and commit**

Add to `docs/DEPLOY.md`: run dry run, then `--apply`, **before** `migrate deploy` on any database that predates `attempt_state_chk`.

```bash
git add scripts/repair-attempt-submitted-at.mjs scripts/repair-attempt-submitted-at.test.ts docs/DEPLOY.md
git commit -m "feat(db): add pre-deploy repair for legacy submittedAt rows"
```

### Task 3: Result DTO and query fixes (I9, K1)

**Files:**
- Modify: `src/features/shared/domain/types.ts`
- Modify: `src/features/attempts/queries.ts`
- Modify: `src/features/attempts/mocks/results.ts`
- Modify: `src/features/shared/domain/types.test.ts`
- Test: `src/features/attempts/queries.integration.test.ts` (create)

**Interfaces:**
- Produces: `Result` gains `examTitle`, `status`, `correctCount`, `wrongCount`, `durationSeconds`, `revealAt`; `breakdown[]` becomes `{ questionId, prompt, chosen, correctAnswers, correct, awarded }`.
- Produces: `StudentExam` with `id`, `title`, `durationMinutes`, `questionCount`, `maxScore`, `maxAttempts`, `attemptsUsed`, `activeAttemptId`, `latestAttemptId`, `latestAttemptStatus`, `openAt`, `closeAt`, `status: ExamAvailabilityStatus`, `windowClosesAt`, `serverNow`; `listStudentExams()` returns `StudentExam[]`. The legacy `Exam` type and its mocks stay unchanged.
- Produces: `getStudentAttempt()` DTO keeps `{ id, label }` options only (no `isCorrect`).

- [ ] **Step 1: Write failing tests**

In `queries.integration.test.ts`, mock `@/features/auth/session` and `server-only`, seed an attempt with two `AttemptQuestion` rows that share the text `'Giống nhau'`, and assert `getStudentResult` returns two different `questionId` values, both with `prompt: 'Giống nhau'`. Serialize `getStudentAttempt` and assert the string `isCorrect` is absent.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- src/features/attempts/queries.integration.test.ts`
Expected: FAIL on `questionId === text` and missing fields.

- [ ] **Step 3: Implement the DTOs and mocks**

Update `getStudentResult` mapping, `listStudentExams` fields, and the three mock results so the type still compiles.

- [ ] **Step 4: Run tests and typecheck**

Run: `npm test -- src/features/attempts/queries.integration.test.ts src/features/shared/domain/types.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/shared/domain/types.ts src/features/shared/domain/types.test.ts src/features/attempts/queries.ts src/features/attempts/mocks/results.ts src/features/attempts/queries.integration.test.ts
git commit -m "fix(attempts): return real result DTO and attempt window fields"
```

### Task 4: Real `/exams` list, coded start errors and group states (C1 part, I6)

**Files:**
- Modify: `src/app/(student)/exams/page.tsx`
- Modify: `src/app/(student)/exams/exams-client.tsx`
- Modify: `src/features/shared/components/ExamCard.tsx`
- Modify: `src/features/shared/action-state.ts`
- Create: `src/app/(student)/error.tsx`
- Create: `src/app/(student)/loading.tsx`

**Interfaces:**
- Produces: `startAttemptAction(previousState: ActionState, formData: FormData): Promise<ActionState>` with `code?: 'NOT_OPEN' | 'CLOSED' | 'NO_ATTEMPTS'`.
- Produces: `ExamCard` props `{ exam: StudentExam; action: (formData: FormData) => void; pending: boolean }`.

- [ ] **Step 1: Write failing tests**

Add `src/app/(student)/exams/exams-client.test.tsx` with `@vitest-environment jsdom`: an empty real list renders `Chưa có đề nào`; an exam with `activeAttemptId` renders a `Làm tiếp` link to `/attempts/<id>`; an exam with `latestAttemptStatus: 'SUBMITTED'` renders `Xem kết quả` linking to the result page.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/app/(student)/exams/exams-client.test.tsx`
Expected: FAIL because the component reads mocks.

- [ ] **Step 3: Implement**

Page awaits `listStudentExams()`; client uses `useActionState(startAttemptAction, initialActionState)`, renders a Vietnamese `role="alert"` for `state.message`, real empty state, and `ExamCard` actions from `examActions(exam)`. `startAttemptAction` maps `AttemptStartError` to coded states and wraps unexpected failures with `toActionState` (I7). Add `error.tsx` (`reset()` retry) and `loading.tsx` skeleton.

- [ ] **Step 4: Run test to verify it passes**

Run: same command. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add "src/app/(student)/exams" "src/app/(student)/error.tsx" "src/app/(student)/loading.tsx" src/features/shared/components/ExamCard.tsx src/features/shared/action-state.ts
git commit -m "feat(student): load exams from PostgreSQL with real states"
```

### Task 5: Real attempt page, save/submit service and offline queue (C1, C4, K4)

**Files:**
- Modify: `src/features/attempts/lib/attempt-service.ts`
- Modify: `src/features/attempts/actions.ts`
- Modify: `src/features/attempts/lib/offline-answers.ts`
- Modify: `src/features/attempts/components/AttemptView.tsx`
- Modify: `src/features/attempts/components/AttemptHeader.tsx`
- Modify: `src/features/attempts/components/Timer.tsx`
- Modify: `src/app/(student)/attempts/[attemptId]/page.tsx`
- Modify: `src/app/(student)/layout.tsx`
- Modify: `src/features/shared/validation.ts`
- Test: `src/features/attempts/lib/attempt-service.integration.test.ts`
- Test: `src/features/attempts/components/AttemptView.test.tsx` (create)

**Interfaces:**
- Produces: `saveAnswer({ attemptId, studentId, questionId, optionIds, clientSeq, now })` -> `'saved' | 'stale' | 'terminal' | 'invalid' | 'not-found'`; expiry check inside the transaction; `clientSeq` comparison before upsert.
- Produces: `answerSchema` accepts `clientSeq: number` (`>= 0`, default `0`).
- Produces: `PendingAnswer` gains `clientSeq: number`; IDB version becomes `4`.
- Produces: `AttemptView` props `{ attempt: Attempt; questions: AttemptQuestion[] }`.

- [ ] **Step 1: Write failing tests**

Service: save after `expiresAt` returns `terminal` and writes no answer; a lower `clientSeq` after a higher one returns `stale` and keeps the newer selection. Component: selecting an option calls `saveAnswerAction` with the question's option ids and marks the question saved after an `ok` response.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- src/features/attempts/lib/attempt-service.integration.test.ts src/features/attempts/components/AttemptView.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement**

Attempt page awaits `getStudentAttempt(attemptId)` and renders `AttemptView`. The view: optimistic selection -> `savePendingAnswer` -> `saveAnswerAction`; `terminal` clears the queue and replaces with the result page; on mount read `getCurrentQuestionIndex`, cache the attempt, flush the queue on `online`; `Timer` keeps display-only ticking and calls the clock endpoint at zero instead of submitting. Mount `ServiceWorkerRegistration` in `(student)/layout.tsx`.

- [ ] **Step 4: Run tests to verify they pass**

Run: same command. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/attempts src/app/\(student\)/attempts src/app/\(student\)/layout.tsx src/features/shared/validation.ts
git commit -m "feat(student): wire attempt reads, saves and offline queue"
```

### Task 6: Clock and offline-flush endpoints (I2, K2>K4)

**Files:**
- Create: `src/app/api/attempts/[attemptId]/clock/route.ts`
- Create: `src/app/api/attempts/[attemptId]/answers/route.ts`
- Modify: `src/features/attempts/components/AttemptView.tsx`
- Test: `src/app/api/attempts/[attemptId]/clock/route.test.ts` (create)
- Test: `src/app/api/attempts/[attemptId]/answers/route.test.ts` (create)

**Interfaces:**
- Produces: `GET` -> `200 { serverNow, expiresAt, status }` for the owner; `404` for no session, wrong role, unknown id or another student's attempt.
- Produces: `POST` body `{ questionId, optionIds, clientSeq }` -> `200 { status: 'accepted' | 'stale' | 'invalid' | 'terminal' }`; `404` under the same conditions; the same `saveAnswer` service as the action.

- [ ] **Step 1: Write failing tests**

Mock `getSession` and `getPrisma`: unauthenticated/wrong-owner returns 404 for both routes; owner gets the clock; `clientSeq` is passed through to `saveAnswer`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- "src/app/api/attempts"`
Expected: FAIL because the routes do not exist.

- [ ] **Step 3: Implement routes and flush UI**

Add the two handlers with Zod validation and indistinguishable 404s. In `AttemptView`, fetch the clock on mount/focus/visibility and every 30 seconds; when status is terminal clear the queue and replace to the result page. Flush queued answers with `fetch` and show the exact message `N câu chưa lưu trước khi hết giờ không được tính.` when the server returns `terminal`.

- [ ] **Step 4: Run tests to verify they pass**

Run: same command. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add "src/app/api/attempts" src/features/attempts/components/AttemptView.tsx
git commit -m "feat(api): add attempt clock and offline answer endpoints"
```

### Task 7: Real result page and empty breakdown (C1 part, M3)

**Files:**
- Modify: `src/app/(student)/attempts/[attemptId]/result/page.tsx`
- Modify: `src/features/attempts/components/ResultSummary.tsx`
- Modify: `src/features/attempts/components/ResultTable.tsx`
- Modify: `src/features/attempts/components/LockedResultScreen.tsx`
- Test: `src/features/attempts/components/ResultTable.test.tsx` (create)

**Interfaces:**
- Produces: result page awaits `getStudentResult`, passes `Result` to components and mounts `AttemptQueueCleanup`.
- Produces: `ResultSummary` props `{ result, locked }`; `ResultTable` renders `prompt` in the question cell and uses `questionId` as key; `correctAnswers` is shown only when `canReviewAnswers`.

- [ ] **Step 1: Write failing test**

Render `ResultTable` with two rows sharing the same prompt; assert both prompts render and the keys/rows are distinct (two rows). Render an empty breakdown and assert `Chưa có chi tiết câu hỏi.` appears.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/features/attempts/components/ResultTable.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement**

Remove mock imports from the result page and components; derive locked from `!canReviewAnswers`; hide the dead "Xem lại bài làm" buttons (M3) instead of leaving them disabled.

- [ ] **Step 4: Run test to verify it passes**

Run: same command. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add "src/app/(student)/attempts" src/features/attempts/components
git commit -m "feat(student): render results from the database"
```

### Task 8: Acceptance E2E and K1 scan

**Files:**
- Create: `e2e/student-attempt.spec.ts`
- Modify: `e2e/helpers/auth.ts` (add logout helper if needed)

**Interfaces:**
- Produces: four acceptance tests: start -> answer -> submit -> result; reload keeps answers; offline answer flushes on reconnect; expiry redirects to result.
- Produces: a scan of the attempt page HTML and every JSON response for `isCorrect`.

- [ ] **Step 1: Write the failing E2E specs**

Use a seeded exam with an open window and at least 2 questions. For the offline case use `context.setOffline(true)`, select an option, reload, then `setOffline(false)` and assert the "đã lưu" state.

- [ ] **Step 2: Run to verify they fail**

Run: `$env:DATABASE_URL='postgresql://postgres:Zaa135%40%23@localhost:5432/exam_e2e?schema=public'; npm run test:e2e -- e2e/student-attempt.spec.ts`
Expected: FAIL before the wiring is exercised (use the current build).

- [ ] **Step 3: Make the specs pass**

Fix any state or copy mismatch found by the run; do not weaken the assertions.

- [ ] **Step 4: Run to verify they pass**

Run: same command. Expected: PASS both projects.

- [ ] **Step 5: Commit**

```bash
git add e2e
git commit -m "test(e2e): cover the real student attempt journey"
```

### Task 9: Docs, cleanups and full verification

**Files:**
- Modify: `docs/SPEC.md`, `docs/REQUIREMENTS.md`, `docs/ERD.md`, `docs/ARCHITECTURE.md`, `docs/HANDOVER.md`
- Modify: `src/features/shared/errors.ts` (M1), `AdminShell.tsx`/`TeacherShell.tsx` (M2)
- Modify: `AI_LOG.md`
- Create: `docs/reviews/2026-12-04-executing-plans.md`

**Interfaces:**
- Produces: SPEC D-07/§6 and REQUIREMENTS BR-03/BR-04 describe HARD_CLOSE; ERD/ARCHITECTURE describe `windowClosesAt`, `durationSeconds`, `clientSeq` and the two endpoints; HANDOVER records `main@916d2961`.

- [ ] **Step 1: Update docs**

Replace the old `closesAt`-only wording, add the new endpoints and DTO fields, and mark the student flow as real. Fix M1 accented copy and remove unused `LogoutButton` imports (M2). Delete the test-only `requirePermission` helper and its tests (I7) after confirming `git grep` has no production call-site; keep `can()` as the single role policy.

- [ ] **Step 2: Record the review file and AI_LOG entry**

Use `docs/reviews/TEMPLATE.md`; include the verbatim prompt `read newest doc created and continue`, files changed, accepted/rejected findings and limitations.

- [ ] **Step 3: Run the full check set from a clean state**

Capture with Node `spawnSync`, UTF-8, `NO_COLOR=1`:

```text
Remove-Item -Recurse -Force .next
npm ci
npm run db:generate
npm run lint            EXIT=
npm run typecheck       EXIT=
npm test                EXIT=
npm run format:check    EXIT=
npm run check:language  EXIT=
npm run build           EXIT=
npm run test:e2e        EXIT=
```

- [ ] **Step 4: Commit**

```bash
git add docs AI_LOG.md src/features/shared/errors.ts src/features/admin src/features/teacher
git commit -m "docs: record the real student flow and hard close policy"
```
