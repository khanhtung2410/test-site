# Review 2026-12-10 — requesting-code-review (A4/A5/B1)

- Reviewer: subagent (general-purpose, read-only) dispatched via `requesting-code-review`
- Date (local): 2026-12-10
- Commit reviewed (Head): `b270044` (branch `fix/a4-a5-b1-attempt-clock-lock`, HEAD)
- Base (recorded at review): `d16b6ac` (`main` before this branch)
- Notes: This review was produced after local implementation of Task 4/5/8 (A4 clock inside transaction, A5 lock-first finalize, B1 boundary tests) per `docs/superpowers/plans/2026-12-09-checklist-dot-3-remediation.md` and rulings `R12–R14`.

## Plan / requirements context

- `docs/superpowers/plans/2026-12-09-checklist-dot-3-remediation.md` (Task 4, 5, 8)
- `.superpowers/sdd/2026-12-09-checklist-dot-3-remediation/rulings-a4-a5-b1.md` (R12–R14)
- `AGENTS.md` invariants K2, K3, K4, K5; testing rules (integration/E2E first)

## Strengths

- A4 clock injected via `Clock` type; `clock()` evaluated inside `$transaction` callbacks so Serializable retries re-evaluate time (service + callers updated).
- A5 `finalizeAttempt` locks row (`updateMany` id + IN_PROGRESS, `updatedAt` only) before reading questions/answers; Read Committed kept for finalization flow; semantics preserved.
- B1 boundary coverage added (1ms before scored, exactly equal not scored, save at `now == expiresAt` terminal/no answer).
- B1 mutation evidence recorded locally: flipped `savedAt < expiresAt` to `<=` caused the equal-timestamp test to fail (`EXIT=1`) then reverted (`EXIT=0`).
- Test isolation: pinned `listStudentExams` to fake time to avoid cross-test expiry of fixture due to real clock.

## Issues

### Critical (Must Fix)

- **Route unit test / route mismatch (fixed after review):**
  - File: `src/app/api/attempts/[attemptId]/answers/route.test.ts:80` (before fix), `src/app/api/attempts/[attemptId]/answers/route.ts`
  - What was wrong: test expected `clock: expect.any(Function)` while route no longer passed `clock`.
  - Why it mattered: unit test failed (`EXIT=1`), blocking `npm test`.
  - Fix applied in commit `680334a`: removed `clock` from expected payload; route relies on service default.
  - Decision: **Accepted** (fixed in this branch).

### Important (Should Fix)

- **A5 lock-race test used a fixed sleep (hardened after review):**
  - File: `src/features/attempts/lib/attempt-service.integration.test.ts` (A5 test)
  - What was wrong: `setTimeout(200)` could allow a false-green on slow hosts; reviewer recommended synchronization on expiry lock attempt.
  - Fix applied in commit `680334a`: instrumented second `$transaction` to signal when the expiry’s first `attempt.updateMany` runs, wait for that signal before releasing the save lock.
  - Decision: **Accepted** (fixed in this branch).

- **A4 retry test still uses a fixed sleep (low risk noted):** `hold` transaction sleeps ~300ms; review noted flakiness risk on very slow hosts but lower severity than the expiry test. **Decision:** **Rejected for now** — plan prescribed; no observed flake. Revisit if CI flakes appear.

### Minor (Nice to Have)

- **Unused `now` removed:** `src/features/exams/queries.ts` (fixed in `680334a`). Decision: **Accepted**.
- **Dead branch in `finalizeAttempt` (locked success path):** `attempt.status !== 'IN_PROGRESS'` after lock is unreachable in normal flow (noted by reviewer). Decision: **Rejected for now** — harmless defensive code; avoid churn.
- **B1 tests grouped under `saveAnswer` describe rather than separate `K2 boundary` describe:** traceability is slightly weaker. Decision: **Rejected for now** — behavior covered.
- **Verification evidence not committed before review:** AI_LOG and review file created/updated in this flow. Decision: **Accepted** (being addressed now).

## Declined by reviewer (recorded)

Reviewer listed: `submitAttemptAction` still uses `new Date()` (outside A4 scope), `queries.ts`/`getStudentAttempt`/`getStudentResult` use real time, `expireDueAttempts` double-clock call per plan, pure helper `now` params out of scope, K1/schema unchanged, broad timezone fixture cleanup out of scope, E2E not judged in depth beyond change scope. Executor accepts these deferrals.

## Recommendations applied / remaining

- Applied: route test fix, hardened A5 race test, removed unused `now`, style commit.
- Remaining: consider locking A4 hold with a barrier if flakes occur; optional refactor to remove unreachable status branch.

## Assessment

- **Ready to merge?** With fixes (follow-up validation) — reviewer said “With fixes”; after our fixes: **With fixes** pending full CI-equivalent verification evidence attached in PR (full check output + E2E results documented). 
- **Reasoning:** Core A4/A5/B1 design matches rulings; the critical route test mismatch and the brittle expiry lock test were fixed on branch; final confidence requires attaching full command outputs (lint/typecheck/test/format/language/build + E2E) in the PR body.
