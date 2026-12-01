import Link from 'next/link';
import { pageTitle, primaryButton, secondaryButton } from '@/features/shared/components/ui';
import type { Result } from '@/features/shared/domain/types';
import { attemptStatus, getAttemptStatusConfig } from '@/constants/statuses';

const card =
  'mx-auto max-w-xl rounded-2xl border border-[var(--color-neutral-200)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-card)]';
const cellLabel = 'px-4 py-3 font-normal text-[var(--color-neutral-600)]';
const cellValue = 'px-4 py-3 text-right font-medium text-[var(--color-neutral-900)]';

function formatSubmittedAt(value: string): string {
  const date = new Date(value);
  const hours = String(date.getUTCHours()).padStart(2, '0');
  const minutes = String(date.getUTCMinutes()).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${hours}:${minutes}, ${day}/${month}/${date.getUTCFullYear()}`;
}

export function LockedResultScreen({
  result,
  examTitle,
  revealAtLabel,
}: {
  result: Result;
  examTitle: string;
  revealAtLabel: string;
}) {
  return (
    <section aria-label="Điểm có ngay, đáp án chờ mở" className={card}>
      <div className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-full">
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-full bg-[var(--color-warning)] opacity-10"
        />
        <svg
          aria-hidden="true"
          className="relative h-8 w-8 text-[var(--color-warning)]"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
      </div>
      <h2 className={`mt-4 ${pageTitle}`}>Điểm có ngay, đáp án chờ mở</h2>
      <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[var(--color-neutral-600)]">
        Bạn đã nộp bài “{examTitle}” lúc {formatSubmittedAt(result.submittedAt)}. Điểm{' '}
        {result.score}/{result.maxScore} đã có ngay. Đáp án đúng chỉ mở sau khi đề đóng và bật{' '}
        <span className="font-medium">allowReview</span>.
      </p>
      <div className="mt-6 overflow-hidden rounded-2xl border border-[var(--color-neutral-200)] bg-[var(--color-surface)] text-left">
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">Trạng thái mở đáp án</caption>
          <tbody>
            <tr className="border-b border-[var(--color-neutral-200)]">
              <th scope="row" className={cellLabel}>
                Trạng thái
              </th>
              <td className={`${cellValue} text-[var(--color-warning)]`}>
                {getAttemptStatusConfig(attemptStatus.SUBMITTED).label} · Điểm đã có
              </td>
            </tr>
            <tr>
              <th scope="row" className={cellLabel}>
                Mở đáp án lúc
              </th>
              <td className={cellValue}>{revealAtLabel}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
        <button
          type="button"
          disabled
          className={`${secondaryButton} disabled:cursor-not-allowed disabled:opacity-60`}
        >
          Xem lại bài làm
        </button>
        <Link href="/exams" className={primaryButton}>
          Về danh sách đề
        </Link>
      </div>
    </section>
  );
}
