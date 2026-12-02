import { notFound, redirect } from 'next/navigation';
import type { Role } from '@/constants/roles';

export const PERMISSIONS = [
  'auth.login',
  'auth.logout',
  'users.list',
  'users.create',
  'users.update',
  'users.updateRole',
  'users.lock',
  'users.resetPassword',
  'questions.list',
  'questions.create',
  'questions.update',
  'questions.archive',
  'exams.list',
  'exams.create',
  'exams.update',
  'results.read',
  'attempts.start',
  'attempts.save',
  'attempts.submit',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const ALL_ROLES: readonly Role[] = ['ADMIN', 'TEACHER', 'STUDENT'];

const ROLE_PERMISSIONS: Record<Permission, readonly Role[]> = {
  'auth.login': ALL_ROLES,
  'auth.logout': ALL_ROLES,
  'users.list': ['ADMIN'],
  'users.create': ['ADMIN'],
  'users.update': ['ADMIN'],
  'users.updateRole': ['ADMIN'],
  'users.lock': ['ADMIN'],
  'users.resetPassword': ['ADMIN'],
  'questions.list': ['TEACHER'],
  'questions.create': ['TEACHER'],
  'questions.update': ['TEACHER'],
  'questions.archive': ['TEACHER'],
  'exams.list': ['TEACHER', 'STUDENT'],
  'exams.create': ['TEACHER'],
  'exams.update': ['TEACHER'],
  'results.read': ['TEACHER', 'STUDENT'],
  'attempts.start': ['STUDENT'],
  'attempts.save': ['STUDENT'],
  'attempts.submit': ['STUDENT'],
};

export function can(role: Role, action: Permission): boolean {
  return ROLE_PERMISSIONS[action].includes(role);
}

export async function requirePermission(
  session: { role: Role } | null,
  action: Permission,
): Promise<void> {
  if (!session) {
    redirect('/login');
    return;
  }
  if (!can(session.role, action)) {
    notFound();
  }
}
