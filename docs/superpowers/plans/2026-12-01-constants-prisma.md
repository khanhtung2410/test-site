# Constants dùng chung + Prisma 7 + PostgreSQL — Kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Đưa nhãn vai trò/trạng thái về một nguồn duy nhất trong `src/constants/`, và dựng nền tảng dữ liệu Prisma 7 + PostgreSQL 16+ (schema, migration, ba database local, seed demo, health check) trong PR constants và Prisma thay thế phần tương ứng của PR #21. Review và plan nằm cùng PR với implementation.

**Architecture:** Constants là module thuần TypeScript, không phụ thuộc React hay Prisma; UI đọc label/tone từ đó. Prisma dùng generator `prisma-client` (phát sinh TypeScript vào `src/generated/prisma`, gitignore), driver adapter `@prisma/adapter-pg`, URL đọc từ `prisma.config.ts`. Một client singleton trong `src/features/shared/db.ts` được dùng bởi Route Handler `/api/health`; chưa trang nào đọc DB.

**Tech Stack:** Next.js 16.4.6 (Turbopack, `cacheComponents: true`), React 19, TypeScript 5 strict, Vitest 5, Prisma 7.10.1, `@prisma/adapter-pg`, PostgreSQL 17.6 local (tài liệu ghi 16+), `tsx`, `bcryptjs`, `dotenv`.

**Spec:** `docs/superpowers/specs/2026-12-01-prisma-constants-design.md`

## Global Constraints

- Prisma `7.10.1`, `@prisma/client` `7.10.1`, `@prisma/adapter-pg` `7.10.1`; không nâng lên 8.x.
- Repo giữ CommonJS: **không** thêm `"type": "module"` vào `package.json` trừ khi bằng chứng chạy thật buộc phải đổi (phương án B2 trong spec §5), và khi đó ghi lại output.
- Database riêng: `exam_dev`, `exam_test`, `exam_e2e`. Tuyệt đối không `prisma migrate reset`, không `--force-reset`.
- Chỉ chữ Việt/Anh trong mọi nội dung commit; `npm run check:language` phải sạch.
- Mọi kết luận cần output đầy đủ kèm `EXIT=`; thu output bằng Node `spawnSync` với `encoding: 'utf8'`, không dùng chuyển hướng của PowerShell.
- Không in `DATABASE_URL`, mật khẩu hay `AUTH_SECRET` ra log, tài liệu, PR.
- Không dùng `npm audit fix --force`; giữ Prisma `7.10.1` và override `effect` của `@prisma/config` lên `3.22.1`, kiểm chứng bằng Prisma generation và npm audit.
- Không import Prisma trong file có `"use client"`; không trả object Prisma qua ranh giới server/client.
- Nhãn đang được E2E khẳng định phải giữ nguyên từng ký tự: `Đang dùng`, `Đã khóa`, `Đã lưu trữ`, `Đang mở`, `Đã đóng`, `Đã nộp`, `Quá hạn`.
- Ngoại lệ chữ đã được chủ dự án duyệt: `RoleSwitch` đổi `Admin` thành `Quản trị`.
- Nhánh làm việc: `feature/constants-prisma-foundation` từ `origin/main`; push bằng `git push -u origin feature/constants-prisma-foundation`.

## Review Focus

1. Giá trị trạng thái lạ (mock sai, API tương lai trả `PENDING`) — phải rơi về `Không rõ`/`neutral`, không throw, không render `undefined`.
2. Seed chạy hai lần — không nhân đôi bản ghi, không vướng unique `(examId, studentId, attemptNumber)` hay `(attemptId, attemptQuestionId)`.
3. Client Prisma sinh ra phải chạy được ở **cả hai** đường: `tsx` (seed) và Next/Turbopack (build + `/api/health`); lỗi resolve module là lỗi chặn.
4. `/api/health` khi database xuống — trả `503` với body cố định, không lộ chuỗi kết nối hay stack.
5. Sau refactor còn sót chuỗi nhãn hard-code ở nơi render trạng thái — grep và E2E phải bắt được.

---

### Task 1: Constants trạng thái

**Files:**
- Create: `src/constants/statuses.ts`
- Test: `src/constants/statuses.test.ts`

**Interfaces:**
- Consumes: không.
- Produces: `StatusTone`, `StatusConfig`, `accountStatus`, `examStatus`, `questionStatus`, `attemptStatus`, `questionType` (value maps), `ACCOUNT_STATUS_CONFIG`, `EXAM_STATUS_CONFIG`, `QUESTION_STATUS_CONFIG`, `ATTEMPT_STATUS_CONFIG`, `QUESTION_TYPE_LABEL`, `UNKNOWN_STATUS_CONFIG`, các type `AccountStatus`, `ExamStatus`, `QuestionStatus`, `AttemptStatus`, `QuestionType`, các guard `isAccountStatus|isExamStatus|isQuestionStatus|isAttemptStatus|isQuestionType`, các hàm `getAccountStatusConfig(locked: boolean)`, `getExamStatusConfig(open: boolean)`, `getQuestionStatusConfig(archived: boolean)`, `getAttemptStatusConfig(status: AttemptStatus)`.

- [x] **Step 1: Viết test đỏ**

