import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
const redirectMock = vi.hoisted(() => vi.fn());
const revalidateMock = vi.hoisted(() => vi.fn());
const notFoundMock = vi.hoisted(() =>
  vi.fn(() => {
    throw new Error('NEXT_NOT_FOUND');
  }),
);
vi.mock('next/navigation', () => ({
  redirect: redirectMock,
  notFound: notFoundMock,
}));
vi.mock('next/cache', () => ({ revalidatePath: revalidateMock }));
vi.mock('@/features/auth/session', () => ({
  requireRole: async () => ({ id: 'admin-1', name: 'Admin', username: 'admin', role: 'ADMIN' }),
}));

import { hash } from 'bcryptjs';
import { getPrisma } from '@/features/shared/db';
import { initialActionState } from '@/features/shared/action-state';
import { updateUserAction, resetUserPasswordAction } from './actions';

const prisma = getPrisma();
const suffix = `usr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

function uname(name: string) {
  return `${name}_${suffix}`
    .slice(0, 32)
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '_');
}

async function cleanup() {
  await prisma.loginAttempt.deleteMany({ where: { username: { contains: suffix } } });
  await prisma.user.deleteMany({ where: { username: { contains: suffix } } });
}

describe('user admin guard actions', () => {
  beforeEach(async () => {
    redirectMock.mockClear();
    revalidateMock.mockClear();
    notFoundMock.mockClear();
    await cleanup();
  });

  afterAll(async () => {
    await cleanup();
  });

  it('blocks locking the last active admin', async () => {
    const admin = await prisma.user.create({
      data: {
        username: uname('admin'),
        name: 'Admin',
        passwordHash: await hash('password123', 4),
        role: 'ADMIN',
        locked: false,
      },
    });
    const fd = new FormData();
    fd.set('userId', admin.id);
    fd.set('name', 'Admin');
    fd.set('role', 'ADMIN');
    fd.set('locked', 'true');
    const state = await updateUserAction(initialActionState, fd);
    expect(state.ok).toBe(false);
    expect(state.message).toMatch(/admin cuối cùng/i);
    const after = await prisma.user.findUniqueOrThrow({ where: { id: admin.id } });
    expect(after.locked).toBe(false);
  });

  it('blocks demoting the last active admin', async () => {
    const admin = await prisma.user.create({
      data: {
        username: uname('admin2'),
        name: 'Admin2',
        passwordHash: await hash('password123', 4),
        role: 'ADMIN',
        locked: false,
      },
    });
    const fd = new FormData();
    fd.set('userId', admin.id);
    fd.set('name', 'Admin2');
    fd.set('role', 'TEACHER');
    fd.set('locked', 'false');
    const state = await updateUserAction(initialActionState, fd);
    expect(state.ok).toBe(false);
    expect(state.message).toMatch(/admin cuối cùng/i);
    const after = await prisma.user.findUniqueOrThrow({ where: { id: admin.id } });
    expect(after.role).toBe('ADMIN');
  });

  it('allows locking admin when another active admin exists and bumps sessionVersion', async () => {
    const a1 = await prisma.user.create({
      data: {
        username: uname('a1'),
        name: 'A1',
        passwordHash: await hash('password123', 4),
        role: 'ADMIN',
        locked: false,
        sessionVersion: 0,
      },
    });
    await prisma.user.create({
      data: {
        username: uname('a2'),
        name: 'A2',
        passwordHash: await hash('password123', 4),
        role: 'ADMIN',
        locked: false,
      },
    });
    const fd = new FormData();
    fd.set('userId', a1.id);
    fd.set('name', 'A1');
    fd.set('role', 'ADMIN');
    fd.set('locked', 'true');
    const state = await updateUserAction(initialActionState, fd);
    expect(state.ok).toBe(true);
    const after = await prisma.user.findUniqueOrThrow({ where: { id: a1.id } });
    expect(after.locked).toBe(true);
    expect(after.sessionVersion).toBe(1);
  });

  it('reset password bumps sessionVersion and rejects missing user', async () => {
    const user = await prisma.user.create({
      data: {
        username: uname('reset'),
        name: 'Reset',
        passwordHash: await hash('password123', 4),
        role: 'TEACHER',
        sessionVersion: 2,
      },
    });
    const fd = new FormData();
    fd.set('userId', user.id);
    fd.set('password', 'new-password-123');
    const state = await resetUserPasswordAction(initialActionState, fd);
    expect(state.ok).toBe(true);
    const after = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(after.sessionVersion).toBe(3);

    const bad = new FormData();
    bad.set('userId', 'missing-user');
    bad.set('password', 'new-password-123');
    await expect(resetUserPasswordAction(initialActionState, bad)).rejects.toThrow(
      'NEXT_NOT_FOUND',
    );
  });
});
