import type { ReactNode } from 'react';
import { requireRole } from '@/features/auth/session';
import { TeacherShell } from '@/features/teacher/components/TeacherShell';

export const instant = false;

export default async function TeacherLayout({ children }: { children: ReactNode }) {
  const session = await requireRole('TEACHER');
  return (
    <TeacherShell title="Giáo viên" userName={session.name}>
      {children}
    </TeacherShell>
  );
}
