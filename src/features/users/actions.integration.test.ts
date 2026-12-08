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

import { compare, hash } from 'bcryptjs';
import { getPrisma } from '@/features/shared/db';
import { initialActionState, type ActionState } from '@/features/shared/action-state';
import { createUserAction, updateUserAction, resetUserPasswordAction } from './actions';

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

async function withOnlyActiveAdmins<T>(activeAdminIds: string[], fn: () => Promise<T>): Promise<T> {
  const { Client } = await import('pg');
  const lockClient = new Client({ connectionString: process.env.DATABASE_URL });
  await lockClient.connect();
  try {
    await lockClient.query('select pg_advisory_lock(91001)');
    const others = await prisma.user.findMany({
      where: { role: 'ADMIN', locked: false, id: { notIn: activeAdminIds } },
      select: { id: true },
    });
    if (others.length > 0) {
      await prisma.user.updateMany({
        where: { id: { in: others.map((user) => user.id) } },
        data: { locked: true },
      });
    }
    try {
      return await fn();
    } finally {
      if (others.length > 0) {
        await prisma.user.updateMany({
          where: { id: { in: others.map((user) => user.id) } },
          data: { locked: false },
        });
      }
      await lockClient.query('select pg_advisory_unlock(91001)');
    }
  } finally {
    await lockClient.end();
  }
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

  it('creates a user with the requested role and a hashed password', async () => {
    const username = uname('created');
    const fd = new FormData();
    fd.set('name', 'Giáo viên mới');
    fd.set('username', username);
    fd.set('password', 'mat-khau-123');
    fd.set('role', 'TEACHER');

    const state = await createUserAction(initialActionState, fd);

    expect(state.ok).toBe(true);
    expect(state.message).toBe('Đã tạo tài khoản.');
    expect(revalidateMock).toHaveBeenCalledWith('/admin/users');
    const created = await prisma.user.findUniqueOrThrow({ where: { username } });
    expect(created.name).toBe('Giáo viên mới');
    expect(created.role).toBe('TEACHER');
    expect(created.passwordHash).not.toBe('mat-khau-123');
    await expect(compare('mat-khau-123', created.passwordHash)).resolves.toBe(true);
  });

  it('rejects a duplicate username and keeps the original account', async () => {
    const username = uname('dup');
    await prisma.user.create({
      data: {
        username,
        name: 'Tài khoản cũ',
        passwordHash: await hash('password123', 4),
        role: 'STUDENT',
      },
    });

    const fd = new FormData();
    fd.set('name', 'Tài khoản trùng');
    fd.set('username', username);
    fd.set('password', 'mat-khau-123');
    fd.set('role', 'STUDENT');

    const state = await createUserAction(initialActionState, fd);

    expect(state.ok).toBe(false);
    expect(state.fieldErrors.username).toBeDefined();
    expect(await prisma.user.count({ where: { username } })).toBe(1);
  });

  it('rejects a password shorter than 8 characters', async () => {
    const fd = new FormData();
    fd.set('name', 'Tài khoản ngắn');
    fd.set('username', uname('short'));
    fd.set('password', 'short');
    fd.set('role', 'STUDENT');

    const state = await createUserAction(initialActionState, fd);

    expect(state.ok).toBe(false);
    expect(state.fieldErrors.password).toBeDefined();
    expect(await prisma.user.count({ where: { username: uname('short') } })).toBe(0);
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
    await withOnlyActiveAdmins([admin.id], async () => {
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
    await withOnlyActiveAdmins([admin.id], async () => {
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

  it('giữ lại đúng một admin khi hai lượt khóa chạy đồng thời', async () => {
    const a1 = await prisma.user.create({
      data: {
        username: uname('a1c'),
        name: 'A1C',
        passwordHash: await hash('password123', 4),
        role: 'ADMIN',
        locked: false,
      },
    });
    const a2 = await prisma.user.create({
      data: {
        username: uname('a2c'),
        name: 'A2C',
        passwordHash: await hash('password123', 4),
        role: 'ADMIN',
        locked: false,
      },
    });

    function fd(adminUser: { id: string; name: string }, locked: boolean) {
      const formData = new FormData();
      formData.set('userId', adminUser.id);
      formData.set('name', adminUser.name);
      formData.set('role', 'ADMIN');
      formData.set('locked', locked ? 'true' : 'false');
      return formData;
    }

    await withOnlyActiveAdmins([a1.id, a2.id], async () => {
      const results = await Promise.allSettled([
        updateUserAction(initialActionState, fd(a1, true)),
        updateUserAction(initialActionState, fd(a2, true)),
      ]);

      expect(results.every((r) => r.status === 'fulfilled')).toBe(true);
      const values = results.map((r) => (r.status === 'fulfilled' ? r.value : null));
      const okValues = values.filter((v) => v?.ok === true);
      const failValues = values.filter((v): v is ActionState => v != null && v.ok === false);
      expect(okValues.length).toBeLessThanOrEqual(1);
      for (const v of failValues) {
        expect(v.message).toMatch(/admin cuối cùng|Cập nhật đang bị tranh chấp/);
      }
      const activeAdmins = await prisma.user.count({
        where: { role: 'ADMIN', locked: false, username: { contains: suffix } },
      });
      expect(activeAdmins).toBe(1);
      const lockedCount = await prisma.user.count({
        where: { username: { in: [a1.username, a2.username] }, locked: true },
      });
      expect(lockedCount + activeAdmins).toBe(2);
    });
  });
});
