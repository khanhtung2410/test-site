# FR-25 production verification (2026-12-30)

- **Date:** 2026-12-30
- **Scope:** D3 - verify FR-25 question stats on production after fix A1-A3 was merged to `main`.
- **Production URL:** https://test-site-kappa-dusky.vercel.app (from `docs/DEPLOY.md`)
- **Main commit deployed context:** `origin/main` at `ed6ffa6` (PR #144) at verification time. FR-25 results page on `main` already calls `getTeacherExamQuestionStats` and renders `QuestionStatsSection`.
- **Method:** Playwright (headless) against production UI. Logged in as admin to create temporary teacher/student accounts, created temporary question + exam, student took one attempt and submitted, teacher opened `/teacher/exams/:id/results`, compared stats with the submitted attempt, captured screenshot, then cleaned up test data.

## Test data (successful run)

- Tag: `d3-20261230-072947`
- Temporary users (created by admin, then locked after run): `d3_teacher_d3-20261230-072947` (TEACHER), `d3_student_d3-20261230-072947` (STUDENT)
- Question: `[D3][d3-20261230-072947] Thủ đô của Việt Nam là gì?` with options `Ha Noi` (correct) and `Da Nang` (wrong)
- Exam: `[D3][d3-20261230-072947] FR-25 verify` (examId `cmy9tf504000b08jpj5lq5gxc`)
- Attempt: `cmy9tfmbf000n08l8phbl02vn` (student selected `Ha Noi`, submitted)

## Observed result (production)

Stats section on `/teacher/exams/cmy9tf504000b08jpj5lq5gxc/results` showed:

- `Tổng quan: 1 lượt đã kết thúc (1 đã nộp, 0 quá hạn) · 1 học viên.`
- Question text matched the created question.
- `Đúng 1/1`, `Sai 0`, `Bỏ trống 0`, `Tỉ lệ đúng 100%`
- `Ha Noi (Đáp án đúng) 1 lượt chọn (100%)`
- `Da Nang 0 lượt chọn (0%)`
- `Phương án sai nổi bật: Không có`

Automated assertion in the temporary Playwright script: `ASSERTION=PASS (real stats match submitted attempt)`.
No old hardcoded markers (`Câu hỏi E2E 1/2`) were found.

Screenshot (data was deleted after verification, user approved attaching screenshot): `docs/screenshots/fr25-prod-d3-2026-12-30.png` (62972 bytes).

## Cleanup

- UI cleanup: temporary users from successful run were locked (admin UI has no delete user button). Exam/question could not be deleted via UI (no delete button found).
- DB cleanup (run by owner with SQL scoped to `username LIKE 'd3_%'`): post-check queries returned headers only (no rows):
  - `SELECT id, username, role FROM "User" WHERE username LIKE 'd3_%';` -> `id,username,role` (empty)
  - `SELECT id, title FROM "Exam" WHERE title LIKE '[D3]%';` -> `id,title` (empty)
  - `SELECT id, "text" FROM "Question" WHERE "text" LIKE '[D3]%';` -> `id,text` (empty)

Leftover temporary users from failed runs were also locked during the session and then removed by the same DB cleanup:
- `d3_teacher_d3-20261230-072001`, `d3_student_d3-20261230-072001`
- `d3_teacher_d3-20261230-072240`, `d3_student_d3-20261230-072240`
- `d3_teacher_d3-20261230-072505`, `d3_student_d3-20261230-072505`

## Limitations / not verified

- Did not verify with a pre-existing real teacher/student account; used temporary accounts created by admin.
- Did not run production DB cleanup myself (no DB access). Owner ran the SQL and provided post-check output.
- The first temporary Playwright script attempts failed due to selector/wait bugs; those runs created/left temporary data until locked and later cleaned by SQL.
- Did not attach the temporary Playwright script to this PR (it was outside repo and was iterated during debugging).
- Did not modify `docs/HANDOVER.md` production-count claims because those numbers were not independently verified in this session.
