# Bộ test đầy đủ (unit, integration, workflow) — Kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Phủ unit, component, integration và workflow test cho toàn bộ code hiện có, đồng thời làm xanh hai suite K6/K7 đang đỏ và sửa hai lỗi hiển thị kèm test.

**Architecture:** Tách logic đang nằm trong component thành module thuần trong `src/features/**/lib/` để unit test bằng Vitest (node). Component tương tác kiểm bằng jsdom + Testing Library. Integration chạy trên PostgreSQL thật với database `exam_test`. Workflow chạy bằng Playwright trên production build. Mỗi tầng phải xanh trước khi sang tầng sau.

**Tech Stack:** Next 16.4.6, React 19.3.1, TypeScript 5, Vitest 5.1.2, jsdom, @testing-library/react, Playwright 1.65, Prisma 7.10.1, PostgreSQL 17.

**Spec:** `docs/superpowers/specs/2026-12-02-test-suite-coverage-design.md`

## Global Constraints

- Chỉ dùng chữ Việt và Anh trong mọi file, comment, commit, PR; `npm run check:language` phải sạch.
- Không `prisma migrate reset`, không `--force-reset`; integration chỉ dùng `exam_test`.
- Không mock database cho test unique/cascade; integration phải dùng PostgreSQL thật.
- Không log mật khẩu, token, `AUTH_SECRET`, đáp án đúng.
- Không đổi text hiển thị đang có; E2E hiện khẳng định `Đang dùng`, `Đã khóa`, `Đã lưu trữ`, `Đang mở`, `Đã đóng`, `Đang làm`, `Đã nộp`, `Quá hạn`.
- Mọi kết luận phải kèm output và `EXIT=`; không dùng PowerShell redirection, dùng `spawnSync` UTF-8.
- Test đặt cạnh code: `src/**/*.test.ts(x)`, `prisma/**/*.test.ts`, `e2e/*.spec.ts`.
- Không commit `.env`, `src/generated/`, `.next/`, `test-results/`.
- Commit theo Conventional Commits; mỗi task một commit.

## Review Focus

Năm nhóm input dễ làm hỏng chương trình mà spec không nói hết; mỗi dòng có test ở task ghi kèm.

1. **Tập đáp án bất thường** — rỗng, trùng id, id không thuộc câu, câu không có đáp án đúng: `scoreAttempt` không được cộng điểm, `toggleSelection` không được sinh trạng thái sai (Task 2, Task 3).
2. **Mốc thời gian biên** — `expiresAt` sai định dạng, `expiresAt < serverNow`, `state='near'`, vượt qua 0: `Timer` không được hiện số âm, `NaN`, hay đếm ngược mãi (Task 3).
3. **URL lạ và query** — `?mode=create`, `?state=unknown`, query trùng, id không tồn tại: không crash, không lộ lý do phân quyền, active link đúng một (Task 4, Task 16).
4. **Ghi trùng và xóa có tham chiếu** — upsert hai lần, trùng `attemptNumber`, trùng `sortOrder`, xóa câu đang được đề dùng: DB phải từ chối hoặc giữ đúng một hàng, không im lặng nhân đôi (Task 13, Task 14).
5. **Chuỗi và encoding** — tiếng Việt có dấu khi tìm kiếm, chữ Hán/Cyrillic/mojibake trong `check-language`, mốc nửa đêm UTC khi format ngày: không throw, không lệch ngày (Task 7, Task 11).

---

### Task 1: Môi trường + commit đỏ cho K6/K7

**Files:**
- Create: `src/features/scoring/score-attempt.test.ts`
- Create: `src/features/attempts/lib/shuffle.test.ts`
- Local only (không commit): `.env`

**Interfaces:**
- Consumes: hai file test lấy nguyên nội dung từ commit `29194ee`.
- Produces: suite đỏ chứng minh `scoreAttempt` và `shuffle` chưa tồn tại.

- [ ] **Step 1: Cài dependency và tạo `.env` local**

```powershell
npm ci
Copy-Item .env.example .env
npm run db:generate
```

Expected: `npm ci` exit 0, `db:generate` exit 0. `.env` đã nằm trong `.gitignore`, không commit.

- [ ] **Step 2: Đưa lại hai file test từ commit đỏ**

```powershell
node -e "const{execSync}=require('child_process');const fs=require('fs');fs.writeFileSync('src/features/scoring/score-attempt.test.ts',execSync('git show 29194ee:src/features/scoring/score-attempt.test.ts',{encoding:'utf8'}));fs.writeFileSync('src/features/attempts/lib/shuffle.test.ts',execSync('git show 29194ee:src/features/attempts/lib/shuffle.test.ts',{encoding:'utf8'}))"
```

Không dùng `>` của PowerShell: theo `AGENTS.md` mục 1.6, PowerShell ghi UTF-16 và làm hỏng ký tự tiếng Việt.

- [ ] **Step 3: Thêm ca Review Focus 1 vào `score-attempt.test.ts`**

```ts
it('không cộng điểm khi câu không có đáp án đúng', () => {
  const broken = { id: 'q-empty', type: 'SINGLE' as const, points: 5, correctOptionIds: [] };
  expect(scoreAttempt([broken], { 'q-empty': [] }).score).toBe(0);
  expect(scoreAttempt([broken], { 'q-empty': ['x'] }).score).toBe(0);
});

it('so sánh theo tập hợp nên id trùng vẫn tính là một đáp án', () => {
  const dup = { id: 'q-dup', type: 'MULTI' as const, points: 3, correctOptionIds: ['a'] };
  expect(scoreAttempt([dup], { 'q-dup': ['a', 'a'] }).score).toBe(3);
});
```

- [ ] **Step 4: Thêm ca salt/rỗng vào `shuffle.test.ts`**

```ts
it('đổi salt thì đổi thứ tự', () => {
  expect(shuffle(values, '0123456789abcdef0123456789abcdef', 'questions')).not.toEqual(
    shuffle(values, '0123456789abcdef0123456789abcdef', 'options:q-1'),
  );
});

it('giữ nguyên mảng rỗng và một phần tử', () => {
  expect(shuffle([], 'seed', 'salt')).toEqual([]);
  expect(shuffle(['only'], 'seed', 'salt')).toEqual(['only']);
});
```

- [ ] **Step 5: Chạy test, lưu output đỏ**

```powershell
node -e "const{spawnSync}=require('child_process');const r=spawnSync('npm',['test'],{encoding:'utf8',shell:true,env:{...process.env,NO_COLOR:'1'}});console.log(r.stdout);console.error(r.stderr);console.log('EXIT='+r.status)"
```

Expected: FAIL, hai suite báo không resolve được `./score-attempt` và `./shuffle`; `EXIT=1`. Lưu output để dán vào PR.

- [ ] **Step 6: Commit đỏ**

```powershell
git add src/features/scoring/score-attempt.test.ts src/features/attempts/lib/shuffle.test.ts
git commit -m "test(scoring): cover all-or-nothing scoring and seeded shuffle"
```

---

### Task 2: Implement `scoreAttempt` và `shuffle`

**Files:**
- Create: `src/features/scoring/score-attempt.ts`
- Create: `src/features/attempts/lib/shuffle.ts`

**Interfaces:**
- Consumes: `QuestionType` từ `@/constants/statuses`.
- Produces:
  - `type ScoreQuestion = { id: string; type: QuestionType; points: number; correctOptionIds: string[] }`
  - `type ScoreResult = { score: number; maxScore: number; perQuestion: Map<string, boolean> }`
  - `function scoreAttempt(questions: readonly ScoreQuestion[], answers: Readonly<Record<string, readonly string[]>>): ScoreResult`
  - `function shuffle<T>(values: readonly T[], seed: string, salt: string): T[]`

- [ ] **Step 1: Chạy test để xác nhận vẫn đỏ**

Run: `npx vitest run src/features/scoring src/features/attempts/lib`
Expected: FAIL vì thiếu module.

- [ ] **Step 2: Viết `score-attempt.ts`**

Quy tắc: tập đã chọn phải bằng đúng tập đáp án đúng, không trùng id, câu không có đáp án đúng luôn sai. `perQuestion` có một entry cho mọi câu; `maxScore` là tổng `points`; `score` là tổng điểm câu đúng.

- [ ] **Step 3: Viết `shuffle.ts`**

Dùng hash chuỗi `seed + '|' + salt` (xmur3) làm seed cho mulberry32, rồi Fisher–Yates từ cuối mảng trên bản copy. Không mutate input.

- [ ] **Step 4: Chạy test xanh**

