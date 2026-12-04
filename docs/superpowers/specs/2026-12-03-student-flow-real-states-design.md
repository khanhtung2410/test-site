# Student Flow + Real States — Design

**Date:** 2026-12-03
**Branch:** `review/gaps-and-missing-states` (from `main@916d2961`)
**Status:** Draft, pending owner approval.
**Related:** `docs/reviews/2026-12-03-requesting-code-review.md` (findings C1-C4, I1-I10, M1-M4, M6).

## Intent and why

The shipped app is mock-driven: the student path (`/exams`, `/attempts/[id]`, result) reads mock data, the real queries/actions have no call sites, and the "empty/error" screens are `?state=` demos that never fire from a real failure. This milestone makes the **student attempt demo real end-to-end** and adds **data-driven empty, error and loading states** on that path. It also fixes the two DB-constraint bugs (C2, C3) that make a real attempt fail near `closesAt` and on late submit, so the attempt demo can actually run.

Teacher and admin pages stay mock-backed in this milestone. They are the next milestone.

## Decisions already made

- **Scope (owner):** student flow + real states; teacher/admin deferred.
- **Approach (owner):** C — hybrid. RSC reads via `queries.ts`, writes via Server Actions, plus REST only where the browser needs something outside React's action lifecycle (clock resync, offline flush).
- **Clock policy:** HARD_CLOSE is the implemented policy (design `2026-12-03-exam-attempt-clock-design.md:11-14`); the product docs will be corrected to match (finding I1), not the other way around.

## Goals

- A student can list exams, start an attempt, answer, save, reload, go offline and back, submit, and see a real result read from PostgreSQL.
- Empty, error and loading states are driven by real query results and failures, not by `?state=`.
- C2 and C3 are fixed and covered by red-then-green tests. I3, I6, I9 are fixed on the student path.
- K1, K2, K3, K4, K6, K7, K8 have acceptance evidence on the student path. K5 gets snapshot and invariance tests.
- Offline rule K2 > K4 is visible to the user: an answer saved after expiry is not scored, and the UI says so.

## Non-goals

- Wiring teacher/admin pages (C1 remainder) — next milestone.
- FR-24 CSV import, FR-25 per-question statistics, FR-26 answer review beyond the current gate, FR-27 class assignment.
- Grant-extra-time action and audit rows (already out of scope in the clock design).
- Cron/background sweep; expiry stays lazy (D-06).
- Camera proctoring, anti-screenshot, tab detection, self-registration, social login, payments, regrade, hard delete, multi-language UI.
- A full rewrite of auth or the scoring engine.
- Lighthouse/axe acceptance runs (separate Giai đoạn 5 work).

## Anti-goals

- Shipping states that look real but are still fed by mock data.
- Two sources of truth for permissions or errors (finding I7): the student path either uses the central helpers or the ad-hoc guards, not both.
- Any client-side decision that extends time or scores an answer.

## Constraints

- K1: correct answers never reach the browser during an attempt. DTOs only; E2E scans HTML/RSC/network.
- K2: server is the only clock. `expiresAt`/`serverNow` from server; writes checked inside the transaction; client timer is display-only.
- K3: only `IN_PROGRESS -> SUBMITTED` or `IN_PROGRESS -> EXPIRED`; start/submit idempotent; `updateMany` guard and unique `(examId, studentId, attemptNumber)` and the partial one-active index remain.
- K4: every selection saved immediately; offline queue in IndexedDB; unsaved indicator.
- K2 wins K4: an offline answer flushed after `expiresAt` is not scored; the queue is cleared on `SUBMITTED`/`EXPIRED` and on logout.
- K5: snapshot `AttemptQuestion`/`AttemptOption` at start; scoring uses the snapshot.
- K6: seeded stable shuffle; scoring by option ID.
- K7: all-or-nothing multi-answer, no partial credit.
- K8: every page/action calls `requireRole`/ownership; unauthorized returns indistinguishable 404.
- AGENTS.md: never `prisma migrate reset`/`--force-reset`; use `exam_test`/`exam_e2e`; checks captured via Node `spawnSync` UTF-8 `NO_COLOR=1`; docs and AI_LOG per round.
- Next.js 16: read `node_modules/next/dist/docs/` before writing App Router code; verify route types via `next typegen`.

## Approaches considered

