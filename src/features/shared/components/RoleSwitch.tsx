'use client';

import { useRouter } from 'next/navigation';
import { getRoleLabel, type Role } from '@/constants/roles';

type RoleSwitchRole = 'student' | 'teacher' | 'admin';

const roles: { current: RoleSwitchRole; role: Role; href: string }[] = [
  { current: 'student', role: 'STUDENT', href: '/exams' },
  { current: 'teacher', role: 'TEACHER', href: '/teacher/questions' },
  { current: 'admin', role: 'ADMIN', href: '/admin/users' },
];

const base = 'min-h-[44px] rounded-2xl px-3 text-sm font-medium';
const activeClass = 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]';
const idleClass = 'text-[var(--color-neutral-600)]';

export function RoleSwitch({ current }: { current: RoleSwitchRole }) {
  const router = useRouter();

  return (
    <nav aria-label="Chuyển đổi vai trò" className="flex flex-wrap gap-1">
      {roles.map((item) => (
        <button
          key={item.current}
          type="button"
          onClick={() => router.push(item.href)}
          aria-current={item.current === current ? 'page' : undefined}
          className={`${base} ${item.current === current ? activeClass : idleClass}`}
        >
          {item.current === current && <span aria-hidden="true">✓ </span>}
          {getRoleLabel(item.role)}
        </button>
      ))}
    </nav>
  );
}
