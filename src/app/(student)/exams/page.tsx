import { Suspense } from 'react';
import { requireRole } from '@/features/auth/session';
import { ExamsClient } from '@/app/(student)/exams/exams-client';

export default async function ExamsPage() {
  const session = await requireRole('STUDENT');
  return (
    <Suspense fallback={<p className="p-4 text-sm">Đang tải danh sách đề...</p>}>
      <ExamsClient session={session} />
    </Suspense>
  );
}