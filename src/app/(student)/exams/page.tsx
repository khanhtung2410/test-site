import { ExamsClient } from '@/app/(student)/exams/exams-client';
import { listStudentExams } from '@/features/attempts/queries';
import { requireRole } from '@/features/auth/session';

export default async function ExamsPage() {
  const session = await requireRole('STUDENT');
  const exams = await listStudentExams();
  return <ExamsClient session={session} exams={exams} />;
}
