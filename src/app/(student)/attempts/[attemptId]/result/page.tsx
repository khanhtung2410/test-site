import { AttemptQueueCleanup } from '@/features/attempts/components/AttemptQueueCleanup';
import { LockedResultScreen } from '@/features/attempts/components/LockedResultScreen';
import { ResultSummary } from '@/features/attempts/components/ResultSummary';
import { ResultTable } from '@/features/attempts/components/ResultTable';
import { getStudentResult } from '@/features/attempts/queries';
import { requireRole } from '@/features/auth/session';
import { StudentHeader } from '@/features/shared/components/StudentHeader';
import { formatSubmittedAt } from '@/features/shared/lib/format';

// Trang đọc params ở server để HTML có nội dung kết quả ngay.
export const instant = false;

type Props = {
  params: Promise<{ attemptId: string }>;
};

export default async function ResultPage({ params }: Props) {
  const { attemptId } = await params;
  const session = await requireRole('STUDENT');
  const result = await getStudentResult(attemptId);
  const locked = !result.canReviewAnswers;

  return (
    <main className="min-h-screen bg-[var(--color-neutral-50)] pb-10">
      <StudentHeader title="Kết quả bài làm" userName={session.name} showBack />
      <AttemptQueueCleanup attemptId={result.attemptId} status={result.status} />
      <div className="mx-auto max-w-5xl px-4 py-6">
        {locked ? (
          <LockedResultScreen
            result={result}
            examTitle={result.examTitle}
            revealAtLabel={formatSubmittedAt(result.revealAt)}
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-[320px_minmax(0,1fr)]">
            <ResultSummary result={result} />
            <ResultTable result={result} />
          </div>
        )}
      </div>
    </main>
  );
}
