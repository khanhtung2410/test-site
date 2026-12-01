import { notFound } from 'next/navigation';
import { getMockExamDetail } from '@/features/exams/mocks/teacher-exams';
import { getMockQuestions } from '@/features/questions/mocks/questions';
import { MockActionButton } from '@/features/teacher/components/ExamTable';
import { PageHeader } from '@/features/shared/components/PageHeader';
import { SectionCard } from '@/features/shared/components/SectionCard';
import { StatusBadge } from '@/features/shared/components/StatusBadge';
import { QUESTION_TYPE_LABEL, getExamStatusConfig } from '@/constants/statuses';

// Trang đọc params ở server; id lạ dùng màn 404 chung.
export const instant = false;

type Props = {
  params: Promise<{ examId: string }>;
};

export default async function ExamDetailPage({ params }: Props) {
  const { examId } = await params;
  const exam = getMockExamDetail(examId);
  if (!exam) notFound();
  const questions = getMockQuestions().filter((question) => exam.questionIds.includes(question.id));
  const examBadge = getExamStatusConfig(exam.status === 'open');

  return (
    <div className="space-y-4">
      <PageHeader title="Chi tiết đề thi" />
      <SectionCard title="Thông tin đề thi">
        <div className="space-y-3">
          <h3 className="text-lg font-medium">{exam.title}</h3>
          <p className="flex flex-wrap items-center gap-2 text-sm text-[var(--color-neutral-600)]">
            {exam.durationMinutes} phút · {questions.length} câu · {exam.maxScore} điểm ·
            <StatusBadge tone={examBadge.tone}>{examBadge.label}</StatusBadge>
          </p>
          <p className="text-sm text-[var(--color-neutral-600)]">
            Từ <time dateTime={exam.opensAt}>{exam.opensAt.slice(0, 10)}</time> đến{' '}
            <time dateTime={exam.closesAt}>{exam.closesAt.slice(0, 10)}</time>
          </p>
          <h4 className="font-semibold">Câu hỏi trong đề ({questions.length})</h4>
          <ol className="list-decimal space-y-1 pl-5 text-sm">
            {questions.map((question) => (
              <li key={question.id}>
                {question.prompt} · {QUESTION_TYPE_LABEL[question.type]} · {question.points} điểm
              </li>
            ))}
          </ol>
          <MockActionButton label="Sửa đề" message="Sửa đề: đang mô phỏng" />
        </div>
      </SectionCard>
    </div>
  );
}
