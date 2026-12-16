import type { ReactNode } from 'react';
import { AppShell } from '@/features/shared/components/AppShell';

const navItems = [
  { href: '/teacher/questions', label: 'Ngân hàng câu hỏi' },
  { href: '/teacher/exams', label: 'Danh sách đề thi' },
  { href: '/teacher/classes', label: 'Lớp học' },
];

export function TeacherShell({
  children,
  title,
  userName,
}: {
  children: ReactNode;
  title: string;
  userName: string;
}) {
  return (
    <AppShell title={title} navLabel="Điều hướng giáo viên" navItems={navItems} userName={userName}>
      {children}
    </AppShell>
  );
}
