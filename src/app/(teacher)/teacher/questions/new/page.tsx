import { requireRole } from '@/features/auth/session';
import { QuestionEditor } from '@/features/questions/components/QuestionEditor';
import { PageHeader } from '@/features/shared/components/PageHeader';
import { SectionCard } from '@/features/shared/components/SectionCard';

export const instant = false;

export default async function NewQuestionPage() {
  await requireRole('TEACHER');
  return (
    <div className="space-y-4">
      <PageHeader title="Tạo câu hỏi" />
      <SectionCard title="Nội dung câu hỏi">
        <QuestionEditor />
      </SectionCard>
    </div>
  );
}
