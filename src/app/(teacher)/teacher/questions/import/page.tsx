import { requireRole } from '@/features/auth/session';
import { CsvImportForm } from '@/features/questions/components/CsvImportForm';
import { PageHeader } from '@/features/shared/components/PageHeader';
import { SectionCard } from '@/features/shared/components/SectionCard';

export const instant = false;

export default async function ImportQuestionsPage() {
  await requireRole('TEACHER');
  return (
    <div className="space-y-4">
      <PageHeader title="Nhập câu hỏi từ CSV" />
      <SectionCard title="Tải file CSV">
        <CsvImportForm />
      </SectionCard>
    </div>
  );
}
