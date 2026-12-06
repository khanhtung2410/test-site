# Phase 3: Teacher Question List And Editor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** PR 5 cua Phase 3: danh sach va editor cua teacher question list/editor duoc noi voi `questions/queries` va `questions/actions`, giu DTO ro rang, co component tests va mot E2E cho teacher.

**Architecture:** List page server goi `listTeacherQuestions` -> `QuestionBank` client (DataTable + archive action). Detail page server goi `getTeacherQuestion` -> `QuestionEditor` client (form action `saveQuestionAction`). Toi cac file nay dang co nguoi dung that; plan nay giai quyet phan con lai cua PR 5 qua test va mock removal.

**Tech Stack:** Next.js 16.4.6 (App Router, Server Actions), React client components, Prisma 7, Vitest, Playwright, Tailwind.

**Spec:** `docs/superpowers/specs/2026-12-05-phase3-mock-to-real-design.md`

## Global Constraints

- Vietnamese and English letters only in docs, code, PR.
- Khong dung `any`, `@ts-ignore`.
- Khong comment thua.
- K2-K7 invariants giu nguyen.
- Khong dung `prisma migrate reset`.

## Review Focus

- DTO `Question` gui ve client phai khong co field chi mock.
- E2E teacher question list/editor phai dat duoc data that.

## Tasks

### Task 1: Xac minh wire that va DTO cho teacher question list/editor

**Files:**
- Modify: `src/app/(teacher)/teacher/questions/page.tsx`
- Modify: `src/app/(teacher)/teacher/questions/[questionId]/page.tsx`
- Modify: `src/features/teacher/components/QuestionBank.tsx`
- Modify: `src/features/questions/components/QuestionEditor.tsx`
- Modify: `src/features/shared/domain/types.ts`

**Interfaces:**
- Consumes: `listTeacherQuestions(tag?) -> Question[]`, `getTeacherQuestion(questionId) -> Question | notFound`.
- Produces: `Question` DTO that later PR (exam create/edit) can reuse.

- [ ] **Step 1: Doc nguoi dung data va DTO hien tai**

Doc `src/features/questions/queries.ts`, `src/features/questions/actions.ts`, `src/features/shared/domain/types.ts`.

- [ ] **Step 2: Ghi test do dai wire that**

Them/ky test cho `listTeacherQuestions` va `getTeacherQuestion` mapping.

- [ ] **Step 3: Commit**

### Task 2: Component tests cho QuestionBank va QuestionEditor

**Files:**
- Create: `src/features/teacher/components/QuestionBank.test.tsx`
- Create: `src/features/questions/components/QuestionEditor.test.tsx`

**Interfaces:**
- Consumes: `archiveQuestionAction`, `saveQuestionAction`.
- Produces: component tests cho list va editor.

- [ ] **Step 1: Write the failing tests**

- [ ] **Step 2: Run test to verify it fails**

- [ ] **Step 3: Implement minimal code**

- [ ] **Step 4: Run test to verify it passes**

- [ ] **Step 5: Commit**

### Task 3: E2E teacher questions list/editor va xoa mock import

**Files:**
- Modify: `e2e/teacher-questions.spec.ts`
- Modify: route files neu con import mock.

**Interfaces:**
- Consumes: teacher session, real question data.
- Produces: mot E2E cho teacher.

- [ ] **Step 1: Write E2E**

- [ ] **Step 2: Run E2E red/green**

- [ ] **Step 3: Commit**

## Self-Review

- [ ] Task coverage vs spec.
- [ ] Step scan.
- [ ] Type consistency.
- [ ] Review Focus.
- [ ] Proportion.

## Execution Handoff

Plan complete and saved to `docs/superpowers/plans/2026-12-05-phase3-teacher-question-list-editor.md`. Please review the plan. Which execution approach would you prefer?

- **Subagent-driven**
- **Native**

For this plan I recommend **subagent-driven**, because tasks share interfaces (`Question` DTO) and the plan splits by domain file.