Run: `npx vitest run src/features/scoring src/features/attempts/lib`
Expected: PASS, 0 failed.

- [ ] **Step 5: Commit**

```powershell
git add src/features/scoring/score-attempt.ts src/features/attempts/lib/shuffle.ts
git commit -m "feat(scoring): implement all-or-nothing scoring and seeded shuffle"
```

---

### Task 3: Tách `timer` và `answer-state`

**Files:**
- Create: `src/features/attempts/lib/timer.ts`
- Create: `src/features/attempts/lib/timer.test.ts`
- Create: `src/features/attempts/lib/answer-state.ts`
- Create: `src/features/attempts/lib/answer-state.test.ts`
- Modify: `src/features/attempts/components/Timer.tsx`
- Modify: `src/features/attempts/components/AttemptView.tsx`

**Interfaces:**
- Produces:
  - `function remainingSeconds(expiresAt: string, serverNow: string, state?: string): number`
  - `function clock(value: number): string`
  - `function timerMilestone(remaining: number): string`
  - `type SelectionMode = 'single' | 'multiple'`
  - `function toggleSelection(current: readonly string[], optionId: string, mode: SelectionMode): string[]`
  - `function answeredPositions(questions: readonly { id: string; index: number }[], answers: Readonly<Record<string, readonly string[]>>): number[]`
  - `function unansweredNumbers(questions: readonly { id: string; index: number }[], answers: Readonly<Record<string, readonly string[]>>): number[]`

- [ ] **Step 1: Viết test cho `timer`**

```ts
import { describe, expect, it } from 'vitest';
import { clock, remainingSeconds, timerMilestone } from './timer';

describe('remainingSeconds', () => {
  it('tính chênh lệch và làm tròn xuống', () => {
    expect(remainingSeconds('2026-11-27T08:42:13.000Z', '2026-11-27T08:00:00.000Z')).toBe(2533);
  });
  it('trả 300 khi state là near', () => {
    expect(remainingSeconds('2026-11-27T08:42:13.000Z', '2026-11-27T08:00:00.000Z', 'near')).toBe(300);
  });
  it('không trả số âm hoặc NaN', () => {
    expect(remainingSeconds('2026-11-27T07:00:00.000Z', '2026-11-27T08:00:00.000Z')).toBe(0);
    expect(remainingSeconds('không-phải-ngày', '2026-11-27T08:00:00.000Z')).toBe(0);
  });
});

describe('clock', () => {
  it('pad 2 chữ số và có giờ', () => {
    expect(clock(0)).toBe('00:00:00');
    expect(clock(2533)).toBe('00:42:13');
    expect(clock(3661)).toBe('01:01:01');
  });
});

describe('timerMilestone', () => {
  it('chỉ trả mốc 5 phút và 1 phút', () => {
    expect(timerMilestone(301)).toBe('');
    expect(timerMilestone(300)).toBe('Còn 5 phút');
    expect(timerMilestone(61)).toBe('Còn 5 phút');
    expect(timerMilestone(60)).toBe('Còn 1 phút');
    expect(timerMilestone(0)).toBe('Còn 1 phút');
  });
});
```

- [ ] **Step 2: Chạy test đỏ**

Run: `npx vitest run src/features/attempts/lib/timer.test.ts`
Expected: FAIL vì thiếu `./timer`.

- [ ] **Step 3: Viết `timer.ts` và sửa `Timer.tsx`**

`Timer.tsx` import ba hàm trên, bỏ hai hàm nội bộ; giữ nguyên markup và `aria-live="off"`.

- [ ] **Step 4: Viết test cho `answer-state`**

```ts
import { describe, expect, it } from 'vitest';
import { answeredPositions, toggleSelection, unansweredNumbers } from './answer-state';

const questions = [
  { id: 'q1', index: 1 },
  { id: 'q2', index: 2 },
  { id: 'q3', index: 3 },
];

describe('toggleSelection', () => {
  it('single thay đáp án cũ', () => {
    expect(toggleSelection(['a'], 'b', 'single')).toEqual(['b']);
  });
  it('multiple bật và tắt', () => {
    expect(toggleSelection(['a'], 'b', 'multiple')).toEqual(['a', 'b']);
    expect(toggleSelection(['a', 'b'], 'a', 'multiple')).toEqual(['b']);
  });
});

describe('answeredPositions và unansweredNumbers', () => {
  it('answered trả vị trí 0-based cho navigator', () => {
    expect(answeredPositions(questions, { q1: ['a'], q3: ['b'] })).toEqual([0, 2]);
  });
  it('unanswered trả số câu 1-based cho dialog', () => {
    expect(unansweredNumbers(questions, { q1: ['a'], q3: ['b'] })).toEqual([2]);
    expect(unansweredNumbers(questions, {})).toEqual([1, 2, 3]);
    expect(unansweredNumbers(questions, { q1: [], q2: ['x'] })).toEqual([1, 3]);
  });
});
```

- [ ] **Step 5: Chạy test đỏ rồi viết `answer-state.ts`**

Run: `npx vitest run src/features/attempts/lib/answer-state.test.ts` → FAIL.
Sau đó viết module: `toggleSelection` copy logic hiện có; `answeredPositions` dùng `question.index - 1`; `unansweredNumbers` dùng `question.index` khi mảng đáp án rỗng. **Không đổi hành vi.**

- [ ] **Step 6: Sửa `AttemptView.tsx` dùng helper**

Thay hai biểu thức `flatMap` bằng `answeredPositions(questions, answers)` và `unansweredNumbers(questions, answers)`.

- [ ] **Step 7: Chạy toàn bộ unit test**

Run: `npm test`
Expected: PASS toàn bộ (trừ integration chưa có).

- [ ] **Step 8: Commit**

```powershell
git add src/features/attempts/lib/timer.ts src/features/attempts/lib/timer.test.ts src/features/attempts/lib/answer-state.ts src/features/attempts/lib/answer-state.test.ts src/features/attempts/components/Timer.tsx src/features/attempts/components/AttemptView.tsx
git commit -m "refactor(attempts): extract timer and answer-state helpers"
```

---

### Task 4: Tách `format`, `nav`, `exam-card`

**Files:**
- Create: `src/features/shared/lib/format.ts`, `src/features/shared/lib/format.test.ts`
- Create: `src/features/shared/lib/nav.ts`, `src/features/shared/lib/nav.test.ts`
- Create: `src/features/shared/lib/exam-card.ts`, `src/features/shared/lib/exam-card.test.ts`
- Modify: `src/features/attempts/components/ResultSummary.tsx`
- Modify: `src/features/attempts/components/LockedResultScreen.tsx`
- Modify: `src/features/shared/components/AppShell.tsx`
- Modify: `src/features/shared/components/ExamCard.tsx`

**Interfaces:**
- Produces:
  - `function formatSubmittedAt(value: string): string`
  - `type NavItem = { href: string; label: string }`
  - `function isActiveHref(pathname: string, search: string, href: string, items: readonly NavItem[]): boolean`
  - `function canStartExam(exam: Pick<Exam, 'status' | 'attemptsUsed' | 'maxAttempts'>): boolean`
  - `function attemptsBadge(exam: Pick<Exam, 'status' | 'attemptsUsed' | 'maxAttempts'>): string`

- [ ] **Step 1: Viết `format.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import { formatSubmittedAt } from './format';

describe('formatSubmittedAt', () => {
  it('format UTC HH:mm, DD/MM/YYYY với pad 2 chữ số', () => {
    expect(formatSubmittedAt('2026-11-26T09:42:00.000Z')).toBe('09:42, 26/11/2026');
    expect(formatSubmittedAt('2026-01-02T00:05:00.000Z')).toBe('00:05, 02/01/2026');
  });
  it('trả dấu gạch khi ngày không hợp lệ', () => {
    expect(formatSubmittedAt('không-phải-ngày')).toBe('—');
  });
});
```

- [ ] **Step 2: Chạy đỏ, viết `format.ts`, chạy xanh**

Run: `npx vitest run src/features/shared/lib/format.test.ts` → FAIL; viết module (dùng `getUTC*`, `Number.isNaN(date.getTime())` → `'—'`); chạy lại → PASS.