| Option | Sketch | Trade-off |
|---|---|---|
| A. Server-first | RSC reads + Server Actions for writes; clock resync as a Server Action; offline flush calls `saveAnswerAction`. | Fewest moving parts, strongest K1/K8 single layer; least API-like, action-as-poll is unusual. |
| B. REST-first | `/api/student/exams`, `/api/attempts/[id]`, answers, submit, clock; client fetches all. | Explicit HTTP surface, easy SW interception; duplicates auth/validation, widens attack surface, departs from RSC. |
| C. Hybrid (chosen) | RSC reads via `queries.ts`; writes via Server Actions; add `GET /api/attempts/[id]/clock` and `POST /api/attempts/[id]/answers` only. | Real endpoints where the browser needs them; K1/K8 stay in one place; no duplicated mutation logic. |

## Design

### 1. Data plumbing

Reuse the existing query/action modules; do not create a parallel layer.

- **Reads (RSC):**
  - `/exams` -> `listStudentExams()` (`src/features/attempts/queries.ts:21`). Extend the DTO to carry `activeAttemptId`, `latestAttemptId`, `attemptsUsed`, `maxAttempts`, and the W1 window warning input (`windowClosesAt`, `serverNow`).
  - `/attempts/[attemptId]` -> `getStudentAttempt()` (`queries.ts:82`). DTO already hides `isCorrect`; add `currentQuestionIndex` from the offline store on the client, not hard-coded `0`.
  - `/attempts/[attemptId]/result` -> `getStudentResult()` (`queries.ts:134`). Fix I9: return `{ questionId, prompt, chosenLabels, correctLabels }`.
- **Writes (Server Actions):**
  - `startAttemptAction` (`actions.ts:15`): fix C2 by passing `exam.closesAt` as the third argument to `getAttemptExpiresAt`. Keep idempotent start.
  - `saveAnswerAction` (`actions.ts:112`): add `clientSeq` idempotency (ignore stale `clientSeq`), keep expiry check inside the transaction.
  - `submitAttemptAction` (`actions.ts:182`): fix C3 by deriving `submittedAt` from `finalStatus` in `finalizeAttempt` (`attempt-service.ts:160`).
- **Expiry:** `expireDueAttemptsForStudent` must score or delegate to `finalizeAttempt` (I3); it is currently a bare `UPDATE`. Either remove it and rely on `finalizeAttempt`, or make it call it per attempt inside the transaction.
- **Permissions/errors (I7):** the student actions adopt the central `requireRole` (already used); page-level guards stay `requireRole`. Do not leave `requirePermission`/`toActionState` as test-only duplicates — either adopt on the student path or delete them in a follow-up; this milestone adopts `toActionState` for the coded business errors in I6.

### 2. Routes and states

- **`/exams`:** server component awaits `listStudentExams()`; passes DTOs to the client island. `ExamCard` gets real `activeAttemptId`/`latestAttemptId` so "Làm tiếp" and "Xem kết quả" are correct. Empty state is rendered when the real list is empty; error state is handled by `error.tsx`.
- **`/attempts/[attemptId]`:** server component awaits `getStudentAttempt()`. If `SUBMITTED`/`EXPIRED`, redirect to the result page. Render `AttemptView` with the real DTO. Answers save through `saveAnswerAction` with an optimistic UI and per-question "đã lưu"/"chưa lưu" indicator.
- **`/attempts/[attemptId]/result`:** server component awaits `getStudentResult()`; locked vs revealed comes from `allowReview` + `closesAt`; empty breakdown renders an explicit state; `notFound()` only for true unauthorized/unknown.
- **States:** add `error.tsx` and `loading.tsx` for the `(student)` group (and reuse for `(teacher)`/`(admin)` in the next milestone). `error.tsx` provides `reset()` retry; `loading.tsx` is a skeleton of the real layout. `not-found.tsx` stays generic.
- **Business errors (I6):** `startAttemptAction` returns coded `ActionState` (`CLOSED`, `NO_ATTEMPTS`, `NOT_OPEN`) instead of `notFound()` for business refusals, and `/exams` renders the Vietnamese message. Unknown/unauthorized still returns 404.

### 3. Offline queue and clock (hybrid)

- **Register the service worker:** mount `ServiceWorkerRegistration` once in the `(student)` layout (or root), so `public/service-worker.js` is actually used.
- **Queue:** on each selection, write to IndexedDB via `offline-answers.ts` and attempt `saveAnswerAction`. On reconnect, flush in order. `AttemptQueueCleanup` mounts on the result page and clears the attempt queue.
- **Clock resync:** `GET /api/attempts/[id]/clock` returns `{ serverNow, expiresAt, status }` for the authenticated owner. The client calls it on `focus`/`visibilitychange` and on mount. `Timer` keeps `setInterval` for display only; it no longer decides submit.
- **Offline flush endpoint:** `POST /api/attempts/[id]/answers` validates session + Zod + ownership, is idempotent by `clientSeq`, and returns `accepted | terminal | expired`. It shares the same service function as `saveAnswerAction` so there is one mutation path.
- **K2 > K4 messaging:** if a flush is rejected because `now >= expiresAt`, the client shows "N câu chưa lưu trước khi hết giờ không được tính", and the server scores only answers with `savedAt < expiresAt`.

