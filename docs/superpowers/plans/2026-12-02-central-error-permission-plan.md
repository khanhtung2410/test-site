# Central Error Handling + Central Permission Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (- [ ]) syntax for tracking.

**Goal:** Tap trung loi server-side thanh ActionState va quyen thanh ma tran duoc kiem thu bang unit test.

**Architecture:** Tao hai module pure tai src/features/shared: errors.ts (toActionState) va permissions.ts (can + requirePermission); action se nghiu vat day du sau.

**Tech Stack:** Next.js 16.4.6, TypeScript, zod 4.6.7, Prisma 7.10.1, Vitest, Testing Library.

**Spec:** docs/superpowers/specs/2026-12-02-central-error-permission-design.md

## Global Constraints

- TDD red-green-refactor; red test commit phai truoc implementation commit.
- K8: phan quyen server-side; unauthorized tra ve 404.
- K1: khong bao gio expose dap an dung trong error payload.
- Tieng Viet + technical terms English; kiem tra npm run check:language.
- Capture check output bang Node spawnSync UTF-8, NO_COLOR=1.

## Review Focus

- Mapping loi ZodError / P2002 / P2034 / unknown trong toActionState.
- Day du ma tran quyen cho ADMIN / TEACHER / STUDENT.
- Bien chat: helper pure vs guard side effect notFound().

## Tasks

### Task 1: Central error handle - toActionState

**Files:**
- Create: src/features/shared/errors.test.ts
- Create: src/features/shared/errors.ts

**Interfaces:**
- Consumes: ActionState, getFieldErrors, Prisma error type.
- Produces: toActionState(error: unknown, fallback: { message: string }): ActionState

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { toActionState } from './errors';

vi.mock('@/generated/prisma/client', () => ({
  Prisma: {
    PrismaClientKnownRequestError: class PrismaClientKnownRequestError extends Error {
      code: string;
      constructor(message: string, code: string) { super(message); this.code = code; }
    },
  },
});

describe('toActionState', () => {
  it('maps ZodError to fieldErrors', () => {
    const parsed = z.object({ username: z.string().min(3) }).safeParse({ username: 'a' });
    const result = toActionState(parsed.error, { message: 'fallback' });
    expect(result.ok).toBe(false);
    expect(result.fieldErrors.username).toBeDefined();
  });

  it('maps Prisma P2002 to duplicate username message', () => {
    const error = new Prisma.PrismaClientKnownRequestError('dup', 'P2002');
    const result = toActionState(error, { message: 'fallback' });
    expect(result.ok).toBe(false);
    expect(result.message).toBe('Ten dang nhap da duoc su dung.');
  });

  it('maps Prisma P2034 to concurrency message', () => {
    const error = new Prisma.PrismaClientKnownRequestError('conflict', 'P2034');
    const result = toActionState(error, { message: 'fallback' });
    expect(result.ok).toBe(false);
    expect(result.message).toBe('Loi dong thoi, vui long thu lai.');
  });

  it('falls back for unknown errors', () => {
    const result = toActionState(new Error('boom'), { message: 'fallback' });
    expect(result.ok).toBe(false);
    expect(result.message).toBe('fallback');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test src/features/shared/errors.test.ts`
Expected: FAIL - cannot find module ./errors

- [ ] **Step 3: Implement minimal toActionState**

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test src/features/shared/errors.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/features/shared/errors.test.ts src/features/shared/errors.ts
git commit -m "test: add central error handling tests"
git add src/features/shared/errors.ts
git commit -m "feat: add central error handling to action state"
```

### Task 2: Central permission - can + requirePermission

**Files:**
- Create: src/features/shared/permissions.test.ts
- Create: src/features/shared/permissions.ts

**Interfaces:**
- Consumes: Role type.
- Produces: can(role: Role, action: Permission): boolean; requirePermission(session: { role: Role }, action: Permission): Promise<void>

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it, vi } from 'vitest';
import { notFound } from 'next/navigation';
import { can, requirePermission } from './permissions';

vi.mock('next/navigation', () => ({ notFound: vi.fn() }));

describe('permission', () => {
  it('allows ADMIN to manage users', () => {
    expect(can('ADMIN', 'users.create')).toBe(true);
  });

  it('denies STUDENT from managing users', () => {
    expect(can('STUDENT', 'users.create')).toBe(false);
  });

  it('denies TEACHER from starting attempts', () => {
    expect(can('TEACHER', 'attempts.start')).toBe(false);
  });

  it('requires permission server-side', async () => {
    await requirePermission({ role: 'STUDENT' }, 'users.create');
    expect(notFound).toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test src/features/shared/permissions.test.ts`
Expected: FAIL - cannot find module ./permissions

- [ ] **Step 3: Implement minimal can + requirePermission

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test src/features/shared/permissions.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/features/shared/permissions.test.ts src/features/shared/permissions.ts
git commit -m "test: add central permission tests"
git add src/features/shared/permissions.ts
git commit -m "feat: add central permission guard"
```

### Task 3: Full check set, docs sync, PR

- [ ] Update docs/PERMISSIONS.md status line for new central permission modules.
- [ ] Prepend AI_LOG.md entry (verbatim prompt, self-verified, AI sai o dau, limitations).
- [ ] Run full check set from clean state: rm -rf .next; npm ci; db:generate; npm run lint; npm run typecheck; npm test; npm run format:check; npm run build; NO_COLOR=1.
- [ ] Run requesting-code-review skill; save docs/reviews/2026-12-02-requesting-code-review.md.
- [ ] Create PR with gh using Conventional Commits title and docs/CONTRIBUTING.md body.
- [ ] Give user the PR link.

---

## Self-review checklist

1. Spec coverage: both goals (error handle, permission) map to Task 1 and Task 2.
2. Step scan: each step = one action with checkable result; no TBDs.
3. Type consistency: toActionState signature stable across tasks.
4. Review focus covered: mapping correctness, matrix completeness, pure/guard boundary.
5. Proportion: plan is concise; code snippets are only for algorithms not determined by signature/tests.

## Open questions for reviewer

- Field name for Prisma P2002: username (current usage) vs dynamic meta target.

