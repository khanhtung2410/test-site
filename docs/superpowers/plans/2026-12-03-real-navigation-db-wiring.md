# Real Navigation and DB-Backed Student Journey Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the mock navigation with role-based navigation and wire the student exam journey plus the teacher/admin read pages to PostgreSQL.

**Architecture:** Server Components call the existing `src/features/*/queries.ts` and pass explicit DTOs to small client islands; mutations go through the existing Server Actions. Authorization stays in `requireRole` at the layout and query layer, so correct answers never reach the browser during an attempt (K1) and every unauthorized record returns the same 404 (K8).

**Tech Stack:** Next.js 16.4.6 (App Router, Server Actions), React 19, Prisma 7 + PostgreSQL, Tailwind 4, Vitest + Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-03-real-navigation-db-design.md`

## Global Constraints

- Letters in every file must be Vietnamese or English only; verify with `npm run check:language`.
- Never import `src/features/**/mocks/**` from a page or component that this plan wires to the DB.
- `isCorrect` / `awardedPoints` / `correctAnswers` must never appear in props or HTML while an attempt is `IN_PROGRESS` (K1).
- Time limits are decided only by the server; the client never writes an attempt as finished (K2).
- Every attempt write stays inside the existing Serializable transactions; do not add a new write path (K3).
- Each answer selection is saved immediately and queued in IndexedDB when the network fails; the queue is cleared on submit, expiry and logout (K4).
- Scoring keeps reading the `AttemptQuestion`/`AttemptOption` snapshot (K5).
- Unauthorized, unknown and wrong-role record access all return the same 404 (K8).
- Interactive targets stay at least 44 px; keep the existing Tailwind token classes.
- No new REST/route-handler API. No `prisma migrate reset` or `--force-reset`.
- Files stay focused; split a component before it passes ~200 lines.
- `?state=near|offline|expired|empty|error` are inert previews: no save, no submit, no queue clearing.

## Review Focus

- Two tabs on one attempt: tab A submits, tab B saves afterwards. Tab B must see `terminal`, clear its queue and move to the result page instead of showing "Đã lưu".
- The network dies between the click and the Server Action. The answer must be in IndexedDB and flush on the `online` event, not disappear.
- The server clock says the attempt already expired on page load. The page must redirect to the result, never render a working form.
- The student is `IN_PROGRESS` on their last allowed attempt. The card must offer "Làm tiếp", not a dead "Xem kết quả" link that 404s.
- A student opens another student's attempt id. It must be the generic 404, indistinguishable from an unknown id.

---

### Task 1: Role navigation and logout

**Files:**
- Modify: `src/features/shared/components/AppShell.tsx`
- Modify: `src/features/shared/components/StudentHeader.tsx`
- Modify: `src/features/teacher/components/TeacherShell.tsx`
- Modify: `src/features/admin/components/AdminShell.tsx`
- Delete: `src/features/shared/components/RoleSwitch.tsx`
- Test: `src/features/shared/components/StudentHeader.test.tsx`

**Interfaces:**
- Consumes: `LogoutButton` from `src/features/auth/components/LogoutButton.tsx` (no props).
- Produces: `AppShell({ title, userName, navItems, navLabel, children })`; `StudentHeader({ title, userName, showBack? })`; `TeacherShell({ title, userName, children })`; `AdminShell({ title, userName, children })`.

- [ ] **Step 1: Rewrite the StudentHeader test**

```tsx
// @vitest-environment jsdom
import type { ComponentProps } from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { StudentHeader } from './StudentHeader';

vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: ComponentProps<'a'> & { href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('@/features/auth/components/LogoutButton', () => ({
  LogoutButton: () => <button type="button">Đăng xuất</button>,
}));

describe('StudentHeader', () => {
  it('shows the signed-in name, a real results link and logout', () => {
    render(<StudentHeader title="Kết quả của tôi" userName="Mai Nguyen" />);

    expect(screen.getByText('Mai Nguyen')).toBeInTheDocument();
    expect(screen.getByText('M')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Kết quả' })).toHaveAttribute('href', '/results');
    expect(screen.getByRole('button', { name: 'Đăng xuất' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Chuyển đổi vai trò' })).toBeNull();
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run src/features/shared/components/StudentHeader.test.tsx`
Expected: FAIL — the "Kết quả" control is a disabled button and no logout is rendered.

- [ ] **Step 3: Implement the navigation**

`StudentHeader`: make `userName: string` required, remove `mockUser` and `RoleSwitch`, replace the disabled "Kết quả" button with `<Link href="/results" className={linkClass}>Kết quả</Link>`, and render `<LogoutButton />` after the name block. Delete the bottom `<RoleSwitch current="student" />` block.

`AppShell`: replace the `role` prop with `userName: string`, delete the `RoleSwitch` import, and render `<LogoutButton />` in the header's `ml-auto` slot.

`TeacherShell` and `AdminShell`: add `userName: string` to props and forward it to `AppShell`. Teacher `navItems` become exactly:
```ts
[
  { href: '/teacher/questions', label: 'Ngân hàng câu hỏi' },
  { href: '/teacher/exams', label: 'Danh sách đề thi' },
]
```
Admin `navItems` become exactly `[{ href: '/admin/users', label: 'Người dùng' }]`.

Delete `src/features/shared/components/RoleSwitch.tsx` and every import of it.

- [ ] **Step 4: Run the test and the typecheck**

Run: `npx vitest run src/features/shared/components/StudentHeader.test.tsx`
Expected: PASS. Then run `npm run typecheck`; it is expected to fail until the callers are updated (`(teacher)/teacher/layout.tsx`, `(admin)/admin/layout.tsx`, `exams/page.tsx`, `attempts/[attemptId]/result/page.tsx`). Note the exact files and continue; do not fix them here.

- [ ] **Step 5: Commit**

```bash
git add src/features/shared/components src/features/teacher/components/TeacherShell.tsx src/features/admin/components/AdminShell.tsx
git commit -m "feat(nav): use real role navigation and logout"
```

---

### Task 2: Guard the teacher and admin layouts

**Files:**
- Modify: `src/app/(teacher)/teacher/layout.tsx`
- Modify: `src/app/(admin)/admin/layout.tsx`

**Interfaces:**
- Consumes: `requireRole(...roles)` from `src/features/auth/session.ts`, returning `Session { id, name, username, role }`.
- Produces: every `/teacher/*` route requires `TEACHER`; every `/admin/*` route requires `ADMIN`.

- [ ] **Step 1: Make the layouts async and guarded**

```tsx
// src/app/(teacher)/teacher/layout.tsx
import type { ReactNode } from 'react';
import { requireRole } from '@/features/auth/session';
import { TeacherShell } from '@/features/teacher/components/TeacherShell';

export const instant = false;

export default async function TeacherLayout({ children }: { children: ReactNode }) {
  const session = await requireRole('TEACHER');
  return (
    <TeacherShell title="Giáo viên" userName={session.name}>
      {children}
    </TeacherShell>
  );
}
```

`src/app/(admin)/admin/layout.tsx` mirrors it with `requireRole('ADMIN')`, `AdminShell`, `title="Admin"`.

- [ ] **Step 2: Verify the guards**

Run: `npm run typecheck`
Expected: PASS with no `userName`/`role` errors left.

- [ ] **Step 3: Commit**

```bash
git add "src/app/(teacher)/teacher/layout.tsx" "src/app/(admin)/admin/layout.tsx"
git commit -m "feat(auth): guard teacher and admin layouts"
```

---

### Task 3: Exam availability status, including upcoming

**Files:**
- Modify: `src/constants/statuses.ts`
- Modify: `src/constants/statuses.test.ts`
- Modify: `src/features/exams/lib/exam-status.ts`
- Modify: `src/features/shared/domain/types.ts`
- Modify: `src/features/shared/domain/types.test.ts`
- Modify: `src/features/exams/mocks/exams.ts`
- Modify: `src/features/teacher/components/ExamTable.tsx`
- Modify: `src/app/(teacher)/teacher/exams/[examId]/page.tsx`

**Interfaces:**
- Produces: `type ExamAvailabilityStatus = 'upcoming' | 'open' | 'closed'` in `src/constants/statuses.ts`, re-exported by `src/features/exams/lib/exam-status.ts`; `getExamStatusConfig(status: ExamAvailabilityStatus): StatusConfig`.
- `Exam` gains `activeAttemptId: string | null`, `latestAttemptId: string | null`, `latestAttemptStatus: AttemptStatus | null`; `Exam.status` and `ExamDetail.status` become the three-value union.

- [ ] **Step 1: Extend the failing tests**

In `src/features/shared/domain/types.test.ts`, change the `Exam` expectation to:
```ts
expectTypeOf<Exam>().toEqualTypeOf<{
  id: string;
  title: string;
  durationMinutes: number;
  questionCount: number;
  maxScore: number;
  maxAttempts: number;
  attemptsUsed: number;
  openAt: string;
  closeAt: string;
  status: 'upcoming' | 'open' | 'closed';
  activeAttemptId: string | null;
  latestAttemptId: string | null;
  latestAttemptStatus: 'IN_PROGRESS' | 'SUBMITTED' | 'EXPIRED' | null;
}>();
```
In `src/constants/statuses.test.ts`, change the exam assertions to:
```ts
expect(Object.values(examStatus)).toEqual(['UPCOMING', 'OPEN', 'CLOSED']);
expect(isExamStatus('OPEN')).toBe(true);
expect(isExamStatus('open')).toBe(false);
expect(getExamStatusConfig('upcoming')).toEqual({ label: 'Sắp mở', tone: 'warning' });
expect(getExamStatusConfig('open')).toEqual({ label: 'Đang mở', tone: 'success' });
expect(getExamStatusConfig('closed')).toEqual({ label: 'Đã đóng', tone: 'neutral' });
expect(Object.keys(EXAM_STATUS_CONFIG)).toEqual(['UPCOMING', 'OPEN', 'CLOSED']);
```

- [ ] **Step 2: Run to verify failure**

Run: `npx vitest run src/features/shared/domain/types.test.ts src/constants/statuses.test.ts`
Expected: FAIL — the type has no new fields and `getExamStatusConfig` takes a boolean.

- [ ] **Step 3: Implement**

In `src/constants/statuses.ts`:
```ts
export type ExamAvailabilityStatus = 'upcoming' | 'open' | 'closed';
export const examStatus = { UPCOMING: 'UPCOMING', OPEN: 'OPEN', CLOSED: 'CLOSED' } as const;
export const EXAM_STATUS_CONFIG: Record<ExamStatus, StatusConfig> = {
  UPCOMING: { label: 'Sắp mở', tone: 'warning' },
  OPEN: { label: 'Đang mở', tone: 'success' },
  CLOSED: { label: 'Đã đóng', tone: 'neutral' },
};
const availabilityToStatus: Record<ExamAvailabilityStatus, ExamStatus> = {
  upcoming: 'UPCOMING',
  open: 'OPEN',
  closed: 'CLOSED',
};
export function getExamStatusConfig(status: ExamAvailabilityStatus): StatusConfig {
  return EXAM_STATUS_CONFIG[availabilityToStatus[status]];
}
```
In `src/features/exams/lib/exam-status.ts`, import the type from `@/constants/statuses`, keep `getExamAvailabilityStatus`, and re-export the type: `export type { ExamAvailabilityStatus };`.

In `src/features/shared/domain/types.ts`, import `ExamAvailabilityStatus` and extend `Exam` and `ExamDetail` exactly as the test expects. `listStudentExams()` already returns all new fields.

Update each object in `src/features/exams/mocks/exams.ts` so it still satisfies `Exam`: add `activeAttemptId: null`, `latestAttemptId` (`'a-1'`/`null`) and `latestAttemptStatus` (`'IN_PROGRESS'`/`'SUBMITTED'`/`null`) consistent with `attemptsUsed`. These mocks stay until Tasks 4-6 remove their last imports.

Replace the two call sites with `getExamStatusConfig(exam.status)`:
- `src/features/teacher/components/ExamTable.tsx` line ~44.
- `src/app/(teacher)/teacher/exams/[examId]/page.tsx` line ~22.

- [ ] **Step 4: Run tests and typecheck**

Run: `npx vitest run src/features/shared/domain/types.test.ts src/constants/statuses.test.ts && npm run typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/constants/statuses.ts src/constants/statuses.test.ts src/features/exams/lib/exam-status.ts src/features/exams/mocks/exams.ts src/features/shared/domain src/features/teacher/components/ExamTable.tsx "src/app/(teacher)/teacher/exams/[examId]/page.tsx"
git commit -m "feat(exams): model upcoming exams and attempt state"
```

---

### Task 4: DB-backed student exam list

**Files:**
- Modify: `src/features/shared/lib/exam-card.ts`
- Modify: `src/features/shared/lib/exam-card.test.ts`
- Modify: `src/features/shared/components/ExamCard.tsx`
- Create: `src/features/attempts/components/StartAttemptButton.tsx`
- Modify: `src/app/(student)/exams/page.tsx`

**Interfaces:**
- Consumes: `listStudentExams()` returning `Exam[]`; `startAttemptAction(formData: FormData)`.
- Produces: `examActions(exam): { canStart: boolean; resumeHref: string | null; resultHref: string | null }` in `exam-card.ts`.

- [ ] **Step 1: Write the failing helper tests**

```ts
// add to src/features/shared/lib/exam-card.test.ts (inside a new describe block; the existing
// top-level `base` only carries the three fields used by canStartExam)
// and extend the import to: import { attemptsBadge, canStartExam, examActions } from './exam-card';
describe('examActions', () => {
  const cardBase = {
    status: 'open' as const,
    attemptsUsed: 0,
    maxAttempts: 2,
    activeAttemptId: null,
    latestAttemptId: null,
    latestAttemptStatus: null,
  };

  it('offers a start when a fresh open exam has attempts left', () => {
    expect(examActions(cardBase)).toEqual({ canStart: true, resumeHref: null, resultHref: null });
  });

  it('offers resume instead of start while an attempt is in progress', () => {
    expect(examActions({ ...cardBase, attemptsUsed: 1, activeAttemptId: 'a-1' })).toEqual({
      canStart: false,
      resumeHref: '/attempts/a-1',
      resultHref: null,
    });
  });

  it('offers start and the latest result after a submitted attempt', () => {
    expect(
      examActions({
        ...cardBase,
        attemptsUsed: 1,
        latestAttemptId: 'a-1',
        latestAttemptStatus: 'SUBMITTED',
      }),
    ).toEqual({ canStart: true, resumeHref: null, resultHref: '/attempts/a-1/result' });
  });

  it('offers only the latest result once every attempt is used', () => {
    expect(
      examActions({
        ...cardBase,
        attemptsUsed: 2,
        latestAttemptId: 'a-2',
        latestAttemptStatus: 'SUBMITTED',
      }),
    ).toEqual({ canStart: false, resumeHref: null, resultHref: '/attempts/a-2/result' });
  });

  it('does not offer a result for an in-progress latest attempt', () => {
    expect(
      examActions({
        ...cardBase,
        attemptsUsed: 1,
        activeAttemptId: 'a-1',
        latestAttemptId: 'a-1',
        latestAttemptStatus: 'IN_PROGRESS',
      }),
    ).toEqual({ canStart: false, resumeHref: '/attempts/a-1', resultHref: null });
  });

  it('never starts an upcoming or closed exam', () => {
    expect(examActions({ ...cardBase, status: 'upcoming' }).canStart).toBe(false);
    expect(examActions({ ...cardBase, status: 'closed' }).canStart).toBe(false);
  });
});

it('labels an upcoming exam', () => {
  expect(attemptsBadge({ ...base, status: 'upcoming' })).toBe('Sắp mở');
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npx vitest run src/features/shared/lib/exam-card.test.ts`
Expected: FAIL — `examActions` is not exported and the upcoming badge is wrong.

- [ ] **Step 3: Implement the helper and the card**

Add to `exam-card.ts`:
```ts
type ExamActionInput = Pick<
  Exam,
  | 'status'
  | 'attemptsUsed'
  | 'maxAttempts'
  | 'activeAttemptId'
  | 'latestAttemptId'
  | 'latestAttemptStatus'
>;

export function examActions(exam: ExamActionInput) {
  const resumeHref = exam.activeAttemptId ? `/attempts/${exam.activeAttemptId}` : null;
  const canStart = exam.status === 'open' && exam.attemptsUsed < exam.maxAttempts && !resumeHref;
  const resultHref =
    exam.latestAttemptId && exam.latestAttemptStatus && exam.latestAttemptStatus !== 'IN_PROGRESS'
      ? `/attempts/${exam.latestAttemptId}/result`
      : null;
  return { canStart, resumeHref, resultHref };
}
```
In `attemptsBadge`, add `if (exam.status === 'upcoming') return 'Sắp mở';` before the closed branch.

Rewrite `ExamCard` as a Server Component:
- Props `{ exam: Exam }` only; delete `'use client'`, `hasResult`, `onStart`, `onViewResult`.
- `const actions = examActions(exam);`
- Render `<StartAttemptButton examId={exam.id} />` when `actions.canStart`.
- Render `<Link href={actions.resumeHref}>Làm tiếp</Link>` when set, and `<Link href={actions.resultHref}>Xem kết quả</Link>` when set, both with the existing `resultButton` class.
- Keep the title, facts line, attempts badge and scoring rule.

```tsx
// src/features/attempts/components/StartAttemptButton.tsx
'use client';
import { startAttemptAction } from '@/features/attempts/actions';
import { primaryButton } from '@/features/shared/components/ui';

export function StartAttemptButton({ examId }: { examId: string }) {
  return (
    <form action={startAttemptAction}>
      <input type="hidden" name="examId" value={examId} />
      <button type="submit" className={primaryButton}>
        Làm bài
      </button>
    </form>
  );
}
```

Rewrite `src/app/(student)/exams/page.tsx` as an async Server Component:
- `const session = await requireRole('STUDENT')`, `const { state } = await searchParams`, `const exams = await listStudentExams()`.
- `?state=empty` and `?state=error` keep the existing text and replace the `router.refresh()` button with `<Link href="/exams" className={primaryButtonWide}>Tải lại</Link>` (or `Thử lại`); both branches use `<StudentHeader title={`Xin chào, ${session.name}`} userName={session.name} />`.
- Otherwise render three sections in this order: `Sắp mở` (`upcoming`), `Đề đang mở` (`open`), `Đã kết thúc` (`closed`), each with `<ExamCard key={exam.id} exam={exam} />`.
- `<StudentHeader title={`Xin chào, ${session.name}`} userName={session.name} />`.
- Keep `export const instant = false`.

- [ ] **Step 4: Run tests and typecheck**

Run: `npx vitest run src/features/shared/lib/exam-card.test.ts && npm run typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/shared/lib/exam-card.ts src/features/shared/lib/exam-card.test.ts src/features/shared/components/ExamCard.tsx src/features/attempts/components/StartAttemptButton.tsx "src/app/(student)/exams/page.tsx"
git commit -m "feat(exams): read the student exam list from the database"
```

---

### Task 5: Real attempt view with immediate saves and offline queue (K2, K4)

**Files:**
- Modify: `src/features/attempts/components/Timer.tsx`
- Modify: `src/features/attempts/components/Timer.test.tsx`
- Modify: `src/features/attempts/components/AttemptHeader.tsx`
- Modify: `src/features/attempts/components/AttemptView.tsx`
- Modify: `src/app/(student)/attempts/[attemptId]/page.tsx`
- Create: `src/features/attempts/components/AttemptView.test.tsx`

**Interfaces:**
- Consumes: `getStudentAttempt(attemptId)` returning `{ attempt, examTitle, questions }`; `saveAnswerAction(input): Promise<ActionState>`; `submitAttemptAction(attemptId): Promise<ActionState>`.
- Offline helpers (exact signatures):
  - `cacheAttempt(attempt: Attempt, examTitle: string, questions: AttemptQuestion[]): Promise<IDBValidKey>`
  - `savePendingAnswer(answer: PendingAnswer, currentQuestionIndex: number): Promise<void>`
  - `cacheAnswer(attemptId: string, questionId: string, optionIds: string[], currentQuestionIndex: number): Promise<void>`
  - `getQueuedAnswers(attemptId: string): Promise<PendingAnswer[]>`
  - `removeQueuedAnswer(attemptId: string, questionId: string): Promise<undefined>`
  - `getCurrentQuestionIndex(attemptId: string): Promise<number | null>`
  - `saveCurrentQuestionIndex(attemptId: string, currentQuestionIndex: number): Promise<IDBValidKey>`
  - `clearAttemptQueue(attemptId: string): Promise<void>`
- Produces: `AttemptView({ attempt, examTitle, questions, view })`; `AttemptHeader({ attempt, examTitle, label, saved, timerState, onToggleNav, onSubmit })`; `Timer({ expiresAt, serverNow, state?, onNear?, onExpire? })`.

- [ ] **Step 1: Write the failing Timer callback tests**

```tsx
// add to src/features/attempts/components/Timer.test.tsx
it('calls onNear once when the remaining time reaches 300 seconds', () => {
  const onNear = vi.fn();
  render(
    <Timer
      expiresAt="2026-11-27T08:05:01.000Z"
      serverNow="2026-11-27T08:00:00.000Z"
      onNear={onNear}
    />,
  );
  act(() => vi.advanceTimersByTime(2000));
  expect(onNear).toHaveBeenCalledTimes(1);
  act(() => vi.advanceTimersByTime(5000));
  expect(onNear).toHaveBeenCalledTimes(1);
});

it('calls onExpire once when the remaining time reaches zero', () => {
  const onExpire = vi.fn();
  render(
    <Timer
      expiresAt="2026-11-27T08:00:02.000Z"
      serverNow="2026-11-27T08:00:00.000Z"
      onExpire={onExpire}
    />,
  );
  act(() => vi.advanceTimersByTime(3000));
  expect(onExpire).toHaveBeenCalledTimes(1);
  act(() => vi.advanceTimersByTime(5000));
  expect(onExpire).toHaveBeenCalledTimes(1);
});
```

- [ ] **Step 2: Write the failing AttemptView tests**

```tsx
// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AttemptView } from './AttemptView';
import { saveAnswerAction } from '@/features/attempts/actions';
import { clearAttemptQueue, savePendingAnswer } from '@/features/attempts/lib/offline-answers';

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock('next/navigation', () => ({ useRouter: () => ({ replace, push: vi.fn() }) }));
vi.mock('@/features/attempts/actions', () => ({
  saveAnswerAction: vi.fn(),
  submitAttemptAction: vi.fn(),
}));
vi.mock('@/features/attempts/lib/offline-answers', () => ({
  cacheAttempt: vi.fn().mockResolvedValue(undefined),
  cacheAnswer: vi.fn().mockResolvedValue(undefined),
  getCurrentQuestionIndex: vi.fn().mockResolvedValue(null),
  getQueuedAnswers: vi.fn().mockResolvedValue([]),
  removeQueuedAnswer: vi.fn().mockResolvedValue(undefined),
  savePendingAnswer: vi.fn().mockResolvedValue(undefined),
  saveCurrentQuestionIndex: vi.fn().mockResolvedValue(undefined),
  clearAttemptQueue: vi.fn().mockResolvedValue(undefined),
}));

const attempt = {
  id: 'a-1',
  examId: 'e-1',
  status: 'IN_PROGRESS' as const,
  expiresAt: '2030-01-01T00:00:00.000Z',
  serverNow: '2029-12-31T23:00:00.000Z',
  currentQuestionIndex: 0,
  answers: {},
  savedAt: {},
};
const questions = [
  {
    id: 'aq-1',
    index: 1,
    type: 'single' as const,
    prompt: 'Câu 1',
    points: 1,
    options: [
      { id: 'o-1', label: 'A' },
      { id: 'o-2', label: 'B' },
    ],
  },
];

beforeEach(() => vi.clearAllMocks());

describe('AttemptView', () => {
  it('saves each selection immediately', async () => {
    vi.mocked(saveAnswerAction).mockResolvedValue({ ok: true, message: 'Đã lưu.', fieldErrors: {} });
    render(<AttemptView attempt={attempt} examTitle="Đề 1" questions={questions} view="default" />);

    await userEvent.click(screen.getByLabelText('A'));

    expect(saveAnswerAction).toHaveBeenCalledWith({
      attemptId: 'a-1',
      questionId: 'aq-1',
      optionIds: ['o-1'],
    });
    expect(await screen.findByText('Đã lưu')).toBeInTheDocument();
  });

  it('clears the queue and leaves when the server reports terminal', async () => {
    vi.mocked(saveAnswerAction).mockResolvedValue({
      ok: false,
      terminal: true,
      message: 'Bài làm đã kết thúc.',
      fieldErrors: {},
    });
    render(<AttemptView attempt={attempt} examTitle="Đề 1" questions={questions} view="default" />);

    await userEvent.click(screen.getByLabelText('A'));

    await waitFor(() => expect(clearAttemptQueue).toHaveBeenCalledWith('a-1'));
    expect(replace).toHaveBeenCalledWith('/attempts/a-1/result');
  });

  it('queues the answer in IndexedDB when offline', async () => {
    Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: false });
    render(<AttemptView attempt={attempt} examTitle="Đề 1" questions={questions} view="default" />);

    await userEvent.click(screen.getByLabelText('A'));

    await waitFor(() => expect(savePendingAnswer).toHaveBeenCalled());
    expect(saveAnswerAction).not.toHaveBeenCalled();
    expect(await screen.findByText('Chưa lưu')).toBeInTheDocument();
    Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: true });
  });
});
```

- [ ] **Step 3: Run to verify failure**

Run: `npx vitest run src/features/attempts/components/Timer.test.tsx src/features/attempts/components/AttemptView.test.tsx`
Expected: FAIL — `onNear`/`onExpire` are ignored and `AttemptView` takes `attemptId` and reads mocks.

- [ ] **Step 4: Commit the red tests**

```bash
git add src/features/attempts/components/Timer.test.tsx src/features/attempts/components/AttemptView.test.tsx
git commit -m "test(attempts): pin immediate save, terminal handling and offline queue"
```

- [ ] **Step 5: Implement the Timer callbacks**

Keep the countdown state. Add two `useRef(false)` latches. Fire the callbacks from a `useEffect` keyed on `remaining`:
```ts
useEffect(() => {
  if (remaining <= 300 && remaining > 0 && !nearFired.current && onNear) {
    nearFired.current = true;
    onNear();
  }
  if (remaining === 0 && !expireFired.current && onExpire) {
    expireFired.current = true;
    onExpire();
  }
}, [remaining, onNear, onExpire]);
```
Do not call either callback when the prop is undefined (preview states rely on this).

- [ ] **Step 6: Implement AttemptHeader and AttemptView**

`AttemptHeader`: add `examTitle: string`, use it instead of `getMockExam`; delete the mock import.

`AttemptView`:
- Props `{ attempt, examTitle, questions, view }`; delete both mock imports, the `notFound()` guard and the mock `flagged` seed. `flagged` starts as `[]`.
- State: `index` from `attempt.currentQuestionIndex`, `answers` from `attempt.answers`, `saved = true`, `navOpen`, `submitOpen`, `submitError`.
- `const cacheReady = useRef<Promise<unknown> | null>(null)` so a fast click can wait for the first cache write.
- `result = '/attempts/' + attempt.id + '/result'`.
- `toggleOption(optionId)`: compute `next = toggleSelection(...)`; `setAnswers`; when `view !== 'default'` stop. Otherwise `await cacheReady.current?.catch(() => undefined)` first (an IndexedDB failure must never block the network save), then:
  - if `!navigator.onLine` → `await savePendingAnswer({ attemptId: attempt.id, questionId: question.id, optionIds: next, savedAt: new Date().toISOString() }, index)`, `setSaved(false)`.
  - else `try { const state = await saveAnswerAction({ attemptId: attempt.id, questionId: question.id, optionIds: next }); ... }`. On `state.terminal` → `await clearAttemptQueue(attempt.id)` then `router.replace(result)`. On `!state.ok` → `setSaved(false)`. On success → `await cacheAnswer(attempt.id, question.id, next, index)`, `await removeQueuedAnswer(attempt.id, question.id)`, `setSaved(true)`. On a thrown error → `savePendingAnswer(...)`, `setSaved(false)`.
- `goTo(nextIndex)`: `setIndex(nextIndex)`, `setNavOpen(false)`, and when `view === 'default'` call `void saveCurrentQuestionIndex(attempt.id, nextIndex)`.
- Mount effect, in this order, and assign it to `cacheReady.current`:
  1. `const queued = await getQueuedAnswers(attempt.id)`.
  2. Merge queued answers over the server snapshot (`const merged = { ...attempt.answers }`, then `queued.forEach((q) => { merged[q.questionId] = q.optionIds; })`) and `setAnswers(merged)`; a reload while offline must still show the unsent selection (K4).
  3. `cacheAttempt({ ...attempt, answers: merged }, examTitle, questions)` — never overwrite the cache with the server snapshot alone.
  4. `getCurrentQuestionIndex(attempt.id)` → `setIndex` when it is within `questions.length`.
  5. `await flushQueue(merged)`.
  Add `online`/`offline` listeners that call `flushQueue` on `online`; clean both up on unmount.
- `flushQueue(currentAnswers)`: read `getQueuedAnswers(attempt.id)`; for each, `saveAnswerAction`; on `terminal` clear and redirect; on `!ok` stop with `setSaved(false)`; on success `removeQueuedAnswer` and `cacheAnswer` with the merged answers; finally `setSaved(true)`.
- `submit()`: when `view !== 'default'` return. `const state = await submitAttemptAction(attempt.id)`; on `ok` or `terminal` → `await clearAttemptQueue(attempt.id)`, `router.replace(result)`; otherwise `setSubmitError(state.message)`. Catch a thrown error into `setSubmitError`.
- Render a `<p role="alert">` with `submitError` when set.
- Keep the existing layout and expired dialog (only `view === 'expired'`). Render the offline banner when `view === 'offline' || !saved`; its retry button calls `flushQueue(answers)` only when `view === 'default'`, otherwise it stays inert (preview states never write).
- Pass `onExpire={view === 'default' ? () => void submit() : undefined}` to the **sidebar** `Timer` only; the header `Timer` stays display-only to avoid a double submit.

`src/app/(student)/attempts/[attemptId]/page.tsx`:
```tsx
const data = await getStudentAttempt(attemptId);
return <AttemptView {...data} view={view} />;
```

- [ ] **Step 7: Run tests and typecheck**

Run: `npx vitest run src/features/attempts/components && npm run typecheck`
Expected: PASS.

- [ ] **Step 8: Commit the implementation**

```bash
git add src/features/attempts "src/app/(student)/attempts/[attemptId]/page.tsx"
git commit -m "feat(attempts): save answers immediately from the real attempt"
```

---

### Task 6: DB-backed result page (K1, K4)

**Files:**
- Modify: `src/features/attempts/queries.ts`
- Modify: `src/features/shared/domain/types.ts`
- Modify: `src/features/shared/domain/types.test.ts`
- Modify: `src/features/attempts/mocks/results.ts`
- Modify: `src/features/attempts/components/ResultSummary.tsx`
- Modify: `src/features/attempts/components/ResultTable.tsx`
- Create: `src/features/attempts/components/AttemptQueueCleanup.tsx`
- Modify: `src/app/(student)/attempts/[attemptId]/result/page.tsx`
- Create: `src/features/attempts/components/ResultTable.test.tsx`

**Interfaces:**
- Produces: `Result.breakdown` rows gain `questionText: string`; `ResultSummary({ result, examTitle, stats })` with `stats: { correct: number; wrong: number; duration: string }`; `AttemptQueueCleanup({ attemptId })`.

- [ ] **Step 1: Write the failing tests**

In `types.test.ts`, add `questionText: string;` to the breakdown expectation.

Create `ResultTable.test.tsx`:
```tsx
// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { ResultTable } from './ResultTable';

it('shows the question text, not the internal id', () => {
  render(
    <ResultTable
      result={{
        attemptId: 'a-1',
        score: 1,
        maxScore: 1,
        submittedAt: '2026-01-01T00:00:00.000Z',
        canReviewAnswers: true,
        breakdown: [
          {
            questionId: 'aq-1',
            questionText: 'Thủ đô Việt Nam?',
            chosen: ['Hà Nội'],
            correct: true,
            awarded: 1,
          },
        ],
      }}
    />,
  );
  expect(screen.getByText('Thủ đô Việt Nam?')).toBeInTheDocument();
  expect(screen.queryByText('aq-1')).toBeNull();
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npx vitest run src/features/attempts/components/ResultTable.test.tsx src/features/shared/domain/types.test.ts`
Expected: FAIL — `questionText` does not exist and the table renders `questionId`.

- [ ] **Step 3: Commit the red tests**

```bash
git add src/features/attempts/components/ResultTable.test.tsx src/features/shared/domain/types.test.ts
git commit -m "test(attempts): pin the result question text"
```

- [ ] **Step 4: Implement**

- `getStudentResult`: replace `questionId: question.text` with `questionId: question.id, questionText: question.text`.
- `ResultSummary`: signature `{ result, examTitle, stats }`; delete the `getMockExam`/`getMockAttempt`/`ResultStats` imports, the `examTitle()` helper and the `locked` prop; use `examTitle` and `stats` directly; keep the "Đã nộp" badge and the disabled "Xem lại bài làm" button.
- `ResultTable`: render `row.questionText` in the first cell and keep `key={row.questionId}`.
- `AttemptQueueCleanup`:
```tsx
'use client';
import { useEffect } from 'react';
import { clearAttemptQueue } from '@/features/attempts/lib/offline-answers';

export function AttemptQueueCleanup({ attemptId }: { attemptId: string }) {
  useEffect(() => {
    void clearAttemptQueue(attemptId);
  }, [attemptId]);
  return null;
}
```
- `result/page.tsx`: keep `export const instant = false`; make it an async Server Component; `const session = await requireRole('STUDENT')`; `const data = await getStudentResult(attemptId)`; build the `Result` DTO by mapping `breakdown` to `{ questionId, questionText, chosen, correct, awarded }`; if `!data.canReviewAnswers` render `<LockedResultScreen result={result} examTitle={data.examTitle} revealAtLabel={formatSubmittedAt(data.revealAt)} />`, else render `<ResultSummary result={result} examTitle={data.examTitle} stats={{ correct: data.correctCount ?? 0, wrong: data.wrongCount ?? 0, duration: clock(data.durationSeconds) }} />` + `<ResultTable result={result} />` (add `import { clock } from '@/features/attempts/lib/timer'`). Add `<AttemptQueueCleanup attemptId={attemptId} />` above the content and `<StudentHeader title="Kết quả bài làm" userName={session.name} showBack />`. Remove the `?state=locked` branch, the `searchParams` prop and all mock imports.

- [ ] **Step 5: Run tests and typecheck**

Run: `npx vitest run src/features/attempts/components && npm run typecheck`
Expected: PASS.

- [ ] **Step 6: Commit the implementation**

```bash
git add src/features/attempts "src/app/(student)/attempts/[attemptId]/result/page.tsx" src/features/shared/domain
git commit -m "feat(attempts): read the result page from the database"
```

---

### Task 7: DB-backed teacher read pages

**Files:**
- Modify: `src/features/exams/queries.ts`
- Modify: `src/app/(teacher)/teacher/questions/page.tsx`
- Modify: `src/app/(teacher)/teacher/questions/[questionId]/page.tsx`
- Modify: `src/app/(teacher)/teacher/exams/page.tsx`
- Modify: `src/app/(teacher)/teacher/exams/[examId]/page.tsx`
- Modify: `src/app/(teacher)/teacher/exams/[examId]/results/page.tsx`

**Interfaces:**
- Consumes: `listTeacherQuestions()`, `getTeacherQuestion(id)` from `src/features/questions/queries.ts`; `listTeacherExams()`, `getTeacherExam(id)`, `getTeacherExamResults(id)` from `src/features/exams/queries.ts`.
- Produces: `getTeacherExamResults` returns `{ examTitle, rows: { id, studentName, status: 'SUBMITTED' | 'EXPIRED', score, submittedAt }[] }`.

- [ ] **Step 1: Filter teacher results to terminal attempts and narrow the type**

In `getTeacherExamResults`, add `status: { in: ['SUBMITTED', 'EXPIRED'] }` to the `attempts` select `where`. Prisma does not narrow `status` in TypeScript, so build the rows with a `flatMap` that returns `[]` for `IN_PROGRESS`; the `if` narrows the union:
```ts
rows: exam.attempts.flatMap((attempt) => {
  if (attempt.status === 'IN_PROGRESS') return [];
  return [{
    id: attempt.id,
    studentName: attempt.student.name,
    status: attempt.status,
    score: attempt.score,
    submittedAt: attempt.submittedAt?.toISOString() ?? '',
  }];
}),
```

- [ ] **Step 2: Replace the mock reads**

- questions page: `const questions = view === 'default' ? await listTeacherQuestions() : [];`
- question detail page: `const question = await getTeacherQuestion(questionId);` and delete the page's `notFound()` guard and import (the query calls it).
- exams page: `const exams = view === 'default' ? await listTeacherExams() : [];`; create mode uses `await listTeacherQuestions()`.
- exam detail page: `const exam = await getTeacherExam(examId);`; `const questions = exam.questions;`; `const status = getExamStatusConfig(exam.status);`; delete the `getMockQuestions().filter(...)` line and the `notFound`/mock imports.
- results page: `const { examTitle, rows } = await getTeacherExamResults(examId);`; key rows by `row.id`; keep the empty-state text; remove the `getMock*` and `notFound` imports.

- [ ] **Step 3: Run typecheck and tests**

Run: `npm run typecheck && npm test`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add src/features/exams/queries.ts "src/app/(teacher)"
git commit -m "feat(teacher): read questions, exams and results from the database"
```

---

### Task 8: DB-backed admin read pages

**Files:**
- Modify: `src/app/(admin)/admin/users/page.tsx`
- Modify: `src/app/(admin)/admin/users/[userId]/page.tsx`
- Modify: `src/features/admin/components/UsersTable.tsx`

**Interfaces:**
- Consumes: `listUsers()`, `getUserAccount(userId)` from `src/features/users/queries.ts` (both call `requireRole('ADMIN')`; the detail query calls `notFound()` itself).

- [ ] **Step 1: Replace the mock reads**

- users page: `const users = view === 'default' ? await listUsers() : [];`
- user detail page: `const user = await getUserAccount(userId);` and delete the `notFound()` guard and its import.
- `UsersTable`: change the lock toast to `` `${user.locked ? 'Đã mở khóa' : 'Đã khóa'} tài khoản ${user.username} (mô phỏng)` `` so the UI never implies the DB changed. Leave the local-only behaviour and note it in the PR as follow-up.

- [ ] **Step 2: Verify**

Run: `npm run typecheck && npm test`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add "src/app/(admin)" src/features/admin/components/UsersTable.tsx
git commit -m "feat(admin): read the user list and detail from the database"
```

---

### Task 9: E2E infrastructure for a real database

**Files:**
- Modify: `playwright.config.ts`
- Create: `e2e/global-setup.ts`
- Create: `e2e/helpers/db.ts`
- Modify: `e2e/helpers/auth.ts`
- Create: `scripts/run-e2e.mjs`
- Modify: `package.json`

**Interfaces:**
- Produces: `loginAs(page, username)`, `loginAsStudent`, `loginAsTeacher`, `loginAsAdmin`, `loginAsFreshStudent(page): Promise<string>`, `startPracticeAttempt(page): Promise<string>` (returns the attempt id), `withDb<T>(fn)`, `createStudent(): Promise<{ id, username }>`, `setAttemptExpired(attemptId)`.
- Fixture: exam `e2e_exam_practice`, title `Đề luyện tập E2E`, 30 questions `e2e_practice_q_1..30`, options `e2e_practice_o_<n>_1..4`, open 2020-01-01 → 2030-12-31, 60 minutes, `maxAttempts 50`, `allowReview true`, author `seed_user_teacher`.

- [ ] **Step 1: Write the global setup**

`e2e/global-setup.ts`:
```ts
import { Client } from 'pg';

export default async function globalSetup() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL chưa được đặt cho E2E');
  const database = new URL(url).pathname.slice(1);
  if (database !== 'exam_e2e') {
    throw new Error(`E2E chỉ chạy trên exam_e2e, đang trỏ ${database}. Dùng: npm run test:e2e:local`);
  }
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    await client.query('DELETE FROM "Attempt" WHERE "examId" = $1', ['e2e_exam_practice']);
    await client.query('DELETE FROM "Exam" WHERE id = $1', ['e2e_exam_practice']);
    await client.query(`DELETE FROM "Question" WHERE id ~ '^e2e_practice_q_[0-9]+$'`);
    await client.query(`DELETE FROM "User" WHERE username ~ '^e2e_'`);
    const teacher = await client.query('SELECT id FROM "User" WHERE id = $1', ['seed_user_teacher']);
    if (!teacher.rowCount) throw new Error('Thiếu seed_user_teacher; chạy npm run db:seed trước');
    await client.query(
      `INSERT INTO "Exam" (id, "authorId", title, "durationMinutes", "maxAttempts", "opensAt", "closesAt", "allowReview", "createdAt", "updatedAt")
       VALUES ($1,$2,$3,60,50,'2020-01-01T00:00:00Z','2030-12-31T23:59:59Z',true,now(),now())`,
      ['e2e_exam_practice', 'seed_user_teacher', 'Đề luyện tập E2E'],
    );
    for (let index = 1; index <= 30; index += 1) {
      const questionId = `e2e_practice_q_${index}`;
      await client.query(
        `INSERT INTO "Question" (id, "authorId", text, type, points, "createdAt", "updatedAt")
         VALUES ($1,$2,$3,'SINGLE',1,now(),now())`,
        [questionId, 'seed_user_teacher', `Câu luyện tập ${index}`],
      );
      for (let option = 1; option <= 4; option += 1) {
        await client.query(
          `INSERT INTO "QuestionOption" (id, "questionId", text, "isCorrect", "sortOrder")
           VALUES ($1,$2,$3,$4,$5)`,
          [`e2e_practice_o_${index}_${option}`, questionId, `Phương án ${option}`, option === 1, option],
        );
      }
      await client.query(
        `INSERT INTO "ExamQuestion" ("examId", "questionId", "sortOrder") VALUES ($1,$2,$3)`,
        ['e2e_exam_practice', questionId, index],
      );
    }
  } finally {
    await client.end();
  }
}
```

- [ ] **Step 2: Wire the config and the local script**

`playwright.config.ts`: add `globalSetup: './e2e/global-setup.ts'` and set `reuseExistingServer: false` so a server started against `exam_dev` is never reused.

`scripts/run-e2e.mjs`:
```js
import 'dotenv/config';
import { spawnSync } from 'node:child_process';

const raw = process.env.DATABASE_URL;
if (!raw) {
  console.error('DATABASE_URL chưa được đặt');
  process.exit(1);
}
const url = new URL(raw);
url.pathname = '/exam_e2e';
url.search = '';
const env = { ...process.env, DATABASE_URL: url.toString() };
const steps = [
  ['npx', ['prisma', 'migrate', 'deploy']],
  ['npm', ['run', 'db:seed']],
  ['npx', ['playwright', 'test', ...process.argv.slice(2)]],
];
for (const [command, args] of steps) {
  const result = spawnSync(command, args, { env, stdio: 'inherit', shell: true });
  if (result.status !== 0) process.exit(result.status ?? 1);
}
```

`package.json`: add `"test:e2e:local": "node scripts/run-e2e.mjs"`.

- [ ] **Step 3: Write the helpers**

`e2e/helpers/db.ts`:
```ts
import { hash } from 'bcryptjs';
import { Client } from 'pg';

export async function withDb<T>(fn: (client: Client) => Promise<T>): Promise<T> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL chưa được đặt cho E2E');
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}

export async function createStudent(): Promise<{ id: string; username: string }> {
  const username = `e2e_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const passwordHash = await hash('Demo@12345', 10);
  return withDb(async (client) => {
    const result = await client.query(
      `INSERT INTO "User" (username, name, "passwordHash", role, "createdAt", "updatedAt")
       VALUES ($1,$2,$3,'STUDENT',now(),now()) RETURNING id, username`,
      [username, `E2E ${username}`, passwordHash],
    );
    return result.rows[0];
  });
}

export async function setAttemptExpired(attemptId: string): Promise<void> {
  await withDb(async (client) => {
    await client.query(
      `UPDATE "Attempt" SET "expiresAt" = now() - interval '1 minute' WHERE id = $1`,
      [attemptId],
    );
  });
}
```

`e2e/helpers/auth.ts`:
```ts
import { expect, type Page } from '@playwright/test';
import { createStudent } from './db';

export async function loginAs(page: Page, username: string): Promise<void> {
  await page.context().clearCookies();
  await page.goto('/login');
  await page.getByLabel('Tên đăng nhập').fill(username);
  await page.getByLabel('Mật khẩu').fill('Demo@12345');
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page).toHaveURL(/\/(exams|teacher\/questions|admin\/users)$/, { timeout: 15_000 });
}

export const loginAsStudent = (page: Page) => loginAs(page, 'student');
export const loginAsTeacher = (page: Page) => loginAs(page, 'teacher');
export const loginAsAdmin = (page: Page) => loginAs(page, 'admin');

export async function loginAsFreshStudent(page: Page): Promise<string> {
  const { username } = await createStudent();
  await loginAs(page, username);
  return username;
}

export async function startPracticeAttempt(page: Page): Promise<string> {
  await loginAsFreshStudent(page);
  await page.goto('/exams');
  const card = page.locator('article').filter({ hasText: 'Đề luyện tập E2E' });
  await card.getByRole('button', { name: 'Làm bài' }).click();
  await page.waitForURL(/\/attempts\/[^/]+$/);
  return page.url().split('/').pop()!;
}
```

- [ ] **Step 4: Verify the setup runs**

`webServer.command` is `npm run start`, so build once before the first E2E run. Then run:
`npm run build && npm run db:create && npm run test:e2e:local -- e2e/routes.spec.ts -g "/login is public"`
Expected: global setup creates the 30-question fixture, the migration and seed succeed against `exam_e2e`, and the single test passes. `EXIT=0`.

- [ ] **Step 5: Commit**

```bash
git add playwright.config.ts e2e/global-setup.ts e2e/helpers scripts/run-e2e.mjs package.json
git commit -m "test(e2e): run against exam_e2e with a real practice exam"
```

---

### Task 10: Rewrite the E2E specs for real roles and attempts

**Files:**
- Modify: `e2e/routes.spec.ts`
- Modify: `e2e/shared-layout.spec.ts`
- Create: `e2e/attempt.spec.ts`

**Interfaces:**
- Consumes: the Task 9 helpers and fixture.

- [ ] **Step 1: Rewrite `routes.spec.ts` as independent tests**

```ts
import { expect, test } from '@playwright/test';
import { loginAsAdmin, loginAsFreshStudent, loginAsStudent, loginAsTeacher } from './helpers/auth';
import { startPracticeAttempt } from './helpers/auth';

test('/login is public', async ({ page }) => {
  const response = await page.goto('/login');
  expect(response?.status()).toBe(200);
});

test('/exams needs a session', async ({ page }) => {
  await page.goto('/exams');
  await expect(page).toHaveURL(/\/login$/);
  await loginAsStudent(page);
  await expect(page.getByRole('heading', { name: /Đề đang mở/ })).toBeVisible();
});

test('/teacher/questions is teacher-only and 404s for a student', async ({ page }) => {
  await loginAsStudent(page);
  expect((await page.goto('/teacher/questions'))?.status()).toBe(404);
  await loginAsTeacher(page);
  await expect(page.getByRole('heading', { name: 'Ngân hàng câu hỏi' })).toBeVisible();
});

test('/admin/users is admin-only and 404s for a teacher', async ({ page }) => {
  await loginAsTeacher(page);
  expect((await page.goto('/admin/users'))?.status()).toBe(404);
  await loginAsAdmin(page);
  await expect(page.getByRole('heading', { name: 'Người dùng' })).toBeVisible();
});

test('an unknown attempt is the generic 404', async ({ page }) => {
  await loginAsStudent(page);
  expect((await page.goto('/attempts/unknown'))?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'Không tìm thấy trang' })).toBeVisible();
});

test("another student's attempt is the same generic 404", async ({ page }) => {
  const attemptId = await startPracticeAttempt(page);
  await loginAsFreshStudent(page);
  expect((await page.goto(`/attempts/${attemptId}`))?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'Không tìm thấy trang' })).toBeVisible();
});
```

- [ ] **Step 2: Update `shared-layout.spec.ts`**

Add `loginAsAdmin` and `loginAsTeacher` to the imports. Apply this mapping to every existing test:

| Existing test | Change |
|---|---|
| body fonts | `await loginAsTeacher(page)` before `goto`; delete the `buttonFont` block (it read the removed role switch) and instead assert `page.getByRole('button', { name: 'Đăng xuất' })` is visible. Keep the body/heading/sidebar-nav font assertions. |
| teacher navigation | `loginAsTeacher`; assert exactly the two links `Ngân hàng câu hỏi` and `Danh sách đề thi`, plus the logout button; assert the role-switch nav is absent. |
| admin navigation | `loginAsAdmin`; assert the one `Người dùng` link plus logout; assert the role-switch nav is absent. |
| teacher exams rows | `loginAsTeacher`. |
| admin users empty / error / query-less active | `loginAsAdmin`. |
| drawer closes at lg / admin mobile drawer / admin users h1 + badges / admin users mobile cards | `loginAsAdmin`. |
| drawer link click | `loginAsTeacher`. |
| teacher exams query link active | `loginAsTeacher`; keep the `Danh sách đề thi` active assertions, then click the page's `Tạo đề thi` link (not the sidebar), assert `?mode=create`, and assert `Danh sách đề thi` is still the single `aria-current="page"` link. |
| teacher questions h1 + badges | `loginAsTeacher`; delete the `Đã lưu trữ` badge assertion (FR-07 wins). |
| teacher exams create form tests | `loginAsTeacher` on each. |
| admin desktop sidebar | `loginAsAdmin`; with one nav link, delete the `linkBoxes.length > 1` loop and the `linkColors[1]` assertion; keep the active-link, hover, contrast and main-offset assertions. |
| attempts `a-1` navigator, `e-1` grid, `a-1/result?state=locked`, `e-1` flag, `e-1` sidebar, `e-1` Pixel 7 | Delete from this file; they move to `attempt.spec.ts` with real ids. |

- [ ] **Step 3: Write `attempt.spec.ts`**

```ts
import { expect, test } from '@playwright/test';
import { loginAsStudent, startPracticeAttempt } from './helpers/auth';
import { setAttemptExpired } from './helpers/db';

test('navigator keeps 30 targets at 44px without overlap', async ({ page }) => {
  const attemptId = await startPracticeAttempt(page);
  await page.setViewportSize({ width: 1000, height: 700 });
  await page.goto(`/attempts/${attemptId}`);
  const buttons = page.locator('nav[aria-label="Danh sách câu hỏi"] button');
  await expect(buttons).toHaveCount(30);
  const boxes = await buttons.evaluateAll((nodes) =>
    nodes.map((node) => {
      const rect = node.getBoundingClientRect();
      return { x: rect.x, y: rect.y, right: rect.right, width: rect.width, height: rect.height };
    }),
  );
  for (const box of boxes) {
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
  for (let index = 1; index < boxes.length; index += 1) {
    if (Math.abs(boxes[index]!.y - boxes[index - 1]!.y) > 1) continue;
    expect(boxes[index]!.x).toBeGreaterThanOrEqual(boxes[index - 1]!.right);
  }
});

test('a selection is saved and survives a reload', async ({ page }) => {
  const attemptId = await startPracticeAttempt(page);
  await page.goto(`/attempts/${attemptId}`);
  await page.getByRole('radio').first().check();
  await expect(page.getByRole('status').filter({ hasText: 'Đã lưu' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('radio').first()).toBeChecked();
  await expect(page.getByText('1/30 đã trả lời')).toBeVisible();
});

test('an offline selection queues and flushes when the network returns', async ({ page, context }) => {
  const attemptId = await startPracticeAttempt(page);
  await page.goto(`/attempts/${attemptId}`);
  await context.setOffline(true);
  await page.getByRole('radio').first().check();
  await expect(page.getByText('Chưa lưu')).toBeVisible();
  await expect(page.getByRole('alert').filter({ hasText: 'Không có kết nối' })).toBeVisible();
  await context.setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect(page.getByRole('status').filter({ hasText: 'Đã lưu' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('radio').first()).toBeChecked();
});

test('the sidebar shows a real countdown and no mock answer count', async ({ page }) => {
  const attemptId = await startPracticeAttempt(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/attempts/${attemptId}`);
  const sidebar = page.locator('aside');
  await expect(sidebar.getByText('0/30 đã trả lời')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Nộp bài', exact: true })).toHaveCount(2);
});

test('the review flag toggles on the current question', async ({ page }) => {
  const attemptId = await startPracticeAttempt(page);
  await page.goto(`/attempts/${attemptId}`);
  const flagButton = page.getByRole('button', { name: 'Cần xem lại', exact: true });
  await expect(flagButton).toHaveAttribute('aria-pressed', 'false');
  await flagButton.click();
  const activeFlagButton = page.getByRole('button', { name: 'Đã đánh dấu', exact: true });
  await expect(activeFlagButton).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('button[aria-label^="Câu 1,"]')).toContainText('⚑');
  await activeFlagButton.click();
  await expect(page.getByRole('button', { name: 'Cần xem lại', exact: true })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
});

test('submitting moves to the locked result page', async ({ page }) => {
  const attemptId = await startPracticeAttempt(page);
  await page.goto(`/attempts/${attemptId}`);
  await page.getByRole('button', { name: 'Nộp bài', exact: true }).first().click();
  await page.getByRole('button', { name: 'Nộp bài', exact: true }).last().click();
  await expect(page).toHaveURL(new RegExp(`/attempts/${attemptId}/result$`));
  await expect(page.getByRole('heading', { name: 'Điểm có ngay, đáp án chờ mở' })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Kết quả' })).toHaveCount(0);
  await expect(page.getByText('Đã nộp · Điểm đã có')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Xem lại bài làm' })).toBeDisabled();
});

test('an expired attempt is finalized by the server on reload', async ({ page }) => {
  const attemptId = await startPracticeAttempt(page);
  await setAttemptExpired(attemptId);
  await page.goto(`/attempts/${attemptId}`);
  await expect(page).toHaveURL(new RegExp(`/attempts/${attemptId}/result$`));
});

test('the attempt HTML never contains correct-answer fields', async ({ page }) => {
  const attemptId = await startPracticeAttempt(page);
  await page.goto(`/attempts/${attemptId}`);
  const html = await page.content();
  expect(html).not.toContain('isCorrect');
  expect(html).not.toContain('awardedPoints');
});

test('a reviewable result shows the answer table after the exam closes', async ({ page }) => {
  await loginAsStudent(page);
  await page.goto('/results');
  await page.getByRole('link', { name: 'Đề ôn tập có xem đáp án' }).first().click();
  await expect(page.getByRole('columnheader', { name: 'Kết quả' })).toBeVisible();
  await expect(page.getByRole('table')).toBeVisible();
});

test('the attempt page fits Pixel 7 without horizontal overflow', async ({ page }) => {
  const attemptId = await startPracticeAttempt(page);
  await page.setViewportSize({ width: 412, height: 839 });
  await page.goto(`/attempts/${attemptId}`);
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);
  await page.getByRole('button', { name: 'Mở danh sách câu' }).click();
  await expect(page.locator('nav[aria-label="Danh sách câu hỏi"] button')).toHaveCount(30);
  await page.getByRole('button', { name: 'Đóng danh sách câu' }).click();
  await expect(page.locator('nav[aria-label="Danh sách câu hỏi"]')).toBeHidden();
});
```

- [ ] **Step 4: Run the suite**

Run: `npm run test:e2e:local`
Expected: PASS. If a geometry assertion differs because the real data has 30 questions in a different order, fix the expectation, not the layout.

- [ ] **Step 5: Commit**

```bash
git add e2e
git commit -m "test(e2e): cover real role access and the student attempt journey"
```

---

### Task 11: Documentation, AI log and pull request

**Files:**
- Modify: `docs/HANDOVER.md`
- Modify: `docs/ARCHITECTURE.md`
- Modify: `docs/MOCKUPS.md`
- Modify: `docs/PERMISSIONS.md`
- Modify: `README.md` (only if the E2E command changed)
- Modify: `AI_LOG.md`
- Create: `docs/reviews/2026-12-03-superpowers.md`

- [ ] **Step 1: Update the docs**

- `HANDOVER.md`: navigation is role-based and DB-backed; student journey is live; teacher/admin write forms remain mock and are the next milestone; E2E needs `exam_e2e`.
- `ARCHITECTURE.md`: request flow for `/exams`, `/attempts/[id]` and `/attempts/[id]/result`, including where the queue is written and flushed.
- `MOCKUPS.md`: the role switch is gone, logout is in the header, `/exams` has three sections.
- `PERMISSIONS.md`: layouts call `requireRole`; a wrong role gets 404.
- `README.md`: add `npm run test:e2e:local` if it is new.

- [ ] **Step 2: Write the review file and the AI log entry**

Use `docs/reviews/TEMPLATE.md`; record the skill ids used (`brainstorming`, `writing-plans`, `test-driven-development`, `requesting-code-review`), the exact commit SHA on the Head line, and every finding with file:line, severity, reproduction, and Accepted/Rejected.

Prepend the `AI_LOG.md` entry with the verbatim prompt, what was verified, "AI sai ở đâu", and limitations.

- [ ] **Step 3: Run the full check set from a clean state**

Use PowerShell (not bash) for the cleanup:
```powershell
Remove-Item -Recurse -Force .next -ErrorAction SilentlyContinue
npm ci
npm run db:generate
npm run lint
npm run typecheck
npm test
npm run format:check
npm run check:language
npm run build
npm run test:e2e:local
```
Capture every stdout/stderr with Node `spawnSync` (`encoding: 'utf8'`, `NO_COLOR=1`) and an `EXIT=` line per command; never use PowerShell redirection.

- [ ] **Step 4: Commit, push and open the PR**

```bash
git add -A
git commit -m "docs: record real navigation and database wiring"
git push -u origin feature/real-navigation-db-wiring
gh pr create --base main --title "feat: wire role navigation and student journey to the database" --body-file pr-body.md
```

The PR body must paste the full check output, list the follow-ups (teacher/admin write forms, question archive action, lock/reset actions), and link `docs/PERFORMANCE.md` instead of copying numbers. Delete `pr-body.md` after the PR is created and give the user the PR link.