`src/constants/statuses.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import {
  ACCOUNT_STATUS_CONFIG,
  ATTEMPT_STATUS_CONFIG,
  EXAM_STATUS_CONFIG,
  QUESTION_STATUS_CONFIG,
  QUESTION_TYPE_LABEL,
  UNKNOWN_STATUS_CONFIG,
  accountStatus,
  attemptStatus,
  examStatus,
  getAccountStatusConfig,
  getAttemptStatusConfig,
  getExamStatusConfig,
  getQuestionStatusConfig,
  isAccountStatus,
  isAttemptStatus,
  isExamStatus,
  isQuestionStatus,
  isQuestionType,
  questionStatus,
  questionType,
} from '@/constants/statuses';

describe('giá trị trạng thái', () => {
  it('giữ đúng tập giá trị enum', () => {
    expect(Object.values(accountStatus)).toEqual(['ACTIVE', 'LOCKED']);
    expect(Object.values(examStatus)).toEqual(['OPEN', 'CLOSED']);
    expect(Object.values(questionStatus)).toEqual(['ACTIVE', 'ARCHIVED']);
    expect(Object.values(attemptStatus)).toEqual(['IN_PROGRESS', 'SUBMITTED', 'EXPIRED']);
    expect(Object.values(questionType)).toEqual(['SINGLE', 'MULTI']);
  });

  it('guard chỉ nhận giá trị hợp lệ', () => {
    expect(isAccountStatus('LOCKED')).toBe(true);
    expect(isAccountStatus('BANNED')).toBe(false);
    expect(isAccountStatus(null)).toBe(false);
    expect(isExamStatus('open')).toBe(false);
    expect(isQuestionStatus('ARCHIVED')).toBe(true);
    expect(isAttemptStatus('EXPIRED')).toBe(true);
    expect(isAttemptStatus('DONE')).toBe(false);
    expect(isQuestionType('MULTI')).toBe(true);
    expect(isQuestionType('single')).toBe(false);
  });
});

describe('nhãn tiếng Việt khớp UI hiện tại', () => {
  it('tài khoản', () => {
    expect(getAccountStatusConfig(false)).toEqual({ label: 'Đang dùng', tone: 'success' });
    expect(getAccountStatusConfig(true)).toEqual({ label: 'Đã khóa', tone: 'danger' });
  });

  it('đề thi', () => {
    expect(getExamStatusConfig(true)).toEqual({ label: 'Đang mở', tone: 'success' });
    expect(getExamStatusConfig(false)).toEqual({ label: 'Đã đóng', tone: 'neutral' });
  });

  it('câu hỏi', () => {
    expect(getQuestionStatusConfig(false)).toEqual({ label: 'Đang dùng', tone: 'success' });
    expect(getQuestionStatusConfig(true)).toEqual({ label: 'Đã lưu trữ', tone: 'warning' });
  });

  it('lượt làm', () => {
    expect(getAttemptStatusConfig('IN_PROGRESS')).toEqual({ label: 'Đang làm', tone: 'neutral' });
    expect(getAttemptStatusConfig('SUBMITTED')).toEqual({ label: 'Đã nộp', tone: 'success' });
    expect(getAttemptStatusConfig('EXPIRED')).toEqual({ label: 'Quá hạn', tone: 'warning' });
  });

  it('loại câu', () => {
    expect(QUESTION_TYPE_LABEL.SINGLE).toBe('Một đáp án');
    expect(QUESTION_TYPE_LABEL.MULTI).toBe('Nhiều đáp án');
  });

  it('giá trị lạ rơi về cấu hình không rõ', () => {
    expect(getAttemptStatusConfig('PENDING' as never)).toEqual(UNKNOWN_STATUS_CONFIG);
    expect(UNKNOWN_STATUS_CONFIG).toEqual({ label: 'Không rõ', tone: 'neutral' });
  });

  it('config map có đủ khóa', () => {
    expect(Object.keys(ACCOUNT_STATUS_CONFIG)).toEqual(['ACTIVE', 'LOCKED']);
    expect(Object.keys(EXAM_STATUS_CONFIG)).toEqual(['OPEN', 'CLOSED']);
    expect(Object.keys(QUESTION_STATUS_CONFIG)).toEqual(['ACTIVE', 'ARCHIVED']);
    expect(Object.keys(ATTEMPT_STATUS_CONFIG)).toEqual(['IN_PROGRESS', 'SUBMITTED', 'EXPIRED']);
  });
});
```

- [x] **Step 2: Chạy test để thấy đỏ**

Run: `npx vitest run src/constants/statuses.test.ts`
Expected: FAIL, `Failed to resolve import "@/constants/statuses"`.

- [x] **Step 3: Viết `src/constants/statuses.ts`**

Chữ ký chính xác:

```ts
export type StatusTone = 'success' | 'warning' | 'danger' | 'neutral';
export type StatusConfig = { label: string; tone: StatusTone };

export const accountStatus = { ACTIVE: 'ACTIVE', LOCKED: 'LOCKED' } as const;
export type AccountStatus = (typeof accountStatus)[keyof typeof accountStatus];
export const ACCOUNT_STATUS_CONFIG: Record<AccountStatus, StatusConfig>;

export const examStatus = { OPEN: 'OPEN', CLOSED: 'CLOSED' } as const;
export type ExamStatus = (typeof examStatus)[keyof typeof examStatus];
export const EXAM_STATUS_CONFIG: Record<ExamStatus, StatusConfig>;

export const questionStatus = { ACTIVE: 'ACTIVE', ARCHIVED: 'ARCHIVED' } as const;
export type QuestionStatus = (typeof questionStatus)[keyof typeof questionStatus];
export const QUESTION_STATUS_CONFIG: Record<QuestionStatus, StatusConfig>;

export const attemptStatus = {
  IN_PROGRESS: 'IN_PROGRESS',
  SUBMITTED: 'SUBMITTED',
  EXPIRED: 'EXPIRED',
} as const;
export type AttemptStatus = (typeof attemptStatus)[keyof typeof attemptStatus];
export const ATTEMPT_STATUS_CONFIG: Record<AttemptStatus, StatusConfig>;

export const questionType = { SINGLE: 'SINGLE', MULTI: 'MULTI' } as const;
export type QuestionType = (typeof questionType)[keyof typeof questionType];
export const QUESTION_TYPE_LABEL: Record<QuestionType, string>;

export const UNKNOWN_STATUS_CONFIG: StatusConfig;

export function isAccountStatus(value: unknown): value is AccountStatus;
export function isExamStatus(value: unknown): value is ExamStatus;
export function isQuestionStatus(value: unknown): value is QuestionStatus;
export function isAttemptStatus(value: unknown): value is AttemptStatus;
export function isQuestionType(value: unknown): value is QuestionType;

export function getAccountStatusConfig(locked: boolean): StatusConfig;
export function getExamStatusConfig(open: boolean): StatusConfig;
export function getQuestionStatusConfig(archived: boolean): StatusConfig;
export function getAttemptStatusConfig(status: AttemptStatus): StatusConfig;
```

