import { Suspense } from 'react';
import { requireRole } from '@/features/auth/session';
import { ExamsClient } from '@/app/(student)/exams/exams-client';

type ExamsPageProps = {
  searchParams: Promise<{ state?: string | string[] }>;
};

export default async function ExamsPage({ searchParams }: ExamsPageProps) {
  const session = await requireRole('STUDENT');
  return (
    <Suspense fallback={<p className="p-4 text-sm">Đang tải danh sách đề...</p>}>
      <ExamsClient session={session} searchParams={searchParams} />
    </Suspense>
  );
}