- [ ] **Step 3: Viết `nav.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import { isActiveHref, type NavItem } from './nav';

const items: NavItem[] = [
  { href: '/teacher/exams', label: 'Danh sách đề thi' },
  { href: '/teacher/exams?mode=create', label: 'Tạo đề thi' },
];

describe('isActiveHref', () => {
  it('khớp path không query khi không có link query đang chọn', () => {
    expect(isActiveHref('/teacher/exams', '', '/teacher/exams', items)).toBe(true);
  });
  it('link query chính xác thắng link không query', () => {
    expect(isActiveHref('/teacher/exams', 'mode=create', '/teacher/exams', items)).toBe(false);
    expect(isActiveHref('/teacher/exams', 'mode=create', '/teacher/exams?mode=create', items)).toBe(true);
  });
  it('query lạ không khớp link nào', () => {
    expect(isActiveHref('/teacher/exams', 'state=empty', '/teacher/exams?mode=create', items)).toBe(false);
    expect(isActiveHref('/teacher/exams', 'state=empty', '/teacher/exams', items)).toBe(true);
  });
  it('khác path luôn false', () => {
    expect(isActiveHref('/admin/users', '', '/teacher/exams', items)).toBe(false);
  });
});
```

- [ ] **Step 4: Chạy đỏ, viết `nav.ts`, sửa `AppShell.tsx`, chạy xanh**

Copy đúng logic `isActive` hiện có. `AppShell` gọi `isActiveHref(pathname, searchParams.toString(), item.href, navItems)`.

- [ ] **Step 5: Viết `exam-card.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import { attemptsBadge, canStartExam } from './exam-card';

const base = { status: 'open' as const, attemptsUsed: 0, maxAttempts: 2 };

describe('canStartExam', () => {
  it('chỉ mở khi đề open và còn lượt', () => {
    expect(canStartExam(base)).toBe(true);
    expect(canStartExam({ ...base, attemptsUsed: 2 })).toBe(false);
    expect(canStartExam({ ...base, status: 'closed' })).toBe(false);
  });
});

describe('attemptsBadge', () => {
  it('trả đúng ba chuỗi hiển thị', () => {
    expect(attemptsBadge(base)).toBe('Còn 2/2 lượt');
    expect(attemptsBadge({ ...base, attemptsUsed: 2 })).toBe('Đã dùng 2/2 lượt');
    expect(attemptsBadge({ ...base, status: 'closed' })).toBe('Đề đã đóng');
  });
});
```

- [ ] **Step 6: Chạy đỏ, viết `exam-card.ts`, sửa `ExamCard.tsx`, chạy xanh**

- [ ] **Step 7: Dùng `formatSubmittedAt` chung**

`ResultSummary.tsx` và `LockedResultScreen.tsx` bỏ hàm nội bộ, import từ `@/features/shared/lib/format`.

- [ ] **Step 8: Chạy `npm test` và commit**

```powershell
npm test
git add src/features/shared/lib src/features/attempts/components/ResultSummary.tsx src/features/attempts/components/LockedResultScreen.tsx src/features/shared/components/AppShell.tsx src/features/shared/components/ExamCard.tsx
git commit -m "refactor(shared): extract formatting, nav and exam-card helpers"
```

---

### Task 5: Tách validate đề và lọc câu hỏi

**Files:**
- Create: `src/features/teacher/lib/exam-form.ts`, `src/features/teacher/lib/exam-form.test.ts`
- Create: `src/features/teacher/lib/question-filter.ts`, `src/features/teacher/lib/question-filter.test.ts`
- Modify: `src/features/teacher/components/ExamCreateForm.tsx`
- Modify: `src/features/teacher/components/QuestionBank.tsx`

**Interfaces:**
- Produces:
  - `type ExamDraft = { title: string; duration: string; attempts: string; opensAt: string; closesAt: string; questionIds: readonly string[] }`
  - `type ExamFormErrors = { title?: string; duration?: string; attempts?: string; time?: string; questions?: string }`
  - `function validateExamDraft(draft: ExamDraft, bankSize: number): ExamFormErrors`
  - `function sumPoints(questions: readonly { id: string; points: number }[], chosenIds: readonly string[]): number`
  - `function collectTags(questions: readonly Question[]): string[]`
  - `function filterQuestions(questions: readonly Question[], query: string, tag: string): Question[]`
  - `function questionStatus(question: Question, hiddenIds: readonly string[]): StatusConfig`

- [ ] **Step 1: Viết `exam-form.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import { sumPoints, validateExamDraft, type ExamDraft } from './exam-form';

const valid: ExamDraft = {
  title: 'Đề kiểm tra',
  duration: '45',
  attempts: '1',
  opensAt: '2026-12-01T10:00',
  closesAt: '2026-12-01T11:00',
  questionIds: ['q-1'],
};

describe('validateExamDraft', () => {
  it('chấp nhận đề hợp lệ', () => {
    expect(validateExamDraft(valid, 5)).toEqual({});
  });
  it('chặn tiêu đề rỗng sau trim', () => {
    expect(validateExamDraft({ ...valid, title: '   ' }, 5).title).toBe('Tên đề thi là bắt buộc.');
  });
  it.each(['0', '481', '1.5', '', 'abc'])('chặn thời lượng %s', (duration) => {
    expect(validateExamDraft({ ...valid, duration }, 5).duration).toBe(
      'Thời lượng phải là số nguyên từ 1 đến 480 phút.',
    );
  });
  it.each(['0', '11', '1.5', ''])('chặn số lượt %s', (attempts) => {
    expect(validateExamDraft({ ...valid, attempts }, 5).attempts).toBe(
      'Số lượt tối đa phải là số nguyên từ 1 đến 10.',
    );
  });
  it('chặn thiếu giờ hoặc giờ đóng không sau giờ mở', () => {
    expect(validateExamDraft({ ...valid, closesAt: '' }, 5).time).toBe('Cần nhập cả thời gian mở và đóng.');
    expect(validateExamDraft({ ...valid, closesAt: valid.opensAt }, 5).time).toBe(
      'Thời gian đóng phải sau thời gian mở.',
    );
  });
  it('chặn đề không có câu, trùng câu, quá 100 câu hoặc vượt ngân hàng', () => {
    expect(validateExamDraft({ ...valid, questionIds: [] }, 5).questions).toBe(
      'Cần chọn ít nhất 1 câu hỏi.',
    );
    expect(validateExamDraft({ ...valid, questionIds: ['q-1', 'q-1'] }, 5).questions).toBe(
      'Không được chọn trùng câu hỏi.',
    );
    expect(
      validateExamDraft(
        { ...valid, questionIds: Array.from({ length: 101 }, (_, index) => `q-${index}`) },
        500,
      ).questions,
    ).toBe('Số câu chọn không được vượt quá 100.');
    expect(validateExamDraft({ ...valid, questionIds: ['q-1', 'q-2'] }, 1).questions).toBe(
      'Số câu chọn không được vượt quá ngân hàng câu hỏi.',
    );
  });
});

describe('sumPoints', () => {
  it('chỉ cộng câu đã chọn', () => {
    const questions = [
      { id: 'q-1', points: 2 },
      { id: 'q-2', points: 3 },
    ];
    expect(sumPoints(questions, ['q-2'])).toBe(3);
    expect(sumPoints(questions, [])).toBe(0);
  });
});
```

- [ ] **Step 2: Chạy đỏ, viết `exam-form.ts`, sửa `ExamCreateForm.tsx`, chạy xanh**

Form dựng `ExamDraft` từ `FormData` + `chosen`, gọi `validateExamDraft(draft, questions.length)`, hiển thị `errors.questions` với `id="questions-error"`. `points` dùng `sumPoints`. Thứ tự kiểm cho `questions` theo VR-09: rỗng → trùng → quá 100 → vượt ngân hàng; chỉ trả lỗi đầu tiên.

- [ ] **Step 3: Viết `question-filter.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import type { Question } from '@/features/shared/domain/types';
import { collectTags, filterQuestions, questionStatus } from './question-filter';

const questions: Question[] = [
  { id: 'q-1', prompt: 'Thủ đô của Việt Nam?', type: 'SINGLE', points: 1, tags: ['dia-ly', 'on-tap'], options: [], archived: false },
  { id: 'q-2', prompt: 'Phép cộng 7 + 5?', type: 'SINGLE', points: 1, tags: ['on-tap'], options: [], archived: true },
];

describe('collectTags', () => {
  it('gộp tag duy nhất và sắp xếp', () => {
    expect(collectTags(questions)).toEqual(['dia-ly', 'on-tap']);
  });
});

describe('filterQuestions', () => {
  it('lọc theo tag và trim query', () => {
    expect(filterQuestions(questions, '', 'dia-ly').map((q) => q.id)).toEqual(['q-1']);
    expect(filterQuestions(questions, '  cộng  ', 'all').map((q) => q.id)).toEqual(['q-2']);
  });
  it('query không khớp trả rỗng', () => {
    expect(filterQuestions(questions, 'không có', 'all')).toEqual([]);
  });
});

describe('questionStatus', () => {
  it('archived hoặc đang ẩn đều là Đã lưu trữ', () => {
    expect(questionStatus(questions[0]!, []).label).toBe('Đang dùng');
    expect(questionStatus(questions[1]!, []).label).toBe('Đã lưu trữ');
    expect(questionStatus(questions[0]!, ['q-1']).label).toBe('Đã lưu trữ');
  });
});
```