`getAttemptStatusConfig` tra map, trả `UNKNOWN_STATUS_CONFIG` khi khóa không tồn tại. Guard dùng `Object.values(...).includes(value as never)`; không dùng `Proxy`.

- [x] **Step 4: Chạy test để thấy xanh**

Run: `npx vitest run src/constants/statuses.test.ts`
Expected: PASS, toàn bộ test trong file.

- [x] **Step 5: Commit**

```bash
git add src/constants/statuses.ts src/constants/statuses.test.ts
git commit -m "feat(constants): add shared status constants"
```

---

### Task 2: Constants vai trò

**Files:**
- Create: `src/constants/roles.ts`
- Test: `src/constants/roles.test.ts`

**Interfaces:**
- Consumes: `StatusConfig` từ `@/constants/statuses`.
- Produces: `role`, `Role`, `ROLE_CONFIG: Record<Role, StatusConfig>`, `ROLE_OPTIONS: readonly Role[]`, `isRole(value: unknown): value is Role`, `getRoleLabel(value: Role): string`.

- [x] **Step 1: Viết test đỏ**

`src/constants/roles.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { ROLE_CONFIG, ROLE_OPTIONS, getRoleLabel, isRole, role } from '@/constants/roles';

describe('vai trò', () => {
  it('giữ đúng tập giá trị', () => {
    expect(Object.values(role)).toEqual(['ADMIN', 'TEACHER', 'STUDENT']);
  });

  it('guard chỉ nhận giá trị hợp lệ', () => {
    expect(isRole('ADMIN')).toBe(true);
    expect(isRole('admin')).toBe(false);
    expect(isRole(undefined)).toBe(false);
  });

  it('nhãn tiếng Việt khớp UI hiện tại', () => {
    expect(getRoleLabel('ADMIN')).toBe('Quản trị');
    expect(getRoleLabel('TEACHER')).toBe('Giáo viên');
    expect(getRoleLabel('STUDENT')).toBe('Học viên');
  });

  it('cấu hình badge', () => {
    expect(ROLE_CONFIG.ADMIN).toEqual({ label: 'Quản trị', tone: 'warning' });
    expect(ROLE_CONFIG.TEACHER).toEqual({ label: 'Giáo viên', tone: 'neutral' });
    expect(ROLE_CONFIG.STUDENT).toEqual({ label: 'Học viên', tone: 'neutral' });
  });

  it('thứ tự option giữ như select hiện tại', () => {
    expect(ROLE_OPTIONS).toEqual(['ADMIN', 'TEACHER', 'STUDENT']);
  });
});
```

- [x] **Step 2: Chạy test để thấy đỏ**

Run: `npx vitest run src/constants/roles.test.ts`
Expected: FAIL, không resolve được `@/constants/roles`.

- [x] **Step 3: Viết `src/constants/roles.ts`**

```ts
import type { StatusConfig } from '@/constants/statuses';

export const role = { ADMIN: 'ADMIN', TEACHER: 'TEACHER', STUDENT: 'STUDENT' } as const;
export type Role = (typeof role)[keyof typeof role];
export const ROLE_CONFIG: Record<Role, StatusConfig>;
export const ROLE_OPTIONS: readonly Role[];
export function isRole(value: unknown): value is Role;
export function getRoleLabel(value: Role): string;
```

`ROLE_OPTIONS` dựng từ `role.ADMIN, role.TEACHER, role.STUDENT` đúng thứ tự trên. `getRoleLabel` trả `ROLE_CONFIG[value].label`.

- [x] **Step 4: Chạy test để thấy xanh**

