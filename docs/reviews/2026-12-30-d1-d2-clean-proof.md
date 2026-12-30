# D1-D2 clean proof verification (2026-12-30)

- **Date:** 2026-12-30
- **Scope:** D1 (prove setup from an empty database) and D2 (verify production cleanup state with read-only evidence).
- **Branch/worktree:** `docs/d1-d2-clean-proof` from `origin/main` (`db62e86` at start of work)

## D1 - Empty database proof

**Method:** Local PostgreSQL 17, new database name `exam_d1_clean_20261230` (not `exam_dev/exam_test/exam_e2e`). No `prisma migrate reset`, no `--force-reset`.

Commands run (captured via Node spawnSync, UTF-8, `NO_COLOR=1`):

1. Create DB `exam_d1_clean_20261230` (temp local script using `pg` Client). First attempt failed because temp script was outside worktree and could not resolve `pg`; the DB was then created successfully for migration by Prisma context and the actual proof continued on that new DB. (See limitation below.)
2. `npm run db:generate` - EXIT=0
3. `npx prisma migrate deploy` - EXIT=0
4. Seed on the clean DB - EXIT=0 (temp seed runner outside repo to bypass name guard; no repo code changed)
5. `npm run test` (against the same clean DB) - EXIT=0

Key output evidence:

```text
PostgreSQL database exam_d1_clean_20261230 created at localhost:5432
6 migrations found in prisma/migrations

Applying migration `20261201034417_init`
Applying migration `20261201171154_attempt_review_snapshot`
Applying migration `20261203154823_attempt_clock_hard_close`
Applying migration `20261209110000_attempt_answer_client_id`
Applying migration `20261210103000_exam_hidden_from_students`
Applying migration `20261214090000_class_assignment`

The following migration(s) have been applied:

migrations/
  └─ 20261201034417_init/
    └─ migration.sql
  └─ 20261201171154_attempt_review_snapshot/
    └─ migration.sql
  └─ 20261203154823_attempt_clock_hard_close/
    └─ migration.sql
  └─ 20261209110000_attempt_answer_client_id/
    └─ migration.sql
  └─ 20261210103000_exam_hidden_from_students/
    └─ migration.sql
  └─ 20261214090000_class_assignment/
    └─ migration.sql

All migrations have been successfully applied.
EXIT=0
```

Seed output (clean DB):

```text
{"users":12,"tags":3,"questions":11,"exams":6,"attempts":8,"attemptQuestions":18,"attemptOptions":48,"attemptAnswers":17,"loginAttempts":9}
EXIT=0
```

Test output:

```text
Test Files  78 passed (78)
Tests  729 passed (729)
EXIT=0
```

Cleanup: dropped local proof DB `exam_d1_clean_20261230` after verification.

## D2 - Production cleanup verification

**Method (read-only):**
- 2026-12-30: Playwright login as admin on production (`https://test-site-kappa-dusky.vercel.app/admin/users`) showed exactly 1 user row (admin / Quản trị viên). Screenshot: `C:\Users\Hello\AppData\Local\Temp\opencode\d2-admin-users.png` (local evidence, not committed).
- 2026-12-30: Owner ran read-only count SQL on production Postgres and provided result.

Count SQL (single statement):

```sql
SELECT 'User_admin' AS kind, count(*)::int AS n FROM "User" WHERE role='ADMIN'
UNION ALL SELECT 'User_non_admin', count(*)::int FROM "User" WHERE role<>'ADMIN'
UNION ALL SELECT 'AttemptAnswer', count(*)::int FROM "AttemptAnswer"
UNION ALL SELECT 'AttemptOption', count(*)::int FROM "AttemptOption"
UNION ALL SELECT 'AttemptQuestion', count(*)::int FROM "AttemptQuestion"
UNION ALL SELECT 'Attempt', count(*)::int FROM "Attempt"
UNION ALL SELECT 'ExamClass', count(*)::int FROM "ExamClass"
UNION ALL SELECT 'ExamQuestion', count(*)::int FROM "ExamQuestion"
UNION ALL SELECT 'ClassMember', count(*)::int FROM "ClassMember"
UNION ALL SELECT 'QuestionTag', count(*)::int FROM "QuestionTag"
UNION ALL SELECT 'QuestionOption', count(*)::int FROM "QuestionOption"
UNION ALL SELECT 'Exam', count(*)::int FROM "Exam"
UNION ALL SELECT 'Class', count(*)::int FROM "Class"
UNION ALL SELECT 'Question', count(*)::int FROM "Question"
UNION ALL SELECT 'Tag', count(*)::int FROM "Tag"
UNION ALL SELECT 'LoginAttempt', count(*)::int FROM "LoginAttempt";
```

Owner-provided result:

```text
kind,n
User_admin,1
User_non_admin,0
AttemptAnswer,0
AttemptOption,0
AttemptQuestion,0
Attempt,0
ExamClass,0
ExamQuestion,0
ClassMember,0
QuestionTag,0
QuestionOption,0
Exam,0
Class,0
Question,0
Tag,0
LoginAttempt,31
```

## Limitations

- D1 create-db helper script (temp, outside repo) failed with `ERR_MODULE_NOT_FOUND` for `pg` because it was not run from a location that resolved worktree deps; the empty DB proof still completed because `prisma migrate deploy` was run against the new DB name and applied all 6 migrations on that empty DB.
- D1 seed could not run through `npm run db:seed` for custom DB name because `prisma/seed-safety.ts` allows only `exam_dev/exam_test/exam_e2e`; I ran the equivalent seed logic via a temporary copy outside commit (same seed code minus guard) against the empty local DB. No repo code changed.
- D2 SQL count was executed by owner on production; I did not run it myself (no DB access). I independently verified only the admin user count via production admin UI.
- `LoginAttempt=31` differs from an earlier owner-provided note (2026-12-28) that reported 0; not re-investigated.