- [ ] **Step 4: Chạy đỏ, viết `question-filter.ts`, sửa `QuestionBank.tsx`, chạy xanh**

- [ ] **Step 5: Chạy `npm test` và commit**

```powershell
npm test
git add src/features/teacher/lib src/features/teacher/components/ExamCreateForm.tsx src/features/teacher/components/QuestionBank.tsx
git commit -m "refactor(teacher): extract exam validation and question filtering"
```

---

### Task 6: Sửa thống kê kết quả theo từng lượt

**Files:**
- Modify: `src/features/attempts/mocks/results.ts`
- Modify: `src/features/attempts/components/ResultSummary.tsx`
- Modify: `src/app/(student)/attempts/[attemptId]/result/page.tsx`
- Create: `src/features/attempts/mocks/results.test.ts`

**Interfaces:**
- Produces:
  - `type ResultStats = { correct: number; wrong: number; duration: string }`
  - `const mockResultStats: Record<string, ResultStats>`
  - `function getMockResultStats(attemptId: string): ResultStats | undefined`
  - `ResultSummary` nhận thêm prop `stats?: ResultStats`

- [ ] **Step 1: Viết test cho map thống kê**

```ts
import { describe, expect, it } from 'vitest';
import { getMockResultStats, mockResultStats } from './results';

describe('mockResultStats theo lượt', () => {
  it('a-1 giữ số của mockup D3', () => {
    expect(getMockResultStats('a-1')).toEqual({ correct: 8, wrong: 2, duration: '38:12' });
  });
  it('a-2 và a-3 có số riêng, không dùng lại của a-1', () => {
    expect(getMockResultStats('a-2')).toEqual({ correct: 4, wrong: 1, duration: '18:40' });
    expect(getMockResultStats('a-3')).toEqual({ correct: 8, wrong: 1, duration: '52:05' });
    expect(new Set(Object.values(mockResultStats).map((s) => s.duration)).size).toBe(3);
  });
  it('lượt lạ trả undefined', () => {
    expect(getMockResultStats('unknown')).toBeUndefined();
  });
});
```

- [ ] **Step 2: Chạy đỏ, đổi `mockResultStats` thành map, thêm `getMockResultStats`**

Xóa export `mockResultStats.correct/wrong/duration` dạng phẳng; cập nhật mọi consumer (chỉ `ResultSummary`).

- [ ] **Step 3: Sửa `ResultSummary` nhận `stats`**

`const shown = stats ?? { correct: '—', wrong: '—', duration: '—' }` và render `shown.correct`, `shown.wrong`, `shown.duration`. Không đổi nhãn.

- [ ] **Step 4: Truyền `stats` từ trang kết quả**

`<ResultSummary result={result} locked={locked} stats={getMockResultStats(attempt.id)} />`.

- [ ] **Step 5: Chạy `npm test` và commit**

```powershell
npm test
git add src/features/attempts/mocks/results.ts src/features/attempts/mocks/results.test.ts src/features/attempts/components/ResultSummary.tsx "src/app/(student)/attempts/[attemptId]/result/page.tsx"
git commit -m "fix(attempts): show result stats per attempt instead of shared fixture"
```

---

### Task 7: Unit test cho phần còn lại

**Files:**
- Create: `src/features/exams/mocks/teacher-exams.test.ts`
- Create: `src/features/questions/mocks/questions.test.ts`
- Create: `src/features/users/mocks/users.test.ts`
- Create: `src/features/attempts/mocks/attempts.test.ts`
- Create: `src/features/auth/mocks/session.test.ts`
- Create: `scripts/check-language.test.ts`
- Modify: `src/features/exams/mocks/exams.test.ts`
- Modify: `src/constants/roles.test.ts`, `src/constants/statuses.test.ts`
- Modify: `prisma/seed-safety.test.ts`
- Modify: `src/features/shared/components/ui.test.ts`
- Modify: `src/constants/schema.test.ts`

**Interfaces:**
- Consumes: các accessor hiện có, `findDisallowedLetters` từ `scripts/check-language.mjs`.
- Produces: không API mới.

- [ ] **Step 1: Viết test cho bốn module mock**

Ca bắt buộc:
- `teacher-exams`: `getMockTeacherExams()` trả 4; `('empty')` và `('error')` trả `[]`; `getMockExamDetail('e-1')` có 5 `questionIds`; `getMockResultRows('e-1')` có 3 dòng, dòng `EXPIRED` có `score: null`; `getMockResultRows('unknown')` trả `[]`.
- `questions`: `getMockQuestions('empty'|'error')` trả `[]`; `getMockQuestion('q-6')` archived; mọi câu có 2–6 đáp án; `SINGLE` đúng 1 đáp án đúng; `MULTI` ≥ 1; điểm 1–100; 0–5 tag.
- `users`: 4 user; `state=empty|error` trả `[]`; `getMockUser('u-4')` locked; role thuộc `ROLE_OPTIONS`.
- `attempts`: `getMockAttempt('a-1')` và `('e-1')` cùng object; `getMockQuestions(attempt)` 30 câu, câu 9 là `multiple`, câu 7 và 12 không có đáp án; `getMockAttempt('a-2')` status `SUBMITTED`.
- `session`: `mockUser` đúng shape, role `STUDENT`.

- [ ] **Step 2: Viết `scripts/check-language.test.ts` (Review Focus 5)**

```ts
import { describe, expect, it } from 'vitest';
import { findDisallowedLetters } from './check-language.mjs';

// Ký tự lạ dựng từ code point: file này phải sạch theo chính bộ lọc mà nó kiểm tra.
const han = String.fromCodePoint(0x4e2d); // U+4E2D
const cyrillic = String.fromCodePoint(0x416); // U+0416
const mojibakeOfD = String.fromCodePoint(0xc4); // U+00C4: byte UTF-8 cua D doc nham bang CP1252

describe('findDisallowedLetters', () => {
  it('chấp nhận tiếng Việt có dấu và ASCII', () => {
    expect(findDisallowedLetters('Đề thi trắc nghiệm 2026')).toEqual([]);
  });
  it('bắt chữ Hán và chữ Cyrillic', () => {
    expect(findDisallowedLetters(`Đề ${han}`)).toEqual([han]);
    expect(findDisallowedLetters(`Đề ${cyrillic}`)).toEqual([cyrillic]);
  });
  it('bắt mojibake nhưng cho qua chữ có dấu hợp lệ', () => {
    expect(findDisallowedLetters(`Đề ${mojibakeOfD}`)).toEqual([mojibakeOfD]);
    // U+00C3 và U+00A9 đều không bị bắt: U+00C3 là chữ hoa của ã (chữ Việt),
    // U+00A9 không phải chữ cái nên regex \p{L} bỏ qua.
    const aTilde = String.fromCodePoint(0xc3);
    const copyright = String.fromCodePoint(0xa9);
    expect(findDisallowedLetters(`Đề ${aTilde}${copyright}`)).toEqual([]);
  });
  it('trả theo thứ tự xuất hiện và không trùng', () => {
    expect(findDisallowedLetters(`${han} ${cyrillic} ${han}`)).toEqual([han, cyrillic]);
  });
});
```

- [ ] **Step 3: Mở rộng test cũ**

