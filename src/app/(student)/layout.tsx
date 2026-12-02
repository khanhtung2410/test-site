import type { ReactNode } from 'react';
import { requireRole } from '@/features/auth/session';

export const instant = false;

export default async function StudentLayout({ children }: { children: ReactNode }) {
  await requireRole('STUDENT');
  return children;
}
