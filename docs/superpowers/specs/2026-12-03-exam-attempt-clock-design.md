# Exam Attempt Clock — Design

**Date:** 2026-12-03  
**Branch:** `feature/exam-attempt-clock` (from `origin/main@4581200`)  
**Status:** Implemented on `feature/exam-attempt-clock` (PR #29); updated 2026-12-03 after verification at commit `832e5c8`. The `AttemptTimeAdjustment` model below was removed from the schema and migration because it is outside the 12-model MVP scope; extra time is not implemented in this PR. See [`../../reviews/2026-12-03-verification-before-completion.md`](../../reviews/2026-12-03-verification-before-completion.md).

## Context

SPEC D-07/D-16/D-20/D-21 and current implementation model exam time as `closesAt` blocks start only; started attempts get full `durationMinutes`. The current code uses app-clock `Date` checks, `submittedAt = now` on lazy expiry, no `clientSeq`, and mock-backed student attempt/exam pages.

This design implements the two-clock model requested by the project owner with these locked decisions:

- **Option A / HARD_CLOSE only.** No teacher setting. `closesAt` blocks start **and** ends running attempts.
- **W1.** If remaining window < duration, student may still start; UI warns clearly. `expiresAt` is capped at `windowClosesAt`.
- **A2.** Extra time is in MVP, but `expiresAt` can never exceed `windowClosesAt`.
- **DB clock single-statement** for save/submit/expire boundary checks, executed inside the transaction. Deviation at commit `832e5c8`: `expireDueAttemptsForStudent` binds the server-side `now` parameter instead of `clock_timestamp()` so the boundary is deterministic and testable; the value still comes from the server, never from the client.

## Goals

- Server is the sole authority for attempt time (K2).
- Exam window and attempt clock are separate concepts with explicit rules.
- Running attempts are immutable against later exam edits (K5).
- Offline/retry writes cannot overwrite newer answers and cannot be scored after expiry (K2, K4, D-21).
- Start/submit/save remain idempotent and race-safe (K3).

## Non-goals

- `FULL_DURATION` policy, per-exam end policy setting, or teacher-selectable policy UI.
- Extending an attempt beyond exam `closesAt`.
- Cron/background worker; expiry remains lazy (D-06) plus boundary checks on writes.
- Regrade, manual score edit, or changing submitted/expired attempts.

## Rules

1. **Exam window:** student may start only when `opensAt <= now < closesAt` (DB clock).
2. **Attempt clock:** on start, compute once and store:
   - `durationSeconds = exam.durationMinutes * 60`
   - `extraSeconds = 0`
   - `windowClosesAt = exam.closesAt` (snapshot)
   - `baseExpiresAt = min(startedAt + durationSeconds, windowClosesAt)`
   - `expiresAt = min(baseExpiresAt + extraSeconds, windowClosesAt)` (equals base initially)
3. **Freeze:** after start, exam edits to duration/opensAt/closesAt/allowReview/question content do not affect the attempt snapshot or frozen `expiresAt/windowClosesAt` (K5).
4. **Extra time (A2):** teacher can add seconds/minutes to an `IN_PROGRESS` attempt with reason and audit record. Update is `expiresAt = LEAST(expiresAt + addedSeconds, windowClosesAt)`, `extraSeconds = extraSeconds + addedSeconds`. Never shorten, never exceed `windowClosesAt`.
5. **Save:** accepted only when attempt is `IN_PROGRESS` and `clock_timestamp() < expiresAt` in the same SQL statement. Rejected writes return terminal/rejected state; client shows K2×K4 message when caused by expiry after offline selection.
6. **Submit:** `IN_PROGRESS && now() < expiresAt` -> `SUBMITTED`, `submittedAt = now()`. If already terminal return existing result. If expired/missed boundary, expire path runs.
7. **Expire:** `IN_PROGRESS && now() >= expiresAt` -> `EXPIRED`, `submittedAt = expiresAt` (deterministic), score only answers with `savedAt < expiresAt`.
8. **Scoring:** snapshot-based, `savedAt < expiresAt` filter, all-or-nothing multi-answer, no negative (K5, K7, D-20).
9. **Idempotent start:** existing active unexpired attempt is returned; do not create a new attempt (D-13). Parallel starts cannot exceed `maxAttempts` and cannot create two active attempts.

## Data Model

### Exam

No `endPolicy` field (HARD_CLOSE is the only policy). Existing fields remain. Validation keeps `closesAt > opensAt`, `durationMinutes 1..480`.

### Attempt (additions/snapshots)

| Field | Type | Notes |
|---|---|---|
| `durationSeconds` | Int | snapshot of exam duration at start |
| `extraSeconds` | Int @default(0) | accumulated granted seconds; informational + audit total |
| `windowClosesAt` | DateTime | snapshot of `exam.closesAt` at start; caps expiry (A2, K5) |

Existing: `startedAt`, `expiresAt`, `submittedAt`, `status`, `seed`, `maxScore`, `allowReview`, `attemptNumber`.

### AttemptTimeAdjustment (removed)

This model is **not in the committed schema**. It was dropped in commit `832e5c8` together with its two relation fields and its CREATE TABLE block in migration `20261203154823`, so the schema has exactly the 12 MVP models expected by `src/constants/schema.test.ts`. `Attempt.extraSeconds` remains as an informational field, but the grant-extra-time action and its audit trail are out of scope for this PR. Do not add this table back without a named follow-up and an updated ERD.

### AttemptAnswer (addition)

| Field | Type | Notes |
|---|---|---|
| `clientSeq` | Int @default(0) | monotonic per attempt/question from client queue; server ignores stale updates where existing.clientSeq >= incoming.clientSeq |

## Database Constraints / Indexes

Migration adds raw SQL:

```sql
ALTER TABLE "Exam" ADD CONSTRAINT exam_window_chk CHECK ("closesAt" > "opensAt");
ALTER TABLE "Exam" ADD CONSTRAINT exam_duration_chk CHECK ("durationMinutes" BETWEEN 1 AND 480);

ALTER TABLE "Attempt" ADD CONSTRAINT attempt_expiry_chk CHECK ("expiresAt" > "startedAt");
ALTER TABLE "Attempt" ADD CONSTRAINT attempt_extra_seconds_chk CHECK ("extraSeconds" >= 0);
ALTER TABLE "Attempt" ADD CONSTRAINT attempt_duration_seconds_chk CHECK ("durationSeconds" > 0);
ALTER TABLE "Attempt" ADD CONSTRAINT attempt_window_close_chk CHECK ("expiresAt" <= "windowClosesAt");
ALTER TABLE "Attempt" ADD CONSTRAINT attempt_state_chk CHECK (
  ("status" = 'IN_PROGRESS' AND "submittedAt" IS NULL) OR
  ("status" IN ('SUBMITTED','EXPIRED') AND "submittedAt" IS NOT NULL AND "submittedAt" <= "expiresAt")
);

CREATE UNIQUE INDEX attempt_one_active
  ON "Attempt" ("examId","studentId") WHERE "status" = 'IN_PROGRESS';
```

Existing unique `(examId, studentId, attemptNumber)` remains the max-attempt race guard.

## Core Operations

### Start Attempt

Transaction (Serializable, DB clock):

1. `SELECT pg_advisory_xact_lock(hashtext($examId || ':' || $studentId))` or rely on Serializable + unique indexes; preferred: advisory lock scoped to exam+student to reduce serialization failures.
2. Lazy-expire student's stale `IN_PROGRESS` attempts for this exam where `expiresAt <= now()`.
3. Load exam + question snapshot sources. Reject if missing/not open for start (`now() < opensAt OR now() >= closesAt`) or no questions.
4. If active unexpired attempt exists, return it (idempotent).
5. Count attempts for exam+student; reject if >= maxAttempts.
6. Compute:
   - `startedAt = now()`
   - `windowClosesAt = exam.closesAt`
   - `durationSeconds = exam.durationMinutes*60`
   - `expiresAt = LEAST(startedAt + make_interval(secs => durationSeconds), windowClosesAt)`
7. Insert Attempt + AttemptQuestion/AttemptOption snapshots (seeded shuffle). Return DTO.

`W1`: no minimum remaining window; warning is UI-only when `windowClosesAt - serverNow < durationSeconds`.

### Save Answer

Single SQL statement (raw, parameterized `$queryRaw`), DB clock:

```sql
INSERT INTO "AttemptAnswer" ("id","attemptId","attemptQuestionId","selectedOptionIds","savedAt","clientSeq")
SELECT $1, a."id", $2, $3::text[], clock_timestamp(), $4
FROM "Attempt" a
WHERE a."id" = $5
  AND a."studentId" = $6
  AND a."status" = 'IN_PROGRESS'
  AND clock_timestamp() < a."expiresAt"
ON CONFLICT ("attemptId","attemptQuestionId") DO UPDATE
SET "selectedOptionIds" = EXCLUDED."selectedOptionIds",
    "savedAt" = EXCLUDED."savedAt",
    "clientSeq" = EXCLUDED."clientSeq"
WHERE "AttemptAnswer"."clientSeq" < EXCLUDED."clientSeq"
RETURNING "savedAt", "clientSeq";
```

Guards before/around SQL: attempt belongs to student; question belongs to attempt; selected option IDs belong to question snapshot; SINGLE allows <=1. Zero-row return => re-read attempt to classify `expired/terminal/not_found/stale`.

### Submit

`UPDATE "Attempt" SET status='SUBMITTED', submittedAt=now() WHERE id=$1 AND studentId=$2 AND status='IN_PROGRESS' AND now() < "expiresAt" RETURNING id;`
If 0 rows: load attempt; if not found 404; if terminal return current; if expired run expire path. On success, compute score from snapshot answers where `savedAt < expiresAt`, persist awarded points and score in same transaction.

### Expire (lazy)

`UPDATE "Attempt" SET status='EXPIRED', submittedAt="expiresAt" WHERE ... status='IN_PROGRESS' AND now() >= "expiresAt" ...` then score using `savedAt < expiresAt`. `submittedAt` is always `expiresAt` for EXPIRED.

### Add Extra Time (A2)

Teacher-only, own exam, attempt IN_PROGRESS:

```sql
UPDATE "Attempt"
SET "extraSeconds" = "extraSeconds" + $added,
    "expiresAt" = LEAST("expiresAt" + make_interval(secs => $added), "windowClosesAt")
WHERE id=$attemptId AND status='IN_PROGRESS'
RETURNING "expiresAt", "extraSeconds", "windowClosesAt";
```

Not implemented in this PR: there is no grant-extra-time action and no audit row, because `AttemptTimeAdjustment` was removed in commit `832e5c8`. Keep the cap at `windowClosesAt`; if the action is added later, reject a no-op with "Không thể gia hạn vượt giờ đóng đề." and write the audit row in the same transaction.

## Client Behavior

- `Timer` receives `serverNow` + `expiresAt` from server payload; computes `offset = serverNowAtReceive - Date.now()`; displays `expiresAt - (Date.now()+offset)` using `performance.now()` tick.
- Resync offset on every save/submit/start/result fetch response and on window focus/visibilitychange by calling lightweight attempt clock endpoint/server action returning `{serverNow, expiresAt, status}`.
- At 0: lock inputs, auto-submit. Server decides final state.
- Offline queue entry: `{attemptId, questionId, optionIds, clientSeq, savedAtClient}`. `clientSeq` increments per question mutation in attempt. Queue flush sends ascending seq; stale server response ignored.
- K2×K4: if flush after expiry is rejected terminal-expired, keep local selection visible as not-saved-before-deadline? No: remove attempt queue, mark affected question(s) with warning "N câu chưa lưu trước khi hết giờ không được tính" (count from rejected queue items), never count them.
- On `SUBMITTED/EXPIRED` and logout: clear IndexedDB queue for attempt/all attempts as applicable.

## UI Changes

- **Exam start card/page:** show duration, attempts remaining, scoring rule, and HARD_CLOSE warning: "Bài làm kết thúc khi hết giờ làm bài hoặc khi đề đóng, tùy thời điểm nào đến trước." If remaining window < duration, show explicit warning with remaining window time.
- **Attempt header/timer:** unchanged layout, but backed by real attempt DTO and resync.
- **Student exams page:** real data from DB; Start/Continue/View result actions use real attempt state.
- **Teacher exam results:** add "Thêm thời gian" action for `IN_PROGRESS` attempts; modal/form with minutes/seconds input and reason; shows current expiresAt/windowClosesAt and resulting capped expiresAt.

## Authorization / K1-K8

- K1: attempt DTO never includes `isCorrect` or correct option IDs before review allowed.
- K2: all time decisions by DB clock in SQL; client clock display-only.
- K3: status transition guards + partial unique active index + unique attemptNumber.
- K4: save immediately, IndexedDB queue with `clientSeq`; K2 wins on expiry.
- K5: snapshot question/option/text/points/type and attempt window/duration/extra at start; exam edits do not mutate attempts.
- K6: seed stored server-side; deterministic shuffle.
- K7: unchanged all-or-nothing scoring.
- K8: requireRole + ownership checks; 404 for unauthorized records.

## Testing Plan (TDD for K2-K7)

### Integration (real PostgreSQL)

- Start at `closesAt - 1ms` succeeds; at `closesAt` fails.
- HARD_CLOSE: `expiresAt == min(startedAt+duration, closesAt)`.
- Save before `expiresAt` accepted; at/after rejected and not scored (fake timer / DB time manipulation via SQL transaction-safe test helpers).
- Two parallel starts create one active attempt; attempts never exceed `maxAttempts`.
- Exam edit after start does not change `expiresAt/windowClosesAt`.
- Expired attempt gets `submittedAt == expiresAt` regardless of sweep time.
- Out-of-order queue replay (`clientSeq`) never overwrites newer answer.
- Extra time increases `expiresAt` but not above `windowClosesAt`; audit row created; no-op above cap rejected.
- K4×K2: queued answer flushed after expiry is rejected, not scored, queue cleared.

### Unit

- `attempt-time` computes HARD_CLOSE expiry and warning state.
- Timer offset/remaining pure helpers.
- `clientSeq` ordering helper for offline queue.
- Validation: extra time reason/minutes bounds.

### E2E (Playwright)

- Start warning when remaining window < duration.
- Attempt timer shows server-synced countdown and auto-submit/expire state.
- Offline answer then reload then reconnect before expiry saves; after expiry shows "không được tính" warning.
- Teacher adds extra time to in-progress attempt; student sees updated expiry after resync.

## Docs / Process

- Update `docs/SPEC.md` (D-07, D-16/D-20/D-21, time section, K2/K4 evidence rows).
- Update `docs/REQUIREMENTS.md`, `docs/ERD.md`, `docs/ARCHITECTURE.md`, `docs/SECURITY.md`, `docs/PERMISSIONS.md` as affected.
- Add migration note and any ADR if needed by repo convention.
- Add `AI_LOG.md` entry; full verification output in PR body.
- Create PR from latest `main` with `gh` after full checks pass.