- `roles.test.ts`: `getRoleLabel` cho cả ba role; `isRole(123)` và `isRole({})` false; `ROLE_OPTIONS` đúng thứ tự.
- `statuses.test.ts`: `getExamStatusConfig(false)` = `{ label: 'Đã đóng', tone: 'neutral' }`; `getQuestionStatusConfig(true)` = `{ label: 'Đã lưu trữ', tone: 'warning' }`; guard với `123`, `{}`.
- `seed-safety.test.ts`: `http://...` bị chặn; `postgresql://...@[::1]:5432/exam_dev` bị chặn; `LOCALHOST` viết hoa được phép; `exam_dev/` (path có dấu `/` cuối) bị chặn vì tên database không khớp.
- `exams.test.ts`: `getMockExam('e-1')` trả object có `title: 'Kiểm tra giữa kỳ'` và `questionCount: 30`; `getMockExams()` trả 4 đề. Không khẳng định tham chiếu tới mảng nội bộ: `getMockExams()` hiện trả thẳng mảng của module, đó là rủi ro đã biết (ghi vào `HANDOVER.md`), không sửa trong PR này và không viết test khóa hành vi đó.
- `ui.test.ts`: thay `toHaveLength(10)` bằng danh sách export bắt buộc (`primaryButton`, `primaryButtonWide`, `secondaryButton`, `navLink`, `link`, `cell`, `control`, `field`, `hint`, `pageTitle`) và "mọi export là chuỗi".
- `schema.test.ts`: thêm mảng 12 tên model kỳ vọng và so sánh với `schema.match(/^model (\w+)/gm)`.

- [ ] **Step 4: Chạy test, sửa nếu đỏ, commit**

```powershell
npm test
git add src/features/exams/mocks src/features/questions/mocks src/features/users/mocks src/features/attempts/mocks src/features/auth/mocks scripts/check-language.test.ts src/constants src/features/shared/components/ui.test.ts prisma/seed-safety.test.ts
git commit -m "test: cover mocks, constants and language guard"
```

---

### Task 8: Hạ tầng test component + `Timer`

**Files:**
- Modify: `package.json`, `package-lock.json`, `vitest.config.ts`
- Create: `src/test/setup-dom.ts`
- Create: `src/test/navigation-mock.ts`
- Create: `src/features/attempts/components/Timer.test.tsx`

**Interfaces:**
- Produces:
  - `src/test/setup-dom.ts`: đăng ký `@testing-library/jest-dom/vitest` và `cleanup` sau mỗi test.
  - `src/test/navigation-mock.ts`: `export const nav = { pathname: '/exams', search: '', push: vi.fn(), refresh: vi.fn(), notFound: vi.fn() }` và `export function resetNav()`.

- [ ] **Step 1: Cài devDependencies**

```powershell
npm install --save-dev jsdom @testing-library/react @testing-library/user-event @testing-library/jest-dom
```

Expected: `package.json` có 4 devDependencies mới, lockfile cập nhật.

- [ ] **Step 2: Sửa `vitest.config.ts`**

Include thành `['src/**/*.test.ts', 'src/**/*.test.tsx', 'prisma/**/*.test.ts', 'scripts/**/*.test.ts']`; thêm `setupFiles: ['src/test/setup-dom.ts']`; giữ `environment: 'node'`.

Bốn pattern là bắt buộc: `scripts/check-language.test.ts` không nằm dưới `src/` hay `prisma/` nên sẽ không được chạy nếu thiếu pattern thứ tư.

- [ ] **Step 3: Viết `setup-dom.ts` và `navigation-mock.ts`**

`setup-dom.ts` import `@testing-library/jest-dom/vitest`, và trong `afterEach` chỉ gọi `cleanup()` khi `typeof document !== 'undefined'` (file này chạy cho cả test node, nơi không có DOM). `navigation-mock.ts` giữ state cho mock `next/navigation`; reset trong `afterEach`.

- [ ] **Step 4: Viết `Timer.test.tsx` (jsdom, fake timer)**

```tsx
// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Timer } from './Timer';

describe('Timer', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('đếm ngược mỗi giây và dừng ở 0', () => {
    render(<Timer expiresAt="2026-11-27T08:00:02.000Z" serverNow="2026-11-27T08:00:00.000Z" />);
    expect(screen.getByRole('timer')).toHaveTextContent('00:00:02');
    act(() => vi.advanceTimersByTime(2000));
    expect(screen.getByRole('timer')).toHaveTextContent('00:00:00');
    act(() => vi.advanceTimersByTime(5000));
    expect(screen.getByRole('timer')).toHaveTextContent('00:00:00');
  });

  it('công bố mốc 5 phút và 1 phút qua role status', () => {
    render(<Timer expiresAt="2026-11-27T08:05:00.000Z" serverNow="2026-11-27T08:00:00.000Z" />);
    expect(screen.getByRole('status')).toHaveTextContent('Còn 5 phút');
  });

  it('state near bắt đầu ở 5 phút', () => {
    render(<Timer expiresAt="2026-11-27T08:42:13.000Z" serverNow="2026-11-27T08:00:00.000Z" state="near" />);
    expect(screen.getByRole('timer')).toHaveTextContent('00:05:00');
  });
});
```

- [ ] **Step 5: Chạy test, sửa cấu hình nếu cần, commit**

```powershell
npx vitest run src/features/attempts/components/Timer.test.tsx
git add package.json package-lock.json vitest.config.ts src/test src/features/attempts/components/Timer.test.tsx
git commit -m "test(ui): add jsdom setup and cover Timer"
```

---

### Task 9: Component test cho `AttemptView` và dialog

**Files:**
- Create: `src/features/attempts/components/AttemptView.test.tsx`
- Create: `src/features/attempts/components/ModalDialog.test.tsx`
- Create: `src/features/attempts/components/SubmitDialog.test.tsx`

**Interfaces:**
- Consumes: `nav` mock từ Task 8; `AttemptView` props `{ attemptId: string; view: string }`.

- [ ] **Step 1: Viết `AttemptView.test.tsx`**

Ca bắt buộc (mock `next/navigation` bằng `nav`, `notFound` là `nav.notFound`). **Lưu ý dữ liệu mock**: `attempt.currentQuestionIndex` là `2` nên màn hình mở ở **Câu 3**, và `flagged` khởi tạo `[4]` nên **Câu 5** đã đánh dấu.
- chọn một radio ở Câu 3: đáp án cũ mất, đáp án mới `checked`;
- bấm navigator "Câu 9" (`multiple`): tick hai đáp án, bỏ một;
- `view="offline"`: sau khi chọn, `role=status` có "Chưa lưu"; bấm "Thử lại" → "Đã lưu";
- mở "Nộp bài": dialog hiện `Bạn còn 2 câu chưa trả lời.` và `Câu chưa trả lời: Câu 7, Câu 12`;
- "Câu trước" disabled khi đang ở Câu 1 (bấm navigator "Câu 1"), "Câu sau" disabled khi ở Câu 30;
- bấm "Cần xem lại" ở Câu 3 → `aria-pressed=true`; bấm navigator "Câu 5" → nút đã `aria-pressed=true` và nhãn có `đã đánh dấu`;
- `view="expired"`: có `alertdialog`, bấm "Xem kết quả" gọi `nav.push('/attempts/a-1/result')`.

- [ ] **Step 2: Viết `ModalDialog.test.tsx`**

Ca bắt buộc: focus phần tử đầu sau khi mount; `Tab` từ cuối quay về đầu; `Shift+Tab` từ đầu về cuối; `Escape` gọi `onDismiss`; unmount trả focus về nút mở.

- [ ] **Step 3: Viết `SubmitDialog.test.tsx`**

Ca bắt buộc: hiện số câu chưa trả lời; danh sách rỗng thì không render dòng "Câu chưa trả lời"; "Làm tiếp" gọi `onCancel`, "Nộp bài" gọi `onSubmit`; câu chứa `role=alert` có luật K7.

- [ ] **Step 4: Chạy test và commit**

```powershell
npx vitest run src/features/attempts/components
git add src/features/attempts/components/AttemptView.test.tsx src/features/attempts/components/ModalDialog.test.tsx src/features/attempts/components/SubmitDialog.test.tsx
git commit -m "test(attempts): cover answer selection, submit dialog and modal focus"
```

---

### Task 10: Component test cho `AppShell` và `UsersTable`

**Files:**
- Create: `src/features/shared/components/AppShell.test.tsx`
- Create: `src/features/admin/components/UsersTable.test.tsx`

**Interfaces:**
- Consumes: `nav` mock; `AppShell` props `{ title, role, navItems, navLabel, children }`.

- [ ] **Step 1: Viết `AppShell.test.tsx`**

Ca bắt buộc: bấm "Mở điều hướng" → aside có `role=dialog`, `aria-modal=true`, focus link đầu; `Escape` đóng, focus về nút mở; mock `matchMedia` bắn `matches=true` → drawer đóng; `nav.pathname='/teacher/exams'`, `nav.search='mode=create'` → chỉ link "Tạo đề thi" có `aria-current="page"`.

- [ ] **Step 2: Viết `UsersTable.test.tsx`**

