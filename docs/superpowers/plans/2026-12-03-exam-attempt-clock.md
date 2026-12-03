# Exam Attempt Clock Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement HARD_CLOSE exam/attempt clocks with DB-authoritative time, frozen attempt snapshots, clientSeq offline saves, and real DB-backed student attempt flow. Updated 2026-12-03: the extra-time audit model `AttemptTimeAdjustment` was removed in commit `832e5c8` because the MVP schema has exactly 12 models; the extra-time action and its audit rows are out of scope for PR #29.

**Architecture:** Keep server decisions in `src/features/attempts/lib/*` and Server Actions; use PostgreSQL constraints + raw parameterized SQL for clock boundaries and `clientSeq` ordering. Wire student exam/attempt/result pages to real queries/actions while preserving existing UI structure. Add teacher extra-time action on exam results.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript 5, Prisma 7 + PostgreSQL, Zod 4, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-03-exam-attempt-clock-design.md`

## Global Constraints

- HARD_CLOSE only: `expiresAt = LEAST(startedAt + durationSeconds, windowClosesAt)`; no teacher end-policy setting.
- W1: allow start when remaining window < duration; show explicit warning.
- A2: extra time is allowed only while `IN_PROGRESS` and never extends past `windowClosesAt`; never shorten.
- DB clock is authoritative for boundary checks: use `clock_timestamp()/now()` in SQL for save/submit/expire decisions.
- K2-K7 require TDD: write failing tests first and keep red-test evidence before implementation commit for each invariant-covered slice.
- K1: never expose `isCorrect`/correct option IDs to student before review is allowed.
- K4×K2: offline answer flushed after expiry is rejected, not scored, queue cleared, UI reports "N câu chưa lưu trước khi hết giờ không được tính".
- K5: exam edits after start do not affect attempt snapshot (`durationSeconds`, `extraSeconds`, `windowClosesAt`, question/option snapshots).
- All verification commands run from clean state before claiming pass; capture full output with `EXIT=`. Use Node `spawnSync` UTF-8 with `NO_COLOR=1`; do not use PowerShell redirection.
- PR from latest `main`; no commit/push/PR unless requested.

## Review Focus

- Start at exact window boundary: `now < closesAt` allows start; `now >= closesAt` rejects; parallel starts create one active attempt and never exceed `maxAttempts`.
- Save boundary: answer saved before `expiresAt` counts; save at/after `expiresAt` is rejected and never scored, including offline flush after reconnect.
- Out-of-order/stale writes: lower `clientSeq` must not overwrite higher `clientSeq` for same attempt question.
- Expiry determinism: EXPIRED attempts get `submittedAt == expiresAt` regardless of lazy sweep time; scoring filters `savedAt < expiresAt`.
- Extra time cap: grant increases `expiresAt` and writes audit row only when effective; result never exceeds `windowClosesAt` and never shortens.

---

## File Structure

- Create: `prisma/migrations/<timestamp>_attempt_clock_hard_close/migration.sql` — schema additions, CHECK constraints, partial unique index.
- Modify: `prisma/schema.prisma` — Attempt/AttemptAnswer fields and relations only; no `AttemptTimeAdjustment` (removed in `832e5c8`).
- Modify: `src/features/attempts/lib/attempt-time.ts` (+ test) — HARD_CLOSE expiry/warning pure helpers.
- Modify: `src/features/attempts/lib/timer.ts` (+ test) — server offset remaining/clock helpers.
- Modify: `src/features/attempts/lib/attempt-service.ts` (+ integration tests) — start/save/submit/expire/addExtraTime DB-clock logic.
- Modify: `src/features/attempts/actions.ts` — student actions call service; return clock DTO/state.
- Modify: `src/features/attempts/queries.ts` — real DTOs with `serverNow/expiresAt/windowClosesAt`, no correct answers before review.
- Modify: `src/features/attempts/lib/offline-answers.ts` (+ tests) — add `clientSeq`, stale flush handling, rejected-after-expiry reporting.
- Modify: `src/features/attempts/components/*` — Timer/AttemptView/Header use real clock sync and real save/submit.
- Modify: `src/app/(student)/exams/page.tsx`, `exams-client.tsx` (or replace) — real exams list/start/resume.
- Modify: `src/app/(student)/attempts/[attemptId]/page.tsx` and result page — real server data.
- Modify: `src/features/exams/actions.ts`, `src/features/shared/validation.ts` — extra time validation/action if placed in exams/attempts; keep ownership checks.
- Modify: `src/features/exams/queries.ts` + teacher results page/components — show in-progress attempts and extra-time control.
- Modify: docs (`SPEC.md`, `REQUIREMENTS.md`, `ERD.md`, `ARCHITECTURE.md`, `SECURITY.md`, `PERMISSIONS.md`, `DEPLOY.md` if needed) and `AI_LOG.md`.
- Tests: colocated `*.test.ts(x)` and DB integration `*.integration.test.ts` under `src/` so Vitest picks them up.

### Task 1: Schema and DB Constraints

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `prisma/migrations/<timestamp>_attempt_clock_hard_close/migration.sql`
- Test: `src/features/attempts/lib/attempt-schema.integration.test.ts`

- [ ] **Step 1: Write failing integration test for constraints**

```ts
import { describe, expect, it } from 'vitest';
import { getPrisma } from '@/features/shared/db';

describe('attempt clock schema constraints', () => {
  it('rejects attempt expiresAt after windowClosesAt', async () => {
    const prisma = getPrisma();
    await expect(prisma.$executeRawUnsafe(/* insert attempt with expiresAt > windowClosesAt */)).rejects.toBeTruthy();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/features/attempts/lib/attempt-schema.integration.test.ts`
Expected: FAIL because columns/constraints do not exist.

- [ ] **Step 3: Implement schema + migration SQL**

Add to `Attempt`: `durationSeconds Int`, `extraSeconds Int @default(0)`, `windowClosesAt DateTime`. Add to `AttemptAnswer`: `clientSeq Int @default(0)`. **Do not add `AttemptTimeAdjustment`** — the model and its CREATE TABLE block were removed in commit `832e5c8` to keep exactly 12 MVP models. Migration SQL adds CHECKs: `exam_window_chk`, `exam_duration_chk`, `attempt_expiry_chk`, `attempt_extra_seconds_chk`, `attempt_duration_seconds_chk`, `attempt_window_close_chk`, `attempt_state_chk`; and partial unique index `attempt_one_active ON "Attempt"("examId","studentId") WHERE status='IN_PROGRESS'`.

- [ ] **Step 4: Run migration/generate and test**

Run: `npm run db:generate && npm run db:migrate:dev -- --name attempt_clock_hard_close && npm test -- src/features/attempts/lib/attempt-schema.integration.test.ts`
Expected: PASS; migration applied.

- [ ] **Step 5: Commit**

```bash
git add prisma/schema.prisma prisma/migrations src/features/attempts/lib/attempt-schema.integration.test.ts
git commit -m "feat(attempts): add hard close clock schema constraints"
```

### Task 2: Pure Time Helpers (K2)

**Files:**
- Modify: `src/features/attempts/lib/attempt-time.ts`
- Modify: `src/features/attempts/lib/attempt-time.test.ts`
- Modify: `src/features/attempts/lib/timer.ts`
- Modify: `src/features/attempts/lib/timer.test.ts`

- [ ] **Step 1: Write failing tests**

```ts
expect(getAttemptExpiresAt(new Date('2026-01-01T08:50:00Z'), 60, new Date('2026-01-01T09:00:00Z')))
  .toEqual(new Date('2026-01-01T09:00:00Z'));