Run: `npx vitest run src/constants/roles.test.ts`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add src/constants/roles.ts src/constants/roles.test.ts
git commit -m "feat(constants): add shared role constants"
```

---

### Task 3: Nối constants vào UI

**Files:**
- Modify: `src/features/shared/components/StatusBadge.tsx` (dùng `StatusTone`)
- Modify: `src/features/admin/components/UsersTable.tsx:11-18, 138-146`
- Modify: `src/app/(admin)/admin/users/[userId]/page.tsx:19-20, 32-34`
- Modify: `src/features/teacher/components/ExamTable.tsx:42-47`
- Modify: `src/app/(teacher)/teacher/exams/[examId]/page.tsx:30-34, 44`
- Modify: `src/features/teacher/components/QuestionBank.tsx:23-28, 61`
- Modify: `src/features/teacher/components/QuestionDetail.tsx:13-15, 24, 28-32`
- Modify: `src/app/(teacher)/teacher/exams/[examId]/results/page.tsx:18`
- Modify: `src/features/attempts/components/ResultSummary.tsx:28`
- Modify: `src/features/attempts/components/LockedResultScreen.tsx:63`
- Modify: `src/features/shared/components/RoleSwitch.tsx:5-11`

**Interfaces:**
- Consumes: `ROLE_CONFIG`, `ROLE_OPTIONS`, `getRoleLabel`, `Role` từ `@/constants/roles`; `getAccountStatusConfig`, `getExamStatusConfig`, `getQuestionStatusConfig`, `getAttemptStatusConfig`, `QUESTION_TYPE_LABEL`, `attemptStatus`, `StatusTone` từ `@/constants/statuses`.
- Produces: không có API mới; component không còn tự định nghĩa nhãn trạng thái.

- [x] **Step 1: Thay từng chỗ render**

- `UsersTable`: xóa `roleLabel` cục bộ; dùng `getRoleLabel(user.role)`. `status(locked)` lấy `const { label, tone } = getAccountStatusConfig(locked)`. Select vai trò render `ROLE_OPTIONS.map((value) => <option key={value} value={value}>{getRoleLabel(value)}</option>)`; `useState<Role>('STUDENT')` import `Role` từ constants. Giữ nguyên chuỗi toast `Đã mở khóa`/`Đã khóa tài khoản`.
- Trang chi tiết user: xóa ternary `role`; dùng `getRoleLabel(user.role)` và `getAccountStatusConfig(user.locked)`.
- `ExamTable` + trang chi tiết đề: `const { label, tone } = getExamStatusConfig(exam.status === 'open')`.
- Trang chi tiết đề, dòng in loại câu: `{QUESTION_TYPE_LABEL[question.type]}` thay `{question.type}`.
- `QuestionBank`: `getQuestionStatusConfig(hidden.includes(q.id) || q.archived)`; cột Loại dùng `QUESTION_TYPE_LABEL[q.type]`.
- `QuestionDetail`: `getQuestionStatusConfig(question.archived)`; dòng `Loại:` dùng `QUESTION_TYPE_LABEL[question.type]`.
- Trang kết quả của giáo viên: `const status = (value: ResultRow['status']) => getAttemptStatusConfig(value).label;` (import type `ResultRow`).
- `ResultSummary`: `const badge = locked ? 'Điểm đã có · Chờ mở đáp án' : getAttemptStatusConfig(attemptStatus.SUBMITTED).label;`
- `LockedResultScreen`: `{getAttemptStatusConfig(attemptStatus.SUBMITTED).label} · Điểm đã có`.
- `RoleSwitch`: giữ nguyên prop `current: 'student' | 'teacher' | 'admin'` để không phải sửa `AppShell.tsx` và `StudentHeader.tsx`. Mảng item đổi thành `{ current: 'student' | 'teacher' | 'admin'; role: Role; href: string }` với `role.STUDENT`, `role.TEACHER`, `role.ADMIN`; label lấy `getRoleLabel(item.role)`. Nhờ vậy nhãn `Admin` tự đổi thành `Quản trị` mà không đổi API của component.
- `StatusBadge`: `tone: StatusTone` import từ constants, giữ nguyên `toneClass`.

Không đổi `QuestionNavigator.tsx`: `Đang làm` ở đó là chip câu hiện tại.

- [x] **Step 2: Kiểm tra không còn nhãn trạng thái hard-code**

Run: `rg -n "Quản trị|Giáo viên|Học viên|Đang dùng|Đã khóa|Đang mở|Đã đóng|Đã lưu trữ|Quá hạn|Nhiều đáp án|Một đáp án" src --glob '!src/constants/**'`
Expected: chỉ còn các chuỗi không phải nhãn trạng thái (ví dụ toast `Đã khóa tài khoản`, `Đã lưu trữ ${q.id}`). Mỗi kết quả còn lại phải giải thích được trong commit/PR.

- [x] **Step 3: Chạy lint, typecheck, unit test**

Run: `npm run lint && npm run typecheck && npm test`
Expected: cả ba `EXIT=0`.

- [x] **Step 4: Commit**

```bash
git add src/features src/app
git commit -m "refactor(ui): read role and status labels from constants"
```

---

### Task 4: Dùng lại type constants trong domain types

**Files:**
- Modify: `src/features/shared/domain/types.ts:20-29, 60-68, 89-95`
- Test: `src/features/shared/domain/types.test.ts` (không đổi assertion; chạy lại để chứng minh DTO không đổi)

**Interfaces:**
- Consumes: `AttemptStatus`, `QuestionType` từ `@/constants/statuses`; `Role` từ `@/constants/roles`.
- Produces: `Attempt.status: AttemptStatus`, `Question.type: QuestionType`, `UserAccount.role: Role`. Giữ nguyên `User.role: 'STUDENT'`, `ResultRow.status: 'SUBMITTED' | 'EXPIRED'`, `AttemptQuestion.type: 'single' | 'multiple'`.

- [x] **Step 1: Sửa ba union trùng**

Import type ở đầu file và thay đúng ba dòng. Không đổi field nào khác.

- [x] **Step 2: Chạy test và typecheck**

Run: `npx vitest run src/features/shared/domain/types.test.ts && npm run typecheck`
Expected: PASS và `EXIT=0`; `expectTypeOf` vẫn khớp vì union bằng nhau.

- [x] **Step 3: Commit**

```bash
git add src/features/shared/domain/types.ts
git commit -m "refactor(types): reuse shared enum types"
```

---

### Task 5: Prisma schema, config và test chống lệch enum

**Files:**
- Create: `prisma/schema.prisma`
- Create: `prisma.config.ts`
- Create: `src/constants/schema.test.ts`
- Modify: `package.json` (dependencies, scripts)
- Modify: `.gitignore`, `eslint.config.mjs`, `.prettierignore`

**Interfaces:**
- Consumes: value maps từ Task 1 và Task 2.
- Produces: `prisma/schema.prisma` với 12 model và 3 enum; client sinh tại `src/generated/prisma`; npm script `db:generate`.

- [x] **Step 1: Viết test đỏ đọc schema**

`src/constants/schema.test.ts`:

```ts
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { role } from '@/constants/roles';
import { attemptStatus, questionType } from '@/constants/statuses';

const schema = readFileSync(resolve(process.cwd(), 'prisma/schema.prisma'), 'utf8');

