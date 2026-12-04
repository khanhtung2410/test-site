import Link from 'next/link';
import { pageTitle, primaryButton } from '@/features/shared/components/ui';
import type { Result } from '@/features/shared/domain/types';
import { formatDuration, formatSubmittedAt } from '@/features/shared/lib/format';
import { attemptStatus, getAttemptStatusConfig } from '@/constants/statuses';

const card =
  'rounded-2xl border border-[var(--color-neutral-200)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-card)]';

export function ResultSummary({ result }: { result: Result }) {
  const locked = !result.canReviewAnswers;
  const badge = locked
    ? 'Điểm đã có · Chờ mở đáp án'
    : getAttemptStatusConfig(attemptStatus[result.status]).label;
  const badgeStyle = locked
    ? 'bg-[var(--color-warning)] text-[var(--color-surface)]'
    : 'bg-[var(--color-success)] text-[var(--color-surface)]';
  const stats = [
    { value: result.correctCount ?? '—', label: 'Câu đúng', tone: 'text-[var(--color-success)]' },
    { value: result.wrongCount ?? '—', label: 'Câu sai', tone: 'text-[var(--color-error)]' },
    { value: formatDuration(result.durationSeconds), label: 'Thời gian', tone: pageTitle },
  ];

  return (
    <section aria-label="Tổng hợp kết quả" className="space-y-4">
      <div className={card}>
        <p className="text-center text-sm text-[var(--color-neutral-600)]">{result.examTitle}</p>
        <p className="mt-2 text-center text-5xl font-bold text-[var(--color-primary)]">
          {result.score}/{result.maxScore}
        </p>
        <p
          role="status"
          className={`mx-auto mt-3 flex w-fit items-center gap-1 rounded-full px-3 py-1 text-sm font-medium ${badgeStyle}`}
        >
          <span aria-hidden="true">{locked ? '⌛' : '✓'}</span>
          {badge}
        </p>
        <p className="mt-3 text-center text-sm text-[var(--color-neutral-600)]">
          Nộp lúc {formatSubmittedAt(result.submittedAt)}
        </p>
      </div>
      <div className={`${card} flex justify-around gap-2 text-center`}>
        {stats.map((item) => (
          <div key={item.label}>
            <p className={`text-2xl font-semibold ${item.tone}`}>{item.value}</p>
            <p className="text-xs text-[var(--color-neutral-600)]">{item.label}</p>
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-2">
        <Link href="/exams" className={primaryButton}>
          Về danh sách đề
        </Link>
      </div>
    </section>
  );
}