expect(getAttemptWindowWarning({ startedAt, durationMinutes: 60, windowClosesAt }).shouldWarn).toBe(true);
expect(remainingSecondsFromOffset({ expiresAt, clientNowMs, serverOffsetMs })).toBe(600);
```

- [ ] **Step 2: Run tests to verify red**

Run: `npm test -- src/features/attempts/lib/attempt-time.test.ts src/features/attempts/lib/timer.test.ts`
Expected: FAIL for new signatures/helpers.

- [ ] **Step 3: Implement minimal helpers**

Change `getAttemptExpiresAt(startedAt, durationMinutes, windowClosesAt)` to HARD_CLOSE min. Add `getAttemptWindowWarning`/`remainingWindowSeconds`. Add timer helpers for offset-based remaining (`serverOffsetMs`) while keeping display formatting pure.

- [ ] **Step 4: Run tests to verify green**

Run: same command. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/attempts/lib/attempt-time.ts src/features/attempts/lib/attempt-time.test.ts src/features/attempts/lib/timer.ts src/features/attempts/lib/timer.test.ts
git commit -m "test(attempts): define hard close time helpers"
```

(If implementation included, split into red/green commits per TDD rule; keep test-only commit first.)

### Task 3: Attempt Service Start/Expire with DB Clock (K2,K3,K5,K6)

