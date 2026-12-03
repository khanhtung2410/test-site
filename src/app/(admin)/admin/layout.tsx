import type { ReactNode } from 'react';
import { requireRole } from '@/features/auth/session';
import { AdminShell } from '@/features/admin/components/AdminShell';

export const instant = false;

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const session = await requireRole('ADMIN');
  return (
    <AdminShell title="Admin" userName={session.name}>
      {children}
    </AdminShell>
  );
}