Ca bắt buộc: bấm "Khóa" → badge "Đã khóa" + toast `Đã khóa tài khoản giao.vien`; bấm lại "Mở khóa" → badge "Đang dùng"; tạo tài khoản mới (điền tên, username, chọn vai trò) → dòng mới xuất hiện, toast, form đóng; `view="empty"` → "Chưa có người dùng" và không có bảng.

- [ ] **Step 3: Chạy test và commit**

```powershell
npx vitest run src/features/shared/components/AppShell.test.tsx src/features/admin/components/UsersTable.test.tsx
git add src/features/shared/components/AppShell.test.tsx src/features/admin/components/UsersTable.test.tsx
git commit -m "test(admin): cover shell drawer and user account actions"
```

---

### Task 11: Component test cho `QuestionBank` và `ExamCreateForm`

**Files:**
- Create: `src/features/teacher/components/QuestionBank.test.tsx`
- Create: `src/features/teacher/components/ExamCreateForm.test.tsx`

**Interfaces:**
- Consumes: `getMockQuestions()`; component props hiện có.

- [ ] **Step 1: Viết `QuestionBank.test.tsx`**

Ca bắt buộc: gõ "cộng" → chỉ còn câu 3; chọn tag `dia-ly` → chỉ còn câu 1 và 2; bấm "Lưu trữ" câu 1 → badge "Đã lưu trữ" và toast `Đã lưu trữ q-1`; `view="empty"` → "Chưa có câu hỏi".

- [ ] **Step 2: Viết `ExamCreateForm.test.tsx`**

Ca bắt buộc: submit rỗng → alert "Tên đề thi là bắt buộc."; nhập tên, thời lượng 0 → alert thời lượng; 11 lượt → alert lượt; thiếu giờ → alert giờ; `closesAt <= opensAt` → alert "Thời gian đóng"; chọn 2 câu → `Đã chọn 2/6 câu · Tổng 2 điểm`; submit hợp lệ → `Đã tạo đề thi (mô phỏng)`; submit không chọn câu → alert "Cần chọn ít nhất 1 câu hỏi."

- [ ] **Step 3: Chạy test và commit**

```powershell
npx vitest run src/features/teacher/components
git add src/features/teacher/components/QuestionBank.test.tsx src/features/teacher/components/ExamCreateForm.test.tsx
git commit -m "test(teacher): cover question bank filters and exam form validation"
```

---

### Task 12: Test tĩnh cho 15 component còn lại

**Files:**
- Create: `src/features/shared/components/primitives.test.ts` (DataTable, ExamCard, QuestionNavigator, QuestionOptions)
- Create: `src/features/shared/components/result-views.test.ts` (ResultTable, ResultSummary, LockedResultScreen)
- Create: `src/features/shared/components/chrome.test.ts` (StudentHeader, RoleSwitch, AdminShell, TeacherShell)
- Create: `src/features/teacher/components/teacher-views.test.ts` (ExamTable, QuestionDetail)
- Create: `src/features/attempts/components/attempt-chrome.test.ts` (AttemptHeader)

**Interfaces:**
- Consumes: `renderToStaticMarkup` từ `react-dom/server`, `createElement`.

- [ ] **Step 1: Viết test cho `DataTable`**

Ca bắt buộc: `view='default'` render `thead th` đúng số heading và một `tbody tr` mỗi row, `ul > li` cùng số; `view='empty'` render `role=status` với `emptyMessage` và không có bảng; `view='error'` render `role=alert`; `children` chỉ render ở default.

- [ ] **Step 2: Viết test cho `ExamCard`**

Ca bắt buộc: đề mở còn lượt → có nút "Làm bài", không có "Xem kết quả"; đề đã dùng hết lượt → có "Xem kết quả" enabled khi `hasResult`, disabled khi không; đề đóng → badge "Đề đã đóng"; luôn có câu luật K7.

- [ ] **Step 3: Viết test cho navigator và options**

`QuestionNavigator`: 30 nút, `aria-label` đúng "đang làm"/"đã trả lời"/"chưa trả lời"/"đã đánh dấu"; `QuestionOptions`: câu `single` render `input[type=radio]`, `multiple` render `checkbox`, đáp án đã chọn có `checked`, câu nhiều đáp án hiện "Chọn nhiều đáp án, đúng hết mới có điểm".

- [ ] **Step 4: Viết test cho ba màn kết quả**

`ResultTable`: một `tr` mỗi breakdown, "Đúng"/"Sai" theo `correct`. `ResultSummary`: hiện `score/maxScore`, thống kê truyền vào, nút "Xem lại bài làm" disabled. Chỉ test nhánh `locked={false}`: trang kết quả không bao giờ truyền `locked={true}` cho `ResultSummary` (nhánh `state=locked` render `LockedResultScreen`), nên test nhánh đó sẽ khóa code chết. Ghi nhận prop `locked` hiện không dùng được vào `HANDOVER.md`, không sửa trong PR. `LockedResultScreen`: tiêu đề, điểm, `revealAtLabel`, không render bảng chi tiết, nút xem lại disabled.

- [ ] **Step 5: Viết test cho chrome và hai view giáo viên**

`StudentHeader`: một `h1`, tên mock, "Kết quả" disabled, `showBack` thêm "Quay lại". `RoleSwitch`: 3 nút, đúng một `aria-current="page"`. `AdminShell` (import từ `@/features/admin/components/AdminShell`) và `TeacherShell` (từ `@/features/teacher/components/TeacherShell`): render children, `navLabel` đúng ("Điều hướng quản trị" / "Điều hướng giáo viên"). `ExamTable`: 5 cột, link tới `/teacher/exams/e-1`, badge trạng thái; `view='empty'` → "Chưa có đề thi". `QuestionDetail`: đáp án đúng có "✓ Đáp án đúng", `input` disabled, badge trạng thái.

Vì `chrome.test.ts` render `RoleSwitch`, `AdminShell`, `TeacherShell` mà các component này gọi `useRouter`/`usePathname`/`useSearchParams`, file phải `vi.mock('next/navigation', ...)` ở đầu, dùng `nav` từ `src/test/navigation-mock.ts`. Nếu `next/link` ném lỗi ngoài router context khi render tĩnh, thêm `src/test/link-mock.ts` trả về `<a>` và `vi.mock('next/link', ...)`; không chuyển sang snapshot.

- [ ] **Step 6: Viết test cho `AttemptHeader`**

Ca bắt buộc: tiêu đề lấy từ `getMockExam(attempt.examId)`, `saved=false` → "Chưa lưu", nút "Nộp bài" gọi callback, nút "Mở danh sách câu" gọi callback.

- [ ] **Step 7: Chạy test và commit**

```powershell
npm test
git add src/features/shared/components/*.test.ts src/features/teacher/components/teacher-views.test.ts src/features/attempts/components/attempt-chrome.test.ts
git commit -m "test(ui): cover remaining presentational components"
```

---

### Task 13: Hạ tầng integration + ràng buộc schema

**Files:**
- Create: `src/test/integration-db.ts`
- Create: `prisma/schema.integration.test.ts`

**Interfaces:**
- Produces:
  - `function resolveTestDatabaseUrl(): string | null` — trả URL khi trỏ `exam_test`; `null` khi thiếu/sai trên máy dev; throw khi `CI`.
  - `function createTestPrisma(url: string): PrismaClient`
  - `async function resetDatabase(prisma: PrismaClient): Promise<void>`

- [ ] **Step 1: Viết `integration-db.ts`**

Dùng `URL` để đọc `pathname`; chỉ chấp nhận `/exam_test`. `resetDatabase` xóa theo thứ tự: `attemptAnswer`, `attemptOption`, `attemptQuestion`, `attempt`, `examQuestion`, `exam`, `questionTag`, `questionOption`, `question`, `tag`, `loginAttempt`, `user`.

- [ ] **Step 2: Viết `schema.integration.test.ts`**

Ca bắt buộc (mỗi ca tạo dữ liệu tối thiểu trong `beforeEach`):
- trùng `@@unique([examId, studentId, attemptNumber])` → reject;
- trùng `@@unique([examId, sortOrder])` → reject;
- `upsert` hai lần cùng `(attemptId, attemptQuestionId)` → 1 hàng, `selectedOptionIds` là giá trị lần hai;
- xóa `Attempt` → `attemptQuestion`, `attemptOption`, `attemptAnswer` còn 0;
- xóa `Question` đang được `ExamQuestion` dùng → reject (Restrict);
- K5: tạo `AttemptQuestion` + `AttemptOption` từ `Question`/`QuestionOption`, sửa `text`/`isCorrect` nguồn, khẳng định bản chụp không đổi và `scoreAttempt` trên bản chụp vẫn cho điểm cũ.

