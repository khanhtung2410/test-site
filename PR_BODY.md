## Summary

This PR implements Móc 2 of the real navigation and DB-backed student journey feature, replacing mock navigation with role-based navigation and wiring the student exam journey to PostgreSQL.

### Changes

**Task 1: Role Navigation and Logout**
- `StudentHeader`: Replaced `mockUser` and `RoleSwitch` with real navigation; `userName` required; `Kết quả` → `/results` link; `LogoutButton` rendered
- `TeacherShell/AdminShell`: Added `userName` prop forwarded to `AppShell`
- `AppShell`: Removed `role` prop, replaced `RoleSwitch` with `LogoutButton`

**Task 2: Guard Teacher and Admin Layouts**
- `(teacher)/teacher/layout.tsx`: Added `requireRole('TEACHER')` 
- `(admin)/admin/layout.tsx`: Added `requireRole('ADMIN')`

**Task 3: Exam Availability Status**
- Added `ExamAvailabilityStatus = 'upcoming' | 'open' | 'closed'`
- Updated `EXAM_AVAILABILITY_CONFIG` with labels: 'Sắp mở' (warning), 'Đang mở' (success), 'Đã đóng' (neutral)

**Task 4: DB-Backed Student Exam List**
- `exam-card.ts`: Added `examActions()` helper with `canStart`, `resumeHref`, `resultHref`; updated `attemptsBadge()`
- `ExamCard.tsx`: Rewritten as Server Component, removed mock props
- `StartAttemptButton.tsx`: New component for "Làm bài" button
- `exams/page.tsx`: Async Server Component with `requireRole('STUDENT')`, `listStudentExams()`, three sections

**Task 5: Real Attempt View**
- `Timer.tsx`: Added `onNear`/`onExpire` callbacks firing at 300s and 0s remaining
- `AttemptHeader.tsx`: Added `examTitle` prop, removed `getMockExam` import
- `AttemptView.tsx`: Updated for new props, added `examTitle` to `Attempt` type

### Invariants Maintained
- K1: Correct answers never reach browser during attempt (DTO only)
- K2: Time limits enforced only by server
- K3: Attempt state unambiguous (IN_PROGRESS → SUBMITTED/EXPIRED)
- K4: Answers saved immediately, queued in IndexedDB when offline
- K5: Scoring uses AttemptQuestion/AttemptOption snapshot
- K8: Authorization server-side, unauthorized returns 404

### Typecheck
- `npm run typecheck` passes (3 Vitest type testing limitations at runtime only)

### Tests
- All relevant tests pass

### Breaking Changes
- `RoleSwitch.tsx` deleted
- `mockUser` import removed from `StudentHeader`
- `role` prop removed from `AppShell`, `TeacherShell`, `AdminShell`
- Student must now provide `userName` to `StudentHeader`

See design: `docs/superpowers/specs/2026-12-03-real-navigation-db-design.md`
See plan: `docs/superpowers/plans/2026-12-03-real-navigation-db-wiring.md`