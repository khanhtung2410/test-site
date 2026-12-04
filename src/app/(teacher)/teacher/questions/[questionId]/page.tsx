import { notFound } from 'next/navigation';
import { QuestionEditor } from '@/features/questions/components/QuestionEditor';
import { PageHeader } from '@/features/shared/components/PageHeader';
import { SectionCard } from '@/features/shared/components/SectionCard';
import { getTeacherQuestion } from '@/features/questions/queries';

// Trang đọc params ở server; id lạ dùng màn 404 chung.
export const instant = false;

type Props = {
  params: Promise<{ questionId: string }>;
};

export default async function QuestionDetailPage({ params }: Props) {
  const { questionId } = await params;
  const question = await getTeacherQuestion(questionId);
  if (!question) notFound();

  return (
    <div className="space-y-4">
      <PageHeader title="Sửa câu hỏi" />
      <SectionCard title="Thông tin câu hỏi">
        <QuestionEditor question={question} />
      </SectionCard>
    </div>
  );
}
