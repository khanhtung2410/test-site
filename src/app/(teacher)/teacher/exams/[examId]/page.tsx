import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ExamCreateForm } from '@/features/teacher/components/ExamCreateForm';
import { PageHeader } from '@/features/shared/components/PageHeader';
import { SectionCard } from '@/features/shared/components/SectionCard';
import { StatusBadge } from '@/features/shared/components/StatusBadge';
import { primaryButton } from '@/features/shared/components/ui';
import { QUESTION_TYPE_LABEL, getExamStatusConfig } from '@/constants/statuses';
import { getTeacherExam } from '@/features/exams/queries';
import { listTeacherClassOptions } from '@/features/classes/queries';
import { listTeacherQuestions } from '@/features/questions/queries';

export const instant = false;

type Props = {
  params: Promise<{ examId: string }>;
  searchParams: Promise<{ mode?: string | string[] }>;
};

export default async function ExamDetailPage({ params, searchParams }: Props) {
  const { examId } = await params;
  const { mode } = await searchParams;
  const exam = await getTeacherExam(examId);
  if (!exam) notFound();

  if (mode === 'edit') {
    const [questions, classes] = await Promise.all([
      listTeacherQuestions(),
      listTeacherClassOptions(),
    ]);
    return <ExamCreateForm exam={exam} questions={questions} classes={classes} />;
  }

  const status = getExamStatusConfig(exam.status);

  return (
    <div className="space-y-4">
      <PageHeader title="Chi tiết đề thi" />
      <SectionCard title="Thông tin đề thi">
        <div className="space-y-3">
          <h3 className="text-lg font-medium">{exam.title}</h3>
          <p className="flex flex-wrap items-center gap-2 text-sm text-[var(--color-neutral-600)]">
            {exam.durationMinutes} phút · {exam.questions.length} câu · {exam.maxScore} điểm ·
            <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
          </p>
          <p className="text-sm text-[var(--color-neutral-600)]">
            Từ <time dateTime={exam.opensAt}>{exam.opensAt.slice(0, 10)}</time> đến{' '}
            <time dateTime={exam.closesAt}>{exam.closesAt.slice(0, 10)}</time>
          </p>
          <p className="text-sm text-[var(--color-neutral-600)]">
            Lớp:{' '}
            {exam.classes.length > 0
              ? exam.classes.map((item) => item.name).join(', ')
              : 'Công khai'}
          </p>
          <h4 className="font-semibold">Câu hỏi trong đề ({exam.questions.length})</h4>
          <ol className="list-decimal space-y-1 pl-5 text-sm">
            {exam.questions.map((question) => (
              <li key={question.id}>
                {question.prompt} · {QUESTION_TYPE_LABEL[question.type]} · {question.points} điểm
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/teacher/exams/${exam.id}/results`}
              className={`${primaryButton} inline-flex items-center`}
            >
              Kết quả
            </Link>
            <Link
              href={`/teacher/exams/${exam.id}?mode=edit`}
              className={`${primaryButton} inline-flex items-center`}
            >
              Sửa đề
            </Link>
          </div>
        </div>
      </SectionCard>
    </div>
  );
}