**Files:**
- Modify: `src/features/attempts/lib/attempt-service.ts`
- Create: `src/features/attempts/lib/attempt-service.integration.test.ts`
- Modify: `src/features/attempts/lib/attempt-time.ts`

- [ ] **Step 1: Write failing integration tests**

Cover: start before closesAt ok, at closesAt reject; HARD_CLOSE expiresAt capped; idempotent active attempt; parallel starts one attempt/maxAttempts; exam edit after start does not change attempt window/expiresAt; expired attempt `submittedAt == expiresAt`.

- [ ] **Step 2: Run red**

Run: `npm test -- src/features/attempts/lib/attempt-service.integration.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement service**

Add `startAttempt({ examId, studentId })`, `expireDueAttemptsForStudent`, `finalizeAttempt` updates: DB clock comparisons (`now()`), deterministic `submittedAt = expiresAt` on EXPIRED, snapshot `durationSeconds/extraSeconds/windowClosesAt`, advisory lock or serializable retry. Use parameterized raw SQL where boundary must be DB-clock exact.

- [ ] **Step 4: Run green**

Run: same command. Expected: PASS on PostgreSQL exam_test.

- [ ] **Step 5: Commit**

```bash
git add src/features/attempts/lib/attempt-service.ts src/features/attempts/lib/attempt-service.integration.test.ts
git commit -m "feat(attempts): enforce hard close start and expiry"
```

### Task 4: Save/Submit with clientSeq and DB Clock (K2,K3,K4)

**Files:**
- Modify: `src/features/attempts/lib/attempt-service.ts`
- Modify: `src/features/attempts/actions.ts`
- Modify: `src/features/shared/validation.ts`
- Test: `src/features/attempts/lib/attempt-service.integration.test.ts`

- [ ] **Step 1: Write failing tests**

Cases: save before expiry accepted; save at/after expiry rejected and not scored; stale `clientSeq` does not overwrite newer; submit after expiry returns expired; parallel submits idempotent.

- [ ] **Step 2: Run red**

Run: `npm test -- src/features/attempts/lib/attempt-service.integration.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement raw SQL save + guarded submit**

`saveAnswer` single-statement SQL as spec with `clock_timestamp() < expiresAt` and `WHERE existing.clientSeq < excluded.clientSeq`. `submitAttempt` uses `updateMany`/SQL guard; on success scores only `savedAt < expiresAt`; on miss delegates to expire/finalize. `answerSchema` accepts `clientSeq` integer >= 0.

- [ ] **Step 4: Run green**

