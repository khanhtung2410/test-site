import Link from 'next/link';
import { getAttemptStatusConfig } from '@/constants/statuses';
import { listStudentResults } from '@/features/attempts/queries';
import { QueuedAnswersCleanup } from '@/features/attempts/components/QueuedAnswersCleanup';
import { StudentHeader } from '@/features/shared/components/StudentHeader';
import { requireRole } from '@/features/auth/session';

function formatDate(value: string | null): string {
  if (!value) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(new Date(value));
}

export default async function StudentResultsPage() {
  const session = await requireRole('STUDENT');
  const results = await listStudentResults();

  return (
    <main className="min-h-screen bg-[var(--color-neutral-50)] pb-10">
      <QueuedAnswersCleanup />
      <StudentHeader title="Kết quả của tôi" userName={session.name} showBack />
      <section className="mx-auto max-w-5xl space-y-3 px-4 py-6" aria-labelledby="results-heading">
        <h2 id="results-heading" className="text-lg font-semibold">
          Lịch sử làm bài
        </h2>
        {results.length ? (
          <ul className="space-y-3">
            {results.map((result) => (
              <li
                key={result.id}
                className="rounded-2xl border border-[var(--color-neutral-200)] bg-[var(--color-surface)] p-4"
              >
                <Link
                  href={`/attempts/${result.id}/result`}
                  className="text-base font-semibold text-[var(--color-primary)] underline"
                >
                  {result.examTitle}
                </Link>
                <p className="mt-1 text-sm text-[var(--color-neutral-600)]">
                  {getAttemptStatusConfig(result.status).label} ·{' '}
                  {result.score === null
                    ? 'Chưa có điểm'
                    : `${result.score}/${result.maxScore} điểm`}{' '}
                  · {formatDate(result.submittedAt)}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p role="status" className="rounded-2xl bg-[var(--color-surface)] p-4 text-sm">
            Bạn chưa có kết quả bài làm.
          </p>
        )}
      </section>
    </main>
  );
}
