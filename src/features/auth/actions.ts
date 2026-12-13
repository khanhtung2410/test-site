'use server';

import { compare } from 'bcryptjs';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getRoleHome, createSession } from './session';
import { revokeAllSessionsForCurrentUser } from './logout';
import { getPrisma } from '@/features/shared/db';
import { getFieldErrors, loginSchema } from '@/features/shared/validation';

export type LoginState = {
  message: string;
  fieldErrors: Record<string, string[]>;
};

const invalidCredentials = 'Thông tin đăng nhập không đúng.';
const rateWindowMs = 15 * 60 * 1000;
const dummyPasswordHash = '$2b$12$C6UzMDM.H6dfI/f/IKcEe.0Vf6iQm0Qxq1tllMqHbsP0J7sBBU4d6';

export async function loginAction(
  _previousState: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const parsed = loginSchema.safeParse({
    username: formData.get('username'),
    password: formData.get('password'),
  });
  if (!parsed.success) {
    return { message: '', fieldErrors: getFieldErrors(parsed.error) };
  }

  const { username, password } = parsed.data;
  const requestHeaders = await headers();
  const ip =
    requestHeaders.get('x-real-ip') ??
    requestHeaders.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    'unknown';
  const since = new Date(Date.now() - rateWindowMs);
  const prisma = getPrisma();

  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${username}))`;

    // Create login attempt record first (atomically before password check).
    // This ensures each request creates one record, and the count naturally
    // includes it so parallel requests see the updated failure count.
    const newLoginAttempt = await tx.loginAttempt.create({
      data: { username, ip, success: false },
    });

    const [usernameFailures, ipFailures] = await Promise.all([
      tx.loginAttempt.count({
        where: { username, success: false, createdAt: { gte: since } },
      }),
      tx.loginAttempt.count({
        where: { ip, success: false, createdAt: { gte: since } },
      }),
    ]);
    if (usernameFailures >= 5 || ipFailures >= 20) {
      return { status: 'blocked' as const };
    }

    const user = await tx.user.findUnique({
      where: { username },
      select: {
        id: true,
        role: true,
        passwordHash: true,
        locked: true,
        sessionVersion: true,
      },
    });
    const passwordMatches = await compare(password, user?.passwordHash ?? dummyPasswordHash);
    const success = Boolean(user && !user.locked && passwordMatches);

    // Update the loginAttempt with the correct success value.
    await tx.loginAttempt.update({
      where: { id: newLoginAttempt.id },
      data: { success },
    });
    if (!success || !user) return { status: 'invalid' as const };
    return {
      status: 'ok' as const,
      user: { id: user.id, sessionVersion: user.sessionVersion, role: user.role },
    };
  });

  if (result.status !== 'ok') {
    return { message: invalidCredentials, fieldErrors: {} };
  }

  await createSession({ id: result.user.id, sessionVersion: result.user.sessionVersion });
  redirect(getRoleHome(result.user.role));
}

export async function logoutAction(): Promise<void> {
  const { ok } = await revokeAllSessionsForCurrentUser();
  if (!ok) throw new Error('Không đăng xuất được. Vui lòng thử lại.');
  redirect('/login');
}
