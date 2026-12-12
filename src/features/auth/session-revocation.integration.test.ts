import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { initialActionState } from '@/features/shared/action-state';
import { sessionCookieJar, signSessionFor, testAuthSecret } from '@/test/session-fixture';

vi.mock('server-only', () => ({}));
const nav = vi.hoisted(() => {
  const notFoundError = new Error('NEXT_NOT_FOUND');
  const redirectError = new Error('NEXT_REDIRECT');
  return {
    notFoundError,
    redirectError,
    notFound: () => {
      throw notFoundError;
    },
    redirect: () => {
      throw redirectError;
    },
  };
});
vi.mock('next/navigation', () => ({ notFound: nav.notFound, redirect: nav.redirect }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/headers', async () => {
  const mod = await import('@/test/session-fixture');
  return { cookies: async () => mod.sessionCookieJar.adapter() };
});

vi.stubEnv('AUTH_SECRET', testAuthSecret);

import { getSession } from '@/features/auth/session';
import { logoutAction } from '@/features/auth/actions';
import { resetUserPasswordAction, updateUserAction } from '@/features/users/actions';
import { getPrisma } from '@/features/shared/db';

const prisma = getPrisma();
const suffix = 'k8rev_' + Date.now();

async function createUser(id: string, role: 'ADMIN' | 'STUDENT', name: string) {
  return prisma.user.create({
    data: {
      id,
      username: (name + '_' + suffix).toLowerCase().slice(0, 32),
      name,
      passwordHash: 'hash',
      role,
      sessionVersion: 0,
    },
  });
}

async function setActor(adminId: string) {
  sessionCookieJar.setToken(await signSessionFor({ id: adminId, sessionVersion: 0 }));
}

async function oldSessionMustBeDead(oldToken: string) {
  sessionCookieJar.setToken(oldToken);
  expect(await getSession()).toBeNull();
}

async function cleanup() {
  await prisma.user.deleteMany({ where: { username: { contains: suffix } } });
}

describe('session revocation on next request (K8)', () => {
  beforeAll(async () => {
    await cleanup();
  });

  afterAll(async () => {
    await cleanup();
    sessionCookieJar.clear();
  });

  it('revokes old session after lock', async () => {
    const admin = await createUser('admin_lock_' + suffix, 'ADMIN', 'Admin Lock');
    const target = await createUser('target_lock_' + suffix, 'STUDENT', 'Target Lock');
    const oldToken = await signSessionFor({ id: target.id, sessionVersion: 0 });
    await setActor(admin.id);

    const fd = new FormData();
    fd.set('userId', target.id);
    fd.set('name', 'Target Lock');
    fd.set('role', 'STUDENT');
    fd.set('locked', 'true');

    const state = await updateUserAction(initialActionState, fd);
    expect(state.ok).toBe(true);
    await oldSessionMustBeDead(oldToken);
  });

  it('revokes old session after role change and accepts new role token', async () => {
    const admin = await createUser('admin_role_' + suffix, 'ADMIN', 'Admin Role');
    const target = await createUser('target_role_' + suffix, 'STUDENT', 'Target Role');
    const oldToken = await signSessionFor({ id: target.id, sessionVersion: 0 });
    await setActor(admin.id);

    const fd = new FormData();
    fd.set('userId', target.id);
    fd.set('name', 'Target Role');
    fd.set('role', 'TEACHER');
    fd.set('locked', 'false');

    const state = await updateUserAction(initialActionState, fd);
    expect(state.ok).toBe(true);
    await oldSessionMustBeDead(oldToken);

    sessionCookieJar.setToken(await signSessionFor({ id: target.id, sessionVersion: 1 }));
    expect((await getSession())?.role).toBe('TEACHER');
  });

  it('revokes old session after password reset', async () => {
    const admin = await createUser('admin_reset_' + suffix, 'ADMIN', 'Admin Reset');
    const target = await createUser('target_reset_' + suffix, 'STUDENT', 'Target Reset');
    const oldToken = await signSessionFor({ id: target.id, sessionVersion: 0 });
    await setActor(admin.id);

    const fd = new FormData();
    fd.set('userId', target.id);
    fd.set('password', 'new-password-123');

    const state = await resetUserPasswordAction(initialActionState, fd);
    expect(state.ok).toBe(true);
    await oldSessionMustBeDead(oldToken);
  });

  it('logout revokes every session of the user (global logout, C3 Option B)', async () => {
    const user = await createUser('logout_' + suffix, 'STUDENT', 'Logout Global');
    const laptopToken = await signSessionFor({ id: user.id, sessionVersion: 0 });
    const phoneToken = await signSessionFor({ id: user.id, sessionVersion: 0 });

    sessionCookieJar.setToken(laptopToken);
    expect(await getSession()).not.toBeNull();

    await expect(logoutAction()).rejects.toThrow('NEXT_REDIRECT');

    const updated = await prisma.user.findUnique({ where: { id: user.id } });
    expect(updated?.sessionVersion).toBe(1);

    await oldSessionMustBeDead(laptopToken);
    await oldSessionMustBeDead(phoneToken);

    sessionCookieJar.setToken(await signSessionFor({ id: user.id, sessionVersion: 1 }));
    expect((await getSession())?.id).toBe(user.id);
  });

  it('logout route revokes sessions and clears the cookie (path the UI uses)', async () => {
    const user = await createUser('logout_route_' + suffix, 'STUDENT', 'Logout Route');
    const token = await signSessionFor({ id: user.id, sessionVersion: 0 });
    sessionCookieJar.setToken(token);

    const { POST } = await import('@/app/api/auth/logout/route');
    const response = await POST(
      new Request('http://localhost/api/auth/logout', { method: 'POST' }),
    );

    expect(response.status).toBe(200);
    expect(sessionCookieJar.getToken()).toBeUndefined();
    const updated = await prisma.user.findUnique({ where: { id: user.id } });
    expect(updated?.sessionVersion).toBe(1);
    await oldSessionMustBeDead(token);
  });
});
