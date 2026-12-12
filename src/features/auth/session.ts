import 'server-only';
import { SignJWT, errors, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { redirect, notFound } from 'next/navigation';
import { z } from 'zod';
import type { Role } from '@/constants/roles';
import { getPrisma } from '@/features/shared/db';

const cookieName = 'exam_session';
const sessionLifetimeSeconds = 12 * 60 * 60;

const claimsSchema = z.object({
  sub: z.string().min(1),
  sv: z.number().int().nonnegative(),
});

export const SAMPLE_AUTH_SECRET = 'dev-only-secret-change-me-0123456789abcdef';

export function getAuthSecretBytes(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || new TextEncoder().encode(secret).byteLength < 32) {
    throw new Error('AUTH_SECRET phai co it nhat 32 byte');
  }
  if (process.env.NODE_ENV === 'production' && secret === SAMPLE_AUTH_SECRET) {
    throw new Error('AUTH_SECRET khong duoc dung gia tri mau trong production');
  }
  return new TextEncoder().encode(secret);
}

function getSecret(): Uint8Array {
  return getAuthSecretBytes();
}

export type Session = {
  id: string;
  name: string;
  username: string;
  role: Role;
};

export async function createSession(user: { id: string; sessionVersion: number }): Promise<void> {
  const expiresAt = new Date(Date.now() + sessionLifetimeSeconds * 1000);
  const token = await new SignJWT({ sv: user.sessionVersion })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(Math.floor(expiresAt.getTime() / 1000))
    .sign(getSecret());

  (await cookies()).set(cookieName, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    expires: expiresAt,
  });
}

export async function deleteSession(): Promise<void> {
  (await cookies()).delete(cookieName);
}

export async function getSession(): Promise<Session | null> {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token) return null;

  let claims: unknown;
  try {
    const verified = await jwtVerify(token, getSecret(), { algorithms: ['HS256'] });
    claims = { sub: verified.payload.sub, sv: verified.payload.sv };
  } catch (error) {
    if (error instanceof errors.JOSEError) return null;
    throw error;
  }

  const parsed = claimsSchema.safeParse(claims);
  if (!parsed.success) return null;

  const user = await getPrisma().user.findUnique({
    where: { id: parsed.data.sub },
    select: {
      id: true,
      name: true,
      username: true,
      role: true,
      locked: true,
      sessionVersion: true,
    },
  });
  if (!user || user.locked || user.sessionVersion !== parsed.data.sv) return null;

  return { id: user.id, name: user.name, username: user.username, role: user.role };
}

export async function requireRole(...allowedRoles: Role[]): Promise<Session> {
  const session = await getSession();
  if (!session) redirect('/login');
  if (!allowedRoles.includes(session.role)) notFound();
  return session;
}

export function getRoleHome(role: Role): string {
  if (role === 'ADMIN') return '/admin/users';
  if (role === 'TEACHER') return '/teacher/questions';
  return '/exams';
}
