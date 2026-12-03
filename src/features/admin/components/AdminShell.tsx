import type { ReactNode } from 'react';
import { AppShell } from '@/features/shared/components/AppShell';
import { LogoutButton } from '@/features/auth/components/LogoutButton';

const navItems = [{ href: '/admin/users', label: 'Người dùng' }];

export function AdminShell({
  children,
  title,
  userName,
}: {
  children: ReactNode;
  title: string;
  userName: string;
}) {
  return (
    <AppShell title={title} navLabel="Điều hướng quản trị" navItems={navItems} userName={userName}>
      {children}
    </AppShell>
  );
}