Run: same command. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/attempts/lib/attempt-service.ts src/features/attempts/actions.ts src/features/shared/validation.ts src/features/attempts/lib/attempt-service.integration.test.ts
git commit -m "feat(attempts): save and submit with db clock and clientSeq"
```

### Task 5: Extra Time (A2) with Audit

**Files:**
- Modify: `src/features/attempts/lib/attempt-service.ts`
- Modify: `src/features/attempts/actions.ts` or `src/features/exams/actions.ts`
- Modify: `src/features/shared/validation.ts`
- Modify: `src/features/exams/queries.ts`
- Test: `src/features/attempts/lib/attempt-service.integration.test.ts`

- [ ] **Step 1: Write failing tests**

Out of scope in PR #29: the grant-extra-time action and `AttemptTimeAdjustment` audit rows were removed in commit `832e5c8`. If added in a follow-up, grant extra time must increase expiresAt without exceeding `windowClosesAt`, reject a no-op at the cap, never shorten, and use teacher-owner/admin policy as decided (default teacher owner).

- [ ] **Step 2: Run red**

Run: `npm test -- src/features/attempts/lib/attempt-service.integration.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement service + action**

`addExtraTime({ attemptId, actorId, secondsAdded, reason })` transaction: lock attempt row, verify IN_PROGRESS and ownership, compute `newExpiresAt = LEAST(expiresAt + interval, windowClosesAt)`, reject if unchanged, update attempt extraSeconds/expiresAt, insert audit. Expose server action with Zod validation.

- [ ] **Step 4: Run green**

Run: same command. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/attempts/lib/attempt-service.ts src/features/attempts/actions.ts src/features/exams/actions.ts src/features/shared/validation.ts src/features/exams/queries.ts src/features/attempts/lib/attempt-service.integration.test.ts
git commit -m "feat(attempts): add capped extra time with audit"
```

### Task 6: Offline Queue clientSeq and K2×K4 UI

**Files:**
- Modify: `src/features/attempts/lib/offline-answers.ts`
- Create: `src/features/attempts/lib/offline-answers.test.ts`
- Modify: `src/features/attempts/components/AttemptView.tsx`
- Modify: `src/features/attempts/components/AttemptHeader.tsx`
- Modify: `src/features/attempts/components/Timer.tsx`

- [ ] **Step 1: Write failing tests**

Queue stores/increments `clientSeq`; flush reports rejected-after-expiry count; stale seq not sent as newer overwrite; queue cleared on terminal.

- [ ] **Step 2: Run red**

Run: `npm test -- src/features/attempts/lib/offline-answers.test.ts src/features/attempts/components/Timer.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement**

Add `clientSeq` to `PendingAnswer` and IDB schema bump; helper `nextClientSeq`. AttemptView uses real `saveAnswerAction` with clientSeq, handles terminal expired by clearing queue and showing "N câu chưa lưu trước khi hết giờ không được tính". Timer uses offset resync props and `performance.now()` ticking.

- [ ] **Step 4: Run green**

Run: same command. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/attempts/lib/offline-answers.ts src/features/attempts/lib/offline-answers.test.ts src/features/attempts/components/AttemptView.tsx src/features/attempts/components/AttemptHeader.tsx src/features/attempts/components/Timer.tsx src/features/attempts/components/Timer.test.tsx
git commit -m "feat(attempts): sync timer and offline queue clientSeq"
```

### Task 7: Wire Student Exam/Attempt/Result Pages to Real Data

**Files:**
- Modify: `src/app/(student)/exams/page.tsx`
- Modify: `src/app/(student)/exams/exams-client.tsx`
- Modify: `src/features/shared/components/ExamCard.tsx`
- Modify: `src/app/(student)/attempts/[attemptId]/page.tsx`
- Modify: `src/app/(student)/attempts/[attemptId]/result/page.tsx`
- Modify: `src/features/attempts/queries.ts`
- Modify: `src/features/shared/domain/types.ts`
- Test: update affected component/unit tests

- [ ] **Step 1: Write failing tests**

Exam card shows HARD_CLOSE warning text when remaining window < duration; start action calls real start; attempt page renders real DTO without correct answers.

- [ ] **Step 2: Run red**

Run: `npm test -- src/features/shared/components src/features/attempts src/app/(student)` (targeted existing tests)
Expected: FAIL.

- [ ] **Step 3: Implement real wiring**

Replace mock exam list with `listStudentExams()` data and `startAttemptAction`. Replace mock attempt page with `getStudentAttempt` DTO; remove mock branching except dev-only? no, prefer real. Result page uses `getStudentResult`. Ensure DTOs expose only allowed fields.

- [ ] **Step 4: Run green**

Run: targeted tests. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/app/(student) src/features/attempts/queries.ts src/features/attempts/components src/features/shared/components/ExamCard.tsx src/features/shared/domain/types.ts
git commit -m "feat(student): wire exams and attempts to real data"
```

