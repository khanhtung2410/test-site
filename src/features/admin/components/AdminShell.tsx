import type { ReactNode } from 'react';
import { AppShell } from '@/features/shared/components/AppShell';

const navItems = [
  { href: '/admin/users', label: 'Người dùng' },
  { href: '/admin/users/u-1', label: 'Chi tiết tài khoản' },
];

export function AdminShell({ children, title }: { children: ReactNode; title: string }) {
  return (
    <AppShell title={title} role="admin" navLabel="Điều hướng quản trị" navItems={navItems}>
      {children}
    </AppShell>
  );
}
