import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

const ctx = vi.hoisted(() => ({
  ip: 'test-ip',
}));

vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({
  headers: async () => new Headers({ 'x-real-ip': ctx.ip }),
}));
const redirectMock = vi.hoisted(() =>
  vi.fn((url: string) => {
    throw new Error('NEXT_REDIRECT:' + url);
  }),
);
const createSessionMock = vi.hoisted(() => vi.fn(async () => {}));
const deleteSessionMock = vi.hoisted(() => vi.fn(async () => {}));
const getSessionMock = vi.hoisted(() =>
  vi.fn<
    () => Promise<{
      id: string;
      name: string;
      username: string;
      role: 'ADMIN' | 'TEACHER' | 'STUDENT';
    } | null>
  >(async () => null),
);
vi.mock('next/navigation', () => ({
  redirect: redirectMock,
}));
vi.mock('./session', () => ({
  createSession: createSessionMock,
  deleteSession: deleteSessionMock,
  getSession: getSessionMock,
  getRoleHome: (role: string) =>
    role === 'ADMIN' ? '/admin/users' : role === 'TEACHER' ? '/teacher/questions' : '/exams',
}));

import { hash } from 'bcryptjs';
import { getPrisma } from '@/features/shared/db';
import { loginAction, logoutAction } from './actions';

