import type { StatusConfig } from '@/constants/statuses';

export const role = {
  ADMIN: 'ADMIN',
  TEACHER: 'TEACHER',
  STUDENT: 'STUDENT',
} as const;

export type Role = (typeof role)[keyof typeof role];

export const ROLE_CONFIG: Record<Role, StatusConfig> = {
  ADMIN: { label: 'Quản trị', tone: 'warning' },
  TEACHER: { label: 'Giáo viên', tone: 'neutral' },
  STUDENT: { label: 'Học viên', tone: 'neutral' },
};

export const ROLE_OPTIONS: readonly Role[] = [role.ADMIN, role.TEACHER, role.STUDENT];

export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (Object.values(role) as readonly string[]).includes(value);
}

export function getRoleLabel(value: Role): string {
  return ROLE_CONFIG[value].label;
}