function enumValues(name: string): string[] {
  const block = schema.match(new RegExp(`enum ${name} \\{([^}]*)\\}`));
  if (!block) throw new Error(`Không thấy enum ${name}`);
  return block[1]
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

describe('schema Prisma khớp constants', () => {
  it('enum Role', () => {
    expect(enumValues('Role')).toEqual(Object.values(role));
  });

  it('enum QuestionType', () => {
    expect(enumValues('QuestionType')).toEqual(Object.values(questionType));
  });

  it('enum AttemptStatus', () => {
    expect(enumValues('AttemptStatus')).toEqual(Object.values(attemptStatus));
  });

  it('chỉ có 12 model của MVP', () => {
    expect(schema.match(/^model /gm)?.length).toBe(12);
  });
});
```

- [x] **Step 2: Chạy test để thấy đỏ**

Run: `npx vitest run src/constants/schema.test.ts`
Expected: FAIL vì chưa có `prisma/schema.prisma` (`ENOENT`).

- [x] **Step 3: Cài dependency**

```bash
npm install @prisma/client@7.10.1 @prisma/adapter-pg@7.10.1 pg@^8.23.1 dotenv@^18.0.10 server-only@0.0.1 bcryptjs@^3.0.3
npm install -D prisma@7.10.1 tsx@^4.23.15 @types/pg@^8.16.0
```

- [x] **Step 4: Viết `prisma/schema.prisma`**

Generator và datasource đúng như sau (không thêm `url` vào `datasource`):

```prisma
generator client {
  provider = "prisma-client"
  output   = "../src/generated/prisma"
}

datasource db {
  provider = "postgresql"
}

enum Role {
  ADMIN
  TEACHER
  STUDENT
}

enum QuestionType {
  SINGLE
  MULTI
}

enum AttemptStatus {
  IN_PROGRESS
  SUBMITTED
  EXPIRED
}
```

12 model, tên field và kiểu lấy **nguyên văn** từ sơ đồ `docs/ERD.md` mục đầu: `User`, `LoginAttempt`, `Tag`, `Question`, `QuestionOption`, `QuestionTag`, `Exam`, `ExamQuestion`, `Attempt`, `AttemptQuestion`, `AttemptOption`, `AttemptAnswer`. Quy ước:

- `String id @id @default(cuid())` cho mọi model trừ hai bảng nối dùng `@@id`.
- `DateTime` có `@default(now())` cho `createdAt`; `updatedAt DateTime @updatedAt`.
- `User.mustChangePassword Boolean @default(false)`.
- `Attempt.status AttemptStatus @default(IN_PROGRESS)`; `Attempt.score Int?`; `Attempt.submittedAt DateTime?`.
- `AttemptAnswer.selectedOptionIds String[]`.
- `Question.archivedAt DateTime?`; `QuestionOption.isCorrect Boolean @default(false)`; `Exam.allowReview Boolean @default(false)`.
- Ràng buộc unique/index đúng bảng "Khóa và ràng buộc" và "Index" trong `docs/ERD.md`, gồm `@@unique([examId, sortOrder])`, `@@unique([attemptId, sortOrder])`, `@@unique([attemptQuestionId, sortOrder])`, `@@unique([attemptId, attemptQuestionId])`, `@@unique([examId, studentId, attemptNumber])`.
- onDelete: `QuestionOption`, `QuestionTag`, `ExamQuestion` (theo `exam`), `AttemptQuestion`, `AttemptOption`, `AttemptAnswer` là `Cascade`; `ExamQuestion.questionId`, `Question.authorId`, `Exam.authorId`, `Attempt.examId`, `Attempt.studentId` là `Restrict`; `AttemptQuestion.sourceQuestionId` là `SetNull`; `AttemptOption.sourceOptionId` là `String?` **không** quan hệ.
- Quan hệ ngược phải khai đủ ở cả hai phía để `prisma validate` sạch.

- [x] **Step 5: Viết `prisma.config.ts`**

```ts
import 'dotenv/config';
import { defineConfig, env } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations', seed: 'tsx prisma/seed.ts' },
  datasource: { url: env('DATABASE_URL') },
});
```

- [x] **Step 6: Thêm script và ignore**

`package.json` scripts:

```json
"db:generate": "prisma generate",
"db:migrate:dev": "prisma migrate dev",
"db:migrate:deploy": "prisma migrate deploy",
"db:migrate:extra": "node scripts/migrate-extra-databases.mjs",
"db:seed": "prisma db seed",
"db:create": "node scripts/create-databases.mjs",
"db:studio": "prisma studio"
```

`.gitignore` thêm `/src/generated/`; `eslint.config.mjs` thêm `'src/generated/**'` vào `globalIgnores`; `.prettierignore` thêm `src/generated/`.

- [x] **Step 7: Validate và generate**

Run: `npx prisma validate && npm run db:generate`
Expected: `The schema at prisma/schema.prisma is valid`, rồi `Generated Prisma Client` với `EXIT=0`.

- [x] **Step 8: Chạy test xanh**

Run: `npx vitest run src/constants/schema.test.ts`
Expected: PASS cả bốn test.

- [x] **Step 9: Commit**

```bash
git add package.json package-lock.json prisma prisma.config.ts src/constants/schema.test.ts .gitignore eslint.config.mjs .prettierignore
git commit -m "feat(db): add prisma schema and config"
```

---

### Task 6: Script tạo ba database local

**Files:**
- Create: `scripts/create-databases.mjs`

**Interfaces:**
- Consumes: `DATABASE_URL` trong `.env`.
- Produces: `npm run db:create` tạo `exam_dev`, `exam_test`, `exam_e2e` nếu chưa có; chạy lại không lỗi.

- [x] **Step 1: Viết script**

Yêu cầu hành vi:

- Đọc `.env` bằng `dotenv/config`; lấy `DATABASE_URL`, không in giá trị.
- Dựng URL quản trị bằng cách thay pathname thành `/postgres` (giữ nguyên userinfo đã percent-encode).
- Với mỗi tên trong ba database: `SELECT 1 FROM pg_database WHERE datname = $1`; nếu chưa có thì `CREATE DATABASE "..."` (không tham số hóa identifier).
- In `created <name>` hoặc `exists <name>`; lỗi thì `process.exitCode = 1` và in thông điệp không chứa URL.
- Đóng client trong `finally`.

- [x] **Step 2: Chạy hai lần**

Run: `npm run db:create` rồi `npm run db:create`
Expected: lần một `created exam_dev`, `created exam_test`, `created exam_e2e`; lần hai toàn `exists ...`; cả hai `EXIT=0`.

- [x] **Step 3: Kiểm chứng bằng psql**

Run: `PGPASSWORD` lấy từ `.env` trong một script Node, rồi `psql -U postgres -h localhost -d postgres -tAc "select datname from pg_database where datname like 'exam_%' order by 1;"`
Expected: `exam_dev`, `exam_e2e`, `exam_test`.

- [x] **Step 4: Commit**

```bash
git add scripts/create-databases.mjs
git commit -m "chore(db): add local database bootstrap script"
```

---

### Task 7: Migration đầu tiên và ba database

**Files:**
- Create: `prisma/migrations/<timestamp>_init/migration.sql`
- Create: `scripts/migrate-extra-databases.mjs`

**Interfaces:**
- Consumes: `DATABASE_URL` và tên database từ Task 6.
- Produces: `prisma/migrations/` có một migration; `npm run db:migrate:extra` áp migration cho `exam_test` và `exam_e2e`.

- [x] **Step 1: Tạo migration trên `exam_dev`**

Run: `npm run db:migrate:dev -- --name init`
Expected: tạo thư mục migration, áp thành công, `Your database is now in sync`.

- [x] **Step 2: Viết script áp cho hai database còn lại**

`scripts/migrate-extra-databases.mjs`: đọc `.env`, dựng URL cho `exam_test` và `exam_e2e` (thay pathname), rồi `spawnSync('npx', ['prisma', 'migrate', 'deploy'], { env: { ...process.env, DATABASE_URL: url }, encoding: 'utf8', shell: true })`. In stdout/stderr (không in URL), dừng với mã lỗi nếu một lần deploy thất bại.

- [x] **Step 3: Áp migration**

Run: `npm run db:migrate:extra`
Expected: hai lần `All migrations have been successfully applied`; `EXIT=0`.

- [x] **Step 4: Kiểm tra trạng thái cả ba database**

Run: `npx prisma migrate status` với `DATABASE_URL` lần lượt trỏ `exam_dev`, `exam_test`, `exam_e2e` (một script Node đặt biến môi trường).
Expected: cả ba `Database schema is up to date!`.

- [x] **Step 5: Commit**

```bash
git add prisma/migrations scripts/migrate-extra-databases.mjs
git commit -m "feat(db): add initial migration"
```

---

### Task 8: Client singleton và health check

**Files:**
- Create: `src/features/shared/db.ts`
- Create: `src/app/api/health/route.ts`

**Interfaces:**
- Consumes: client sinh ở `src/generated/prisma`, `DATABASE_URL`.
- Produces: `export const prisma` từ `@/features/shared/db`; `GET /api/health` trả `200 { status: 'ok', db: 'up' }` hoặc `503 { status: 'error', db: 'down' }`.

- [x] **Step 1: Đọc tài liệu Next của repo trước khi viết route**

Đọc `node_modules/next/dist/docs/01-app/01-getting-started/15-route-handlers.md` (mục "With Cache Components") và `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/connection.md`. Không dùng `export const dynamic`: repo bật `cacheComponents` nên biến này đã bị bỏ.

- [x] **Step 2: Viết `src/features/shared/db.ts`**

```ts
import 'server-only';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@/generated/prisma/client';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('DATABASE_URL chưa được đặt');

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ?? new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
```

- [x] **Step 3: Viết `src/app/api/health/route.ts`**

```ts
import { connection } from 'next/server';
import { prisma } from '@/features/shared/db';