- [ ] **Step 3: Chạy integration (Review Focus 4)**

```powershell
$env:DATABASE_URL='postgresql://postgres:postgres@localhost:5432/exam_test'; npx vitest run prisma/schema.integration.test.ts; Remove-Item Env:DATABASE_URL
```

Expected: PASS, không skip. Nếu database chưa migrate: `npx prisma migrate deploy` với cùng URL.

- [ ] **Step 4: Chạy `npm test` trên máy dev (không có URL) để xác nhận skip rõ ràng**

Run: `npm test`
Expected: PASS; integration suite báo skip với lý do thiếu `exam_test`, không fail.

- [ ] **Step 5: Commit**

```powershell
git add src/test/integration-db.ts prisma/schema.integration.test.ts
git commit -m "test(db): cover schema constraints and snapshot immutability"
```

---

### Task 14: Seed + health integration + CI PostgreSQL

**Files:**
- Create: `prisma/seed.integration.test.ts`
- Create: `src/app/api/health/route.integration.test.ts`
- Modify: `.github/workflows/ci.yml`

**Interfaces:**
- Consumes: `resolveTestDatabaseUrl`, `createTestPrisma`, `resetDatabase` từ Task 13.

- [ ] **Step 1: Viết `seed.integration.test.ts`**

Chạy `npx tsx prisma/seed.ts` hai lần bằng `spawnSync` với `env.DATABASE_URL` là `exam_test`; đếm `user`, `question`, `exam`, `attempt`, `attemptAnswer` sau mỗi lần; hai lần bằng nhau; lần hai không tạo bản ghi trùng. Không chạy seed nếu `resolveTestDatabaseUrl()` trả `null`.

- [ ] **Step 2: Viết `route.integration.test.ts`**

Mock `server-only`; trước mỗi ca xóa `globalThis.prisma` để `getPrisma` tạo lại. Ca 1: URL `exam_test` thật → `GET()` trả 200 `{ status: 'ok', db: 'up' }`. Ca 2: URL cổng đóng `postgresql://postgres:postgres@127.0.0.1:5999/exam_test` → 503 `{ status: 'error', db: 'down' }`, `console.error` được gọi với `'Health check database failure:'`.

- [ ] **Step 3: Thêm service PostgreSQL vào job `test`**

```yaml
    services:
      postgres:
        image: postgres:17
        env:
          POSTGRES_USER: postgres
          POSTGRES_PASSWORD: postgres
          POSTGRES_DB: exam_test
        ports:
          - 5432:5432
        options: >-
          --health-cmd "pg_isready -U postgres"
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
```

Thêm env `DATABASE_URL: postgresql://postgres:postgres@localhost:5432/exam_test?schema=public` cho bước generate, thêm bước `npm run db:migrate:deploy` trước `npm test`.

- [ ] **Step 4: Chạy integration và commit**

```powershell
$env:DATABASE_URL='postgresql://postgres:postgres@localhost:5432/exam_test'; npx vitest run prisma/seed.integration.test.ts "src/app/api/health/route.integration.test.ts"; Remove-Item Env:DATABASE_URL
git add prisma/seed.integration.test.ts "src/app/api/health/route.integration.test.ts" .github/workflows/ci.yml
git commit -m "test(db): cover seed idempotency and health check, run integration in CI"
```

---

### Task 15: Workflow học viên + K1 + edge states

**Files:**
- Create: `e2e/student-journey.spec.ts`
- Create: `e2e/student-edge-states.spec.ts`
- Create: `e2e/k1-answer-leak.spec.ts`
- Modify: `playwright.config.ts`

**Interfaces:**
- Consumes: production build tại `.next`; baseURL `http://127.0.0.1:3100`.

- [ ] **Step 1: Sửa `playwright.config.ts` báo lỗi rõ khi thiếu build**

`import { existsSync } from 'node:fs'`; nếu không có `.next/BUILD_ID` thì `throw new Error('Chạy `npm run build` trước `npm run test:e2e`.')`.

- [ ] **Step 2: Viết `student-journey.spec.ts`**

Luồng: `/login` → điền Email và Mật khẩu bất kỳ → "Đăng nhập" → URL `/exams` → "Làm bài" của đề đầu (e-1) → URL `/attempts/e-1`, màn hình mở ở **Câu 3** → chọn đáp án ở Câu 3 và Câu 4 → "Nộp bài" → dialog hiện `Bạn còn 2 câu chưa trả lời.` và `Câu 7, Câu 12` → "Nộp bài" trong dialog → URL `/attempts/a-1/result` (attempt id là `a-1`, không phải `e-1`) → thấy `8/10` và bảng chi tiết 5 dòng.

- [ ] **Step 3: Viết `student-edge-states.spec.ts`**

Ca bắt buộc:
- `?state=offline`: banner `Không có kết nối`, chọn đáp án → `Chưa lưu`, bấm "Thử lại" → `Đã lưu`.
- `?state=near`: badge "Sắp hết giờ" và đồng hồ bắt đầu `00:05:00`.
- `?state=expired`: `alertdialog` "Hết giờ làm bài"; bấm "Xem kết quả" → URL kết quả.
- `test.fixme('đáp án bị khóa sau dialog hết giờ', ...)` với comment `K2 chưa có; xem HANDOVER`.
- `test.fixme('đáp án còn sau reload khi offline', ...)` với comment `K4 chưa có; xem HANDOVER`.

- [ ] **Step 4: Viết `k1-answer-leak.spec.ts`**

Gom response: `page.on('response', ...)` lấy text khi `content-type` là html/json/js; mở `/attempts/a-1` và `/attempts/a-1/result`; khẳng định toàn bộ HTML + response không chứa `isCorrect`, `correctOptionIds`, `correctAnswer`, `awardedPoints`. **Không** dùng chuỗi `đáp án đúng` làm dấu hiệu rò rỉ: prompt mock có sẵn câu "chọn đáp án đúng cho nhận định sau" nên chuỗi đó xuất hiện hợp lệ trong HTML. Comment ghi rõ giới hạn mock.

- [ ] **Step 5: Chạy workflow (cần build)**

```powershell
npm run build
npx playwright test e2e/student-journey.spec.ts e2e/student-edge-states.spec.ts e2e/k1-answer-leak.spec.ts --project=chromium
```

Expected: PASS (hai ca `fixme` được báo skipped, không fail).

- [ ] **Step 6: Commit**

```powershell
git add playwright.config.ts e2e/student-journey.spec.ts e2e/student-edge-states.spec.ts e2e/k1-answer-leak.spec.ts
git commit -m "test(e2e): cover student journey, edge states and answer leak scan"
```

---

### Task 16: Workflow giáo viên, admin, 404 và bàn phím

**Files:**
- Create: `e2e/teacher-journey.spec.ts`
- Create: `e2e/admin-journey.spec.ts`
- Create: `e2e/not-found.spec.ts`
- Create: `e2e/keyboard.spec.ts`

- [ ] **Step 1: Viết `teacher-journey.spec.ts`**

Ca bắt buộc: tìm "cộng" trong ngân hàng câu hỏi → còn 1 dòng; lọc tag `dia-ly`; lưu trữ một câu → badge "Đã lưu trữ"; mở `?mode=create`, chọn 1 câu, nhập tên/giờ hợp lệ → `Đã tạo đề thi (mô phỏng): 1 câu, 1 điểm.`; mở chi tiết `e-1` → 5 câu; mở kết quả `e-1` → 3 dòng, dòng `Quá hạn` có "Chưa có".

- [ ] **Step 2: Viết `admin-journey.spec.ts`**

Ca bắt buộc: tạo tài khoản (tên, username, vai trò Giáo viên) → dòng mới + toast; khóa tài khoản `giao.vien` → badge "Đã khóa"; mở chi tiết `u-3` → username `hoc.vien`; mở `u-999` → trang 404 chung.

- [ ] **Step 3: Viết `not-found.spec.ts` (Review Focus 3)**

Với `['/attempts/unknown', '/teacher/exams/unknown', '/teacher/questions/unknown', '/admin/users/unknown']`: status 404, cùng heading "Không tìm thấy trang", body không chứa "giáo viên", "quản trị", "quyền".

- [ ] **Step 4: Viết `keyboard.spec.ts`**

Chỉ dùng `Tab`/`Space`/`Enter`: mở `/attempts/a-1`, tab tới radio câu 1, chọn bằng `Space`, tab tới "Nộp bài", mở dialog bằng `Enter`, xác nhận, tới trang kết quả.

