import type { ReactNode } from 'react';
import { AppShell } from '@/features/shared/components/AppShell';

const navItems = [
  { href: '/teacher/questions', label: 'Ngân hàng câu hỏi' },
  { href: '/teacher/questions/q-1', label: 'Chi tiết câu hỏi' },
  { href: '/teacher/exams', label: 'Danh sách đề thi' },
  { href: '/teacher/exams?mode=create', label: 'Tạo đề thi' },
  { href: '/teacher/exams/e-1/results', label: 'Kết quả làm bài' },
];

export function TeacherShell({ children, title }: { children: ReactNode; title: string }) {
  return (
    <AppShell title={title} role="teacher" navLabel="Điều hướng giáo viên" navItems={navItems}>
      {children}
    </AppShell>
  );
}