export async function GET() {
  await connection();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return Response.json({ status: 'ok', db: 'up' });
  } catch {
    return Response.json({ status: 'error', db: 'down' }, { status: 503 });
  }
}
```

Không log lỗi, không trả message của exception.

- [x] **Step 4: Chạy dev và gọi route**

Run: `npm run dev -- -p 3100` (nền), sau đó `curl.exe -i http://127.0.0.1:3100/api/health`
Expected: `HTTP/1.1 200` và body `{"status":"ok","db":"up"}`. Dừng dev server.

- [x] **Step 5: Chạy production build và gọi lại**

Run: `npm run build`, rồi `npm run start -- -p 3100` (nền), `curl.exe -i http://127.0.0.1:3100/api/health`
Expected: `HTTP/1.1 200`, body như trên; build không kết nối database.

- [x] **Step 6: Chứng minh nhánh 503**

Run: chạy `npm run start -- -p 3101` với `DATABASE_URL` trỏ `postgresql://postgres:postgres@127.0.0.1:5999/exam_dev`, rồi `curl.exe -i http://127.0.0.1:3101/api/health`
Expected: `HTTP/1.1 503`, body đúng `{"status":"error","db":"down"}`, không có stack hay chuỗi kết nối.

- [x] **Step 7: Commit**

```bash
git add src/features/shared/db.ts src/app/api/health/route.ts
git commit -m "feat(health): add database health check"
```

---

### Task 9: Seed demo idempotent

**Files:**
- Create: `prisma/seed.ts`

**Interfaces:**
- Consumes: schema Task 5, migration Task 7.
- Produces: `npm run db:seed` tạo dữ liệu demo cố định; chạy lại không đổi số bản ghi.

- [x] **Step 1: Viết seed**

Cấu trúc: `import 'dotenv/config'`; chặn production ngay đầu file (`if (process.env.NODE_ENV === 'production') throw new Error('Seed không chạy trên production')`); tạo `PrismaClient` **riêng** với `PrismaPg` (không import `db.ts` vì file đó có `server-only`); `bcrypt.hash('Demo@12345', 12)`.

Dữ liệu cố định (id tường minh, không dùng `cuid()` để upsert ổn định):

