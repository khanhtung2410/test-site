import type { ReactNode } from 'react';
import { requireRole } from '@/features/auth/session';
import { ServiceWorkerRegistration } from '@/features/shared/components/ServiceWorkerRegistration';

export const instant = false;

export default async function StudentLayout({ children }: { children: ReactNode }) {
  await requireRole('STUDENT');
  return (
    <>
      <ServiceWorkerRegistration />
      {children}
    </>
  );
}
