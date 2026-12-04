import { ExamCreateForm } from '@/features/teacher/components/ExamCreateForm';
import { ExamTable } from '@/features/teacher/components/ExamTable';
import { listTeacherExams } from '@/features/exams/queries';
import { listTeacherQuestions } from '@/features/questions/queries';

export const instant = false;

type Props = {
  searchParams: Promise<{ mode?: string | string[] }>;
};

export default async function ExamsPage({ searchParams }: Props) {
  const { mode } = await searchParams;
  if (mode === 'create') {
    const questions = await listTeacherQuestions();
    return <ExamCreateForm questions={questions} />;
  }
  const exams = await listTeacherExams();
  return <ExamTable exams={exams} />;
}