| Bản ghi | Id | Nội dung |
|---|---|---|
| User admin | `seed_user_admin` | `admin` / `Quản trị viên` / `ADMIN` |
| User teacher | `seed_user_teacher` | `teacher` / `Giáo viên mẫu` / `TEACHER` |
| User student | `seed_user_student` | `student` / `Học viên mẫu` / `STUDENT` |
| Tag | `seed_tag_sql`, `seed_tag_http` | `SQL`, `HTTP` |
| Question SINGLE | `seed_question_single` | 2 điểm, 2 đáp án, một đúng, tag `SQL` |
| Question MULTI | `seed_question_multi` | 3 điểm, 3 đáp án, hai đúng, tag `HTTP` |
| Question lưu trữ | `seed_question_archived` | 1 điểm, `archivedAt` khác null |
| Exam | `seed_exam_mock` | đang mở, 30 phút, 2 lượt, gồm câu single + multi |
| Attempt | `seed_attempt_submitted` | `SUBMITTED`, `attemptNumber: 1`, `score: 2`, `maxScore: 5` |
| AttemptQuestion | `seed_aq_single`, `seed_aq_multi` | sortOrder 1/2, chụp `text`/`type`/`points` |
| AttemptOption | `seed_ao_single_a/b`, `seed_ao_multi_a/b/c` | chụp text và `isCorrect` |
| AttemptAnswer | `seed_answer_single`, `seed_answer_multi` | chọn đáp án đúng của câu single, chọn sai ở câu multi |
| LoginAttempt | `seed_login_ok`, `seed_login_fail` | một `success: true`, một `false`, username `demo` |

Mọi bản ghi dùng `upsert({ where: { id }, update: {}, create: {...} })`; bảng nối dùng `where` composite đúng `@@id`/`@@unique`. Cuối cùng in số bản ghi mỗi bảng và `await prisma.$disconnect()`.

Nội dung câu hỏi mẫu do người thực hiện chọn, miễn là tiếng Việt/Anh và không chứa đáp án của đề thi thật.

- [x] **Step 2: Chạy seed lần một**

Run: `npm run db:seed`
Expected: `EXIT=0`; in các con số: users 3, tags 2, questions 3, exams 1, attempts 1, attemptQuestions 2, attemptOptions 5, attemptAnswers 2, loginAttempts 2.

Nếu gặp `Cannot find module './internal/class.js'` (tsx không resolve import `.js` của client sinh ra): thêm `importFileExtension = "ts"` vào `generator client`, thêm `"allowImportingTsExtensions": true` vào `compilerOptions` trong `tsconfig.json`, chạy lại `npm run db:generate` và seed lại. Ghi lại output và quyết định này trong commit/PR; đây là đường B1 hợp lệ, không cần đổi sang `"type": "module"`.

- [x] **Step 3: Chạy seed lần hai và so số**

Run: `npm run db:seed`
Expected: các con số **giống hệt** lần một; không lỗi unique.

- [x] **Step 4: Chứng minh chặn production**

Run: `NODE_ENV=production npm run db:seed` (PowerShell: `$env:NODE_ENV='production'; npm run db:seed; Remove-Item Env:NODE_ENV`)
Expected: thoát khác 0 với thông điệp `Seed không chạy trên production`; không ghi bản ghi nào.

- [x] **Step 5: Commit**

```bash
git add prisma/seed.ts
git commit -m "feat(db): add demo seed"
```

---

### Task 10: CI sinh Prisma client trước khi lint/typecheck/build

**Files:**
- Modify: `.github/workflows/ci.yml`

**Interfaces:**
- Consumes: `npm run db:generate`, schema Task 5.
- Produces: job `static` và `build` sinh client với `DATABASE_URL` giả; không thêm service PostgreSQL.

- [x] **Step 1: Thêm bước generate**

Trong job `static`, ngay sau `Install dependencies`, thêm:

```yaml
      - name: Generate Prisma client
        run: npm run db:generate
        env:
          DATABASE_URL: postgresql://postgres:postgres@localhost:5432/exam_dev?schema=public
```

Làm y hệt trong job `build` ngay sau `Install dependencies`. Không thêm vào `test` và `e2e`.

- [x] **Step 2: Kiểm tra cú pháp YAML**

Run: `npx prettier --check .github/workflows/ci.yml`
Expected: `All matched files use Prettier code style!` (Prettier parse YAML; lỗi cú pháp sẽ fail).

- [x] **Step 3: Mô phỏng bước CI ở local**

Run: `$env:DATABASE_URL='postgresql://postgres:postgres@localhost:5432/exam_dev?schema=public'; npm run db:generate; npm run typecheck`
Expected: generate và typecheck `EXIT=0` dù `.env` không được đọc trong CI (biến đến từ `env:`).

- [x] **Step 4: Commit**

```bash
git add .github/workflows/ci.yml
git commit -m "chore(ci): generate prisma client before checks"
```

---

### Task 11: Tài liệu hóa nền tảng mới

**Files:**
- Modify: `docs/ERD.md:3` (bỏ câu "chưa có schema")
- Modify: `docs/ARCHITECTURE.md` (Prisma 7, adapter, `src/generated`, `src/constants/`, health check)
- Modify: `docs/DEPLOY.md` (local PostgreSQL 17, ba database, lệnh setup)
- Modify: `docs/HUONG_DAN_VAN_HANH.md` (`Hết giờ` → `Quá hạn`)
- Modify: `README.md` (trạng thái, yêu cầu, setup, script, tài khoản demo)
- Modify: `docs/HANDOVER.md` (trạng thái mới, việc còn lại)

**Interfaces:**
- Consumes: mọi thứ từ Task 1–10.
- Produces: tài liệu mô tả đúng trạng thái repo sau PR.

- [x] **Step 1: Sửa từng tài liệu**

- `ERD.md`: trạng thái thành "Schema Prisma đã có trong `prisma/schema.prisma`; migration đầu đã áp cho `exam_dev`/`exam_test`/`exam_e2e`."
- `ARCHITECTURE.md`: bảng stack ghi Prisma 7.10.1 + `@prisma/adapter-pg`; thêm ghi chú client sinh vào `src/generated/prisma` (gitignore) và phải chạy `npm run db:generate` sau `npm ci`; PostgreSQL 16+ (máy local 17.6).
- `DEPLOY.md`: bảng môi trường ghi local dùng PostgreSQL 17.6; thêm lệnh setup local đúng thứ tự; nêu `db:migrate:extra` cho test/e2e.
- `HUONG_DAN_VAN_HANH.md`: thay `Hết giờ` bằng `Quá hạn`.
- `README.md`: bỏ "chưa có Prisma"; thêm khối setup `.env` → `db:create` → `db:generate` → `db:migrate:dev` → `db:seed`; thêm bảng script; ghi tài khoản demo `admin`/`teacher`/`student` với mật khẩu `Demo@12345` và cảnh báo chỉ dùng local.
- `HANDOVER.md`: cập nhật mốc, việc còn lại (auth, nối query, test DB), rủi ro (Prisma 7 ESM, seed production).