const prisma = getPrisma();
const suffix = `auth_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

function username(name: string) {
  return `${name}_${suffix}`
    .slice(0, 32)
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '_');
}

async function cleanup() {
  await prisma.loginAttempt.deleteMany({ where: { username: { contains: suffix } } });
  await prisma.user.deleteMany({ where: { username: { contains: suffix } } });
}

describe('loginAction', () => {
  beforeEach(async () => {
    redirectMock.mockClear();
    createSessionMock.mockClear();
    deleteSessionMock.mockClear();
    getSessionMock.mockReset();
    getSessionMock.mockResolvedValue(null);
    ctx.ip = 'test-ip-' + suffix;
    await cleanup();
  });

  afterAll(async () => {
    await cleanup();
  });

  it('rejects invalid credentials and records failed attempt', async () => {
    const uname = username('missing');
    const fd = new FormData();
    fd.set('username', uname);
    fd.set('password', 'wrongpass1');
    const state = await loginAction({ message: '', fieldErrors: {} }, fd);
    expect(state.message).toBe('Thông tin đăng nhập không đúng.');
    expect(redirectMock).not.toHaveBeenCalled();
    const attempts = await prisma.loginAttempt.findMany({ where: { username: uname } });
    expect(attempts).toHaveLength(1);
    expect(attempts[0].success).toBe(false);
  });

  it('rate limits after 5 failed attempts for same username', async () => {
    const uname = username('ratelimit');
    const passwordHash = await hash('correct-password', 4);
    await prisma.user.create({
      data: { username: uname, name: 'Rate Limit', passwordHash, role: 'STUDENT' },
    });
    for (let i = 0; i < 5; i++) {
      const fd = new FormData();
      fd.set('username', uname);
      fd.set('password', 'wrong-password');
      await loginAction({ message: '', fieldErrors: {} }, fd);
    }
    const fd = new FormData();
    fd.set('username', uname);
    fd.set('password', 'correct-password');
    const state = await loginAction({ message: '', fieldErrors: {} }, fd);
    expect(state.message).toBe('Thông tin đăng nhập không đúng.');
    expect(redirectMock).not.toHaveBeenCalled();
    expect(createSessionMock).not.toHaveBeenCalled();
  });

  it('khong cho vuot 5 lan sai khi 10 request sai cung luc', async () => {
    const uname = username('burst');
    const passwordHash = await hash('correct-password', 4);
    await prisma.user.create({
      data: { username: uname, name: 'Burst', passwordHash, role: 'STUDENT' },
    });

    const results = await Promise.all(
      Array.from({ length: 10 }, () => {
        const fd = new FormData();
        fd.set('username', uname);
        fd.set('password', 'wrong-password');
        return loginAction({ message: '', fieldErrors: {} }, fd);
      }),
    );

    expect(results).toHaveLength(10);
    const attempts = await prisma.loginAttempt.count({
      where: { username: uname, success: false },
    });
    expect(attempts).toBe(5);
    expect(createSessionMock).not.toHaveBeenCalled();
    expect(redirectMock).not.toHaveBeenCalled();
  });

  it('khong cho vuot 20 lan sai cung IP khi nhieu username dong thoi', async () => {
    ctx.ip = 'same-ip-' + suffix;
    const since = new Date();
    await prisma.loginAttempt.createMany({
      data: Array.from({ length: 19 }, (_, i) => ({
        username: username('seed' + i),
        ip: ctx.ip,
        success: false,
        createdAt: since,
      })),
    });

    const results = await Promise.all(
      Array.from({ length: 6 }, (_, i) => {
        const fd = new FormData();
        fd.set('username', username('ipburst' + i));
        fd.set('password', 'wrong-password');
        return loginAction({ message: '', fieldErrors: {} }, fd);
      }),
    );

    expect(results).toHaveLength(6);
    const attempts = await prisma.loginAttempt.count({
      where: { ip: ctx.ip, success: false },
    });
    expect(attempts).toBe(20);
    expect(createSessionMock).not.toHaveBeenCalled();
    expect(redirectMock).not.toHaveBeenCalled();
  });
  it('rejects locked account even with correct password', async () => {
    const uname = username('locked');
    const passwordHash = await hash('correct-password', 4);
    await prisma.user.create({
      data: { username: uname, name: 'Locked', passwordHash, role: 'STUDENT', locked: true },
    });
    const fd = new FormData();
    fd.set('username', uname);
    fd.set('password', 'correct-password');
    const state = await loginAction({ message: '', fieldErrors: {} }, fd);
    expect(state.message).toBe('Thông tin đăng nhập không đúng.');
    expect(redirectMock).not.toHaveBeenCalled();
    const attempt = await prisma.loginAttempt.findFirst({
      where: { username: uname },
      orderBy: { createdAt: 'desc' },
    });
    expect(attempt?.success).toBe(false);
  });

  it('logout with no session does not throw and still clears cookie', async () => {
    getSessionMock.mockResolvedValue(null);

    await expect(logoutAction()).rejects.toThrow('NEXT_REDIRECT:/login');

    expect(deleteSessionMock).toHaveBeenCalledTimes(1);
  });

  it('logout bumps sessionVersion and still clears cookie', async () => {
    const uname = username('logout');
    const passwordHash = await hash('correct-password', 4);
    const user = await prisma.user.create({
      data: {
        username: uname,
        name: 'Logout User',
        passwordHash,
        role: 'STUDENT',
        sessionVersion: 2,
      },
    });
    getSessionMock.mockResolvedValue({
      id: user.id,
      name: 'Logout User',
      username: user.username,
      role: 'STUDENT',
    });

    await expect(logoutAction()).rejects.toThrow('NEXT_REDIRECT:/login');

    const updated = await prisma.user.findUnique({ where: { id: user.id } });
    expect(updated?.sessionVersion).toBe(3);
    expect(deleteSessionMock).toHaveBeenCalledTimes(1);
  });

  it('still clears cookie when reading the session throws (DB down)', async () => {
    getSessionMock.mockRejectedValue(new Error('db down'));

    await expect(logoutAction()).rejects.toThrow('Không đăng xuất được');

    expect(deleteSessionMock).toHaveBeenCalledTimes(1);
  });

  it('still clears cookie when the sessionVersion update fails', async () => {
    getSessionMock.mockResolvedValue({
      id: 'no-such-user-id',
      name: 'Ghost',
      username: 'ghost',
      role: 'STUDENT',
    });

    await expect(logoutAction()).rejects.toThrow('Không đăng xuất được');

    expect(deleteSessionMock).toHaveBeenCalledTimes(1);
  });
});