### Task 8: Teacher Extra Time UI

**Files:**
- Modify: `src/features/exams/queries.ts`
- Modify: `src/app/(teacher)/teacher/exams/[examId]/results/page.tsx`
- Create/Modify: `src/features/teacher/components/*` as needed
- Test: component/integration tests

- [ ] **Step 1: Write failing tests**

Teacher sees in-progress attempt row with extra-time control; submitting valid extra time updates displayed expiresAt after refresh; over-cap shows error.

- [ ] **Step 2: Run red**

Run: targeted vitest tests. Expected: FAIL.

- [ ] **Step 3: Implement**

Add action form/button in teacher results for IN_PROGRESS attempts; call `addExtraTimeAction`. Show capped result and audit-friendly confirmation message.

- [ ] **Step 4: Run green**

Run: targeted tests. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/app/(teacher)/teacher/exams/[examId]/results/page.tsx src/features/exams/queries.ts src/features/exams/actions.ts src/features/teacher
git commit -m "feat(teacher): add capped extra time for in-progress attempts"
```

### Task 9: Docs, E2E, and Full Verification

**Files:**
- Modify: `docs/SPEC.md`
- Modify: `docs/REQUIREMENTS.md`
- Modify: `docs/ERD.md`
- Modify: `docs/ARCHITECTURE.md`
- Modify: `docs/SECURITY.md`
- Modify: `docs/PERMISSIONS.md`
- Modify: `docs/DEPLOY.md` (if migration/runbook affected)
- Modify: `AI_LOG.md`
- Modify/Create: `e2e/*attempt*` as needed

- [ ] **Step 1: Update docs for HARD_CLOSE/W1/A2/DB clock/clientSeq**

Record D-07 replacement/supersession, K2×K4 behavior, extra-time audit, new schema fields/constraints.

- [ ] **Step 2: Add/adjust E2E**

Cover start warning when window < duration; auto-expire/submit behavior; offline flush rejected after expiry warning.

- [ ] **Step 3: Run full checks from clean state**

Run with Node `spawnSync` UTF-8, `NO_COLOR=1`:

```bash
Remove-Item -Recurse -Force .next -ErrorAction SilentlyContinue
npm ci
npm run db:generate
npm run build
npm run lint
npm run typecheck
npm test
npm run format:check
npm run test:e2e
```

Expected: all EXIT=0; capture full output.

- [ ] **Step 4: Commit**

```bash
git add docs e2e AI_LOG.md
git commit -m "docs: record hard close attempt clock rules"
```

## Execution Handoff

Plan complete and saved to `docs/superpowers/plans/2026-12-03-exam-attempt-clock.md`. Please review the plan. Which execution approach would you prefer?

- **Subagent-driven** - fresh subagent per task + review gates; slower, higher confidence.
- **Native** - I implement in this session task-by-task; faster, one final review.

For this plan I recommend **Subagent-driven**, because the work crosses schema, DB-clock SQL, offline queue semantics, and student/teacher UI with several K2-K4 invariants where a missed edge case is costly. Does the plan capture what you want, and which approach should we use?