- [x] **Step 2: Kiểm tra ngôn ngữ và format**

Run: `npm run check:language && npm run format:check`
Expected: cả hai `EXIT=0`.

- [x] **Step 3: Commit**

```bash
git add README.md docs/ERD.md docs/ARCHITECTURE.md docs/DEPLOY.md docs/HUONG_DAN_VAN_HANH.md docs/HANDOVER.md
git commit -m "docs(db): document prisma setup and shared constants"
```

---

### Task 12: Kiểm chứng toàn bộ, review, mở PR constants và Prisma

**Files:**
- Create: `docs/reviews/2026-12-01-superpowers.md` (theo `docs/reviews/TEMPLATE.md`)
- Modify: `AI_LOG.md` (prepend entry, giữ nguyên header `##` cũ ngay dưới `---`)
- Modify: `docs/superpowers/plans/2026-12-01-constants-prisma.md` (tick các bước)

**Interfaces:**
- Consumes: toàn bộ thay đổi.
- Produces: PR constants và Prisma mở, kèm output kiểm chứng đầy đủ.

- [x] **Step 1: Chạy lại toàn bộ check từ trạng thái sạch**

Tạo `.superpowers/sdd/2026-12-01-prisma/clean-check.mjs` (mẫu: `.superpowers/sdd/2026-11-30-font-standardization/clean-check.mjs`) dùng `spawnSync` UTF-8, chạy tuần tự: `rm -rf .next` (Node `rmSync`), `npm ci`, `npm run db:generate`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run format:check`, `npm run check:language`, `npm run build`, `npm run typecheck`, `npm run test:e2e`.

Run: `node .superpowers/sdd/2026-12-01-prisma/clean-check.mjs`
Expected: mọi bước `EXIT=0`; `npm test` nhiều hơn 27 test cũ; e2e 68/68.

Ghi chú: `npm ci` không chạy `prisma generate`; nếu quên bước generate thì typecheck sẽ đỏ — đó là lý do bước này nằm trong script.

- [x] **Step 2: Chạy vòng review**

Tự review phần conflict-resolved consumers, dependency override và tài liệu từ source thật; đối chiếu findings cũ trong `docs/reviews/2026-12-01-receiving-code-review.md`. Skill `requesting-code-review` không có trong runtime, không ghi là đã dùng. Lưu phạm vi, kết quả, giới hạn và bằng chứng vào `docs/reviews/2026-12-01-superpowers.md` theo template. Nêu rõ nếu vòng này không thêm finding mới.

- [x] **Step 3: Cập nhật `AI_LOG.md`**

Entry mới gồm prompt split nguyên văn, phần đã tự kiểm chứng, **"AI sai ở đâu"** với ví dụ cụ thể về conflict khi cherry-pick và audit dependency, findings Accepted/Rejected kèm PR hoặc nhánh follow-up, giới hạn, link tới review file. Không lặp lại các ví dụ `export const dynamic` và `"type": "module"` vì chúng thuộc entry của PR #21.

- [x] **Step 4: Mở PR constants và Prisma thay cho phần tương ứng của PR #21**

```bash
git push -u origin feature/constants-prisma-foundation
gh pr create --base main --title "feat(db): add Prisma foundation and shared constants" --body-file .superpowers/sdd/2026-12-01-prisma/pr-body.md
```

Body phải chứa toàn bộ output của Step 1 (mỗi lệnh kèm `EXIT=`), đường dẫn spec/plan, review file, và ghi rõ "chưa nối UI vào Prisma".

Sau khi cả PR UI và PR constants/Prisma đã mở, đóng PR #21 với ghi chú liên kết hai PR thay thế; không xóa nhánh remote.

Đã mở PR #23, cập nhật body PR #22 để liên kết PR #23, đóng PR #21, rồi merge PR #22 theo ủy quyền người dùng. Chi tiết merge và khôi phục branch protection được ghi trong `AI_LOG.md`; PR #23 được cập nhật lên main tại commit `a439505`, bốn check GitHub đều thành công, và body UTF-8 đã được đọc lại từ GitHub.

- [x] **Step 5: Báo lại người dùng**

Trả lời cuối cùng gồm: link hai PR thay thế, tóm tắt thay đổi, bằng chứng check, việc chưa kiểm chứng (nếu có), và xác nhận chưa tự merge.

---

## Self-Review

- **Spec coverage:** §6.1 → Task 1; §6.2 → Task 2; §6.3 → Task 3; §6.4 → Task 5; §6.5 → Task 5, 8, 9; §6.6 → Task 6, 7, 10; §6.7 → Task 1, 2, 5, 9, 12; §7 → Task 11; §8 → Task 3, 9, 10, 12. Không có mục nào không có task.
- **Step scan:** mỗi step là một hành động có kết quả kiểm tra được; phần body chỉ giữ ở nơi chữ ký và test không quyết định (schema mapping, seed data).
- **Type consistency:** `Role`, `AttemptStatus`, `QuestionType`, `StatusConfig`, `StatusTone`, `ROLE_OPTIONS`, `get*Config` được dùng đúng tên xuyên suốt Task 1–4.
- **Review Focus:** (1) → test `giá trị lạ rơi về cấu hình không rõ` Task 1; (2) → Step 3 Task 9; (3) → Step 4 Task 8 + Step 1 Task 12; (4) → Step 6 Task 8; (5) → Step 2 Task 3 + e2e Task 12.
- **Proportion:** kế hoạch ngắn hơn phần code sẽ sinh ra; các quyết định lớn (schema, seed, script) nằm trong spec/ERD.