- [ ] **Step 5: Chạy và commit**

```powershell
npx playwright test e2e/teacher-journey.spec.ts e2e/admin-journey.spec.ts e2e/not-found.spec.ts e2e/keyboard.spec.ts
git add e2e/teacher-journey.spec.ts e2e/admin-journey.spec.ts e2e/not-found.spec.ts e2e/keyboard.spec.ts
git commit -m "test(e2e): cover teacher, admin, 404 and keyboard workflows"
```

---

### Task 17: Tài liệu, kiểm chứng đầy đủ và PR

**Files:**
- Modify: `docs/HANDOVER.md`
- Modify: `AI_LOG.md`
- Create: `docs/reviews/2026-12-02-superpowers.md` (nếu có phát hiện khi tự review)

- [ ] **Step 1: Cập nhật `HANDOVER.md`**

Mục "Test tối thiểu" thay bằng bảng ba tầng (unit / component / integration / workflow) kèm số file và lệnh chạy. Thêm mục tồn đọng: K2, K4, K1 chỉ ở mức mock, K8 chưa có action. Không chép số hiệu năng.

- [ ] **Step 2: Thêm entry `AI_LOG.md`**

Format hiện có: prompt nguyên văn, đã tự kiểm chứng gì (kèm output), "AI sai ở đâu" với ví dụ cụ thể (đã từng khẳng định có bug 0-based/1-based trong `AttemptView`; reviewer chỉ ra sai; đã sửa thiết kế), hạn chế (K2/K4/K8 chưa kiểm được). Prepend entry, giữ `##` header cũ ngay dưới `---`.

- [ ] **Step 3: Chạy toàn bộ check từ trạng thái sạch**

```powershell
Remove-Item -Recurse -Force .next -ErrorAction SilentlyContinue
npm ci
npm run db:generate
```

Sau đó chạy từng lệnh và lưu output bằng Node:

```powershell
node -e "const{spawnSync}=require('child_process');const{writeFileSync}=require('fs');const cmds=['lint','typecheck','test','format:check','check:language','build'];let out='';for(const c of cmds){const r=spawnSync('npm',['run',c],{encoding:'utf8',shell:true,env:{...process.env,NO_COLOR:'1'}});out+='\n===== npm run '+c+' =====\n'+(r.stdout||'')+(r.stderr||'')+'\nEXIT='+r.status+'\n';}writeFileSync('test-results/checks.log',out);console.log(out)"
```

Expected: mọi `EXIT=0`. Nếu `EXIT!=0`, sửa và chạy lại; không mở PR.

Chạy thêm một lần `npm test` với database test thật để PR có bằng chứng K3/K5 không bị skip:

```powershell
node -e "const{spawnSync}=require('child_process');const{appendFileSync}=require('fs');const r=spawnSync('npx',['vitest','run'],{encoding:'utf8',shell:true,env:{...process.env,NO_COLOR:'1',DATABASE_URL:'postgresql://postgres:postgres@localhost:5432/exam_test'}});const out='\n===== npm test (DATABASE_URL=exam_test) =====\n'+(r.stdout||'')+(r.stderr||'')+'\nEXIT='+r.status+'\n';appendFileSync('test-results/checks.log',out);console.log(out)"
```

Expected: PASS; các suite integration chạy thật, không báo skip.

- [ ] **Step 4: Chạy E2E trên build vừa tạo**

```powershell
node -e "const{spawnSync}=require('child_process');const{appendFileSync}=require('fs');const r=spawnSync('npm',['run','test:e2e'],{encoding:'utf8',shell:true,env:{...process.env,NO_COLOR:'1'}});const out='\n===== npm run test:e2e =====\n'+(r.stdout||'')+(r.stderr||'')+'\nEXIT='+r.status+'\n';appendFileSync('test-results/checks.log',out);console.log(out)"
```

Expected: PASS; hai ca `fixme` là skipped.

- [ ] **Step 5: Commit tài liệu**

```powershell
git add docs/HANDOVER.md AI_LOG.md docs/reviews/2026-12-02-superpowers.md
git commit -m "docs: record test coverage and remaining K2/K4/K8 gaps"
```

- [ ] **Step 6: Mở PR với output đầy đủ**

Dùng `gh pr create` với tiêu đề Conventional Commits và body chứa nguyên văn `test-results/checks.log`. Không tóm tắt thay output. Trả link PR cho chủ dự án.

---

## Ghi chú kiểm chứng trước khi thực thi

Kế hoạch được đối chiếu lại với code thật ngày 2026-12-02; các chỗ sau đã sửa so với bản nháp:

| Điểm | Bằng chứng trong code | Ảnh hưởng |
|---|---|---|
| `AttemptView` mở ở Câu 3, không phải Câu 1 | `src/features/attempts/mocks/attempts.ts:42` đặt `currentQuestionIndex: 2`; `flagged` khởi tạo `[4]` tại `AttemptView.tsx:28` | Task 9 và Task 15 phải chọn đáp án ở Câu 3/4; navigator mới tới được Câu 1 và Câu 30 |
| `getMockResult` chỉ alias `e-2`, `e-3` | `src/features/attempts/mocks/results.ts:89` | Bỏ khẳng định alias `e-1`; trang kết quả dùng `attempt.id` |
| `getMockExams()` trả mảng nội bộ | `src/features/exams/mocks/exams.ts:54-56` | Không viết test khóa tham chiếu; ghi rủi ro vào `HANDOVER.md` |
| `findDisallowedLetters` dùng `\p{L}` và `ALLOWED_LETTERS` có `ã`/`Ã` | `scripts/check-language.mjs:6-16`; đã chạy thật: `'Đề Ã©'` trả `[]`, `'Ä'` (U+00C4) trả `['Ä']` | Ca mojibake dùng `Ä`, không dùng `Ã©`; ký tự lạ trong test dựng bằng `String.fromCodePoint` để file test tự nó cũng sạch |
| `scripts/**` không nằm trong include của Vitest | `vitest.config.ts:9` | Phải thêm pattern thứ tư, nếu không test ngôn ngữ không chạy |
| VR-09 là 1–100 câu, không trùng, không vượt ngân hàng; FR-10 từ chối đề không có câu | `docs/REQUIREMENTS.md:46,155` | Thêm kiểm 1–100 và trùng câu là đúng yêu cầu, không phải bịa luật |
| `ResultSummary` nhận `locked` nhưng trang không truyền `true` | `src/app/(student)/attempts/[attemptId]/result/page.tsx:33-41` | Chỉ test nhánh reachable; ghi prop chết vào `HANDOVER.md` |
| `AdminShell` nằm ở `src/features/admin/components/`, `TeacherShell` ở `src/features/teacher/components/` | hai file tương ứng | Sửa đường dẫn import trong Task 12 |
| PowerShell `>` ghi UTF-16 | `AGENTS.md` mục 1.6 | Task 1 dùng `node -e` + `fs.writeFileSync` |
| Seed idempotent bằng `upsert` với id cố định | `prisma/seed.ts:23-286` | Test chạy seed hai lần là hợp lệ |
| Ràng buộc DB đã tồn tại | `prisma/schema.prisma:128-129,152,173,187,193,200` và `onDelete` tại 125-126,147-148,168-169,185,197-198 | K3/K5 là characterization test, không có commit đỏ |
| Job `test` của CI không có PostgreSQL | `.github/workflows/ci.yml:37-55` | Task 14 thêm service và bước migrate |

## Self-Review

- **Spec coverage:** 6.1 → Task 1, 2, 17; 6.2 → Task 2–5; 6.3 → Task 7; 6.4 → Task 8–12; 6.5 → Task 13, 14; 6.6 → Task 15, 16; 6.7 → Task 4 (format), Task 6 (stats); 6.8 → Task 15; 6.9 → Task 17.
- **Step scan:** mỗi step có một hành động và kết quả kiểm được; không có "handle edge cases" hay "write tests for the above".
- **Type consistency:** `ScoreQuestion`/`ScoreResult`, `ResultStats`, `ExamDraft`/`ExamFormErrors`, `NavItem`, `SelectionMode` được định nghĩa ở task sở hữu và dùng lại đúng tên.
- **Review Focus:** 1 → Task 2, 3; 2 → Task 3; 3 → Task 4, 16; 4 → Task 13, 14; 5 → Task 7, 11.
- **Proportion:** kế hoạch dài hơn spec vì có 17 task và lệnh kiểm chứng; không chép thân hàm, chỉ giữ chữ ký, quy tắc và assertion.
