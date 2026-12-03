import { notFound } from 'next/navigation';
import { LockedResultScreen } from '@/features/attempts/components/LockedResultScreen';
import { ResultSummary } from '@/features/attempts/components/ResultSummary';
import { ResultTable } from '@/features/attempts/components/ResultTable';
import { getMockAttempt } from '@/features/attempts/mocks/attempts';
import { getMockResult, getMockResultStats } from '@/features/attempts/mocks/results';
import { getMockExam } from '@/features/exams/mocks/exams';
import { StudentHeader } from '@/features/shared/components/StudentHeader';
import { requireRole } from '@/features/auth/session';

// Trang đọc params/searchParams ở server để HTML có nội dung state ngay.
export const instant = false;

type Props = {
  params: Promise<{ attemptId: string }>;
  searchParams: Promise<{ state?: string | string[] }>;
};

export default async function ResultPage({ params, searchParams }: Props) {
  const { attemptId } = await params;
  const { state } = await searchParams;

  const attempt = getMockAttempt(attemptId);
  if (!attempt) notFound();
  const result = getMockResult(attempt.id);
  if (!result) notFound();

  const locked = state === 'locked';
  const session = await requireRole('STUDENT');

  return (
    <main className="min-h-screen bg-[var(--color-neutral-50)] pb-10">
      <StudentHeader title="Kết quả bài làm" userName={session.name} showBack />
      <div className="mx-auto max-w-5xl px-4 py-6">
        {locked ? (
          <LockedResultScreen
            result={result}
            examTitle={getMockExam(attempt.examId)?.title ?? 'Bài làm'}
            revealAtLabel="17:00 · 26/11/2026"
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-[320px_minmax(0,1fr)]">
            <ResultSummary result={result} locked={locked} stats={getMockResultStats(attempt.id)} />
            <ResultTable result={result} />
          </div>
        )}
      </div>
    </main>
  );
}