### 4. Schema and migration

No new model (schema stays at 12 models). `AttemptAnswer.clientSeq` already exists.

**I8 (my call):** do not edit the already-applied `20261203154823` migration and do not add a migration that could never run. If a legacy row violated the constraint the merged migration would already have aborted; if it succeeded, there is nothing left to repair. Instead add an idempotent pre-deploy repair script `scripts/repair-attempt-submitted-at.mjs`:

```sql
UPDATE "Attempt"
SET "submittedAt" = LEAST("submittedAt", "expiresAt")
WHERE "status" IN ('SUBMITTED','EXPIRED')
  AND "submittedAt" IS NOT NULL
  AND "submittedAt" > "expiresAt";
```

The script is dry-run by default and takes `--apply`; `DEPLOY.md` documents it as a step that must run **before** `migrate deploy` on any database that predates the constraint. Add a test with a legacy-shaped fixture proving the script repairs the row and is idempotent. This replaces the earlier "milestone 2" migration and touches no applied migration.

### 5. Tests (TDD)

Write the red test first for K2/K3 and the DTO fix, then implement.

- **C2:** start an exam with `remaining window < duration` -> `expiresAt == closesAt`, insert succeeds, no 500.
- **C3:** `finalizeAttempt(..., 'SUBMITTED', now > expiresAt)` -> `EXPIRED`, `submittedAt == expiresAt`.
- **I3:** expiring an attempt with saved answers writes a non-null score and per-question `isCorrect`/`awardedPoints`.
- **I9:** result DTO returns `{ questionId, prompt, ... }`; duplicate prompt text yields distinct keys.
- **K3/K5:** real `Promise.all` parallel start; edit the exam after start; assert snapshot rows and score invariance.
- **K1:** E2E scans HTML, RSC payload and network responses for `isCorrect`.
- **K2/K4:** fake timer / short duration -> save after expiry is not scored and returns terminal.
- **E2E acceptance** on `exam_e2e`: normal, reload, offline (`context.setOffline`), expiry. Depends on fixing the 13 chromium desktop timeouts (`fix/e2e-chromium-timeouts`) or those specs will be flaky.
- **Auth:** direct Server Action call with wrong role is rejected; unauthorized record returns 404.

### 6. Error/empty/loading states

- `(student)/error.tsx`: Vietnamese message + "Thử lại" calling `reset()`.
- `(student)/loading.tsx`: skeleton cards/attempt shell.
- Empty states data-driven for exams list, results list, result breakdown.
- Retry actually re-runs the query, not `router.refresh()` over mock data.

### 7. Documentation

- SPEC D-07/§6 and REQUIREMENTS BR-03/BR-04 updated to HARD_CLOSE (I1).
- ERD/ARCHITECTURE updated for `windowClosesAt`, `durationSeconds`, `clientSeq`, and the new endpoints.
- HANDOVER updated to `main@916d296` (PR #29 merged) (I10).
- Review file + AI_LOG entry per AGENTS.md.

## Milestone order

1. C2 + C3 + I3 red tests, then fixes (K2/K3).
2. I8 migration repair + test.
3. Wire `/exams` read + `startAttemptAction` + empty/error/loading.
4. Wire `/attempts/[id]` read/save/submit + result.
5. Offline queue + clock endpoints + K2>K4 messaging.
6. I6 coded errors + I9 DTO.
7. Acceptance E2E + K1 scan.
8. Docs (I1, I10) and full check set.

## Risks and open questions

- **E2E chromium timeouts (13)** block acceptance evidence; must be fixed on `fix/e2e-chromium-timeouts` or folded into this branch before claiming E2E pass.
- **Service worker in dev:** SW only runs in a production build; E2E uses `next start`, so offline tests must run against the built server.
- **Expiry E2E clock:** needs a controllable clock (short duration seed or a DB update via a reviewed script), not client time manipulation.
- **Snapshot creation:** `startAttemptAction` already creates snapshot rows; `startAttempt` in `attempt-service.ts` does not. The plan must pick one implementation and delete the divergent one so K5 has a single path.

## What is left to the builder

- Exact component boundaries and skeleton visuals.
- Toast/indicator copy beyond the required K2>K4 message.
- Whether `requirePermission`/`toActionState` are adopted or deleted on the student path.
