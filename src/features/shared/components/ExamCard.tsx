'use client';

import Link from 'next/link';
import { primaryButton } from '@/features/shared/components/ui';
import type { StudentExam } from '@/features/shared/domain/types';
import {
  attemptsBadge as getAttemptsBadge,
  examActions,
  examWindowNotice,
} from '@/features/shared/lib/exam-card';

const SCORING_RULE = 'Câu nhiều đáp án: đúng hết mới có điểm, không trừ điểm';

const resultButton =
  'inline-flex min-h-[44px] items-center justify-center rounded-2xl border border-[var(--color-neutral-200)] px-4 py-2 text-sm font-medium text-[var(--color-primary)] hover:bg-[var(--color-primary-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)] disabled:cursor-not-allowed disabled:opacity-60';

export function ExamCard({
  exam,
  action,
  pending,
}: {
  exam: StudentExam;
  action: (formData: FormData) => void;
  pending: boolean;
}) {
  const { canStart, resumeHref, resultHref } = examActions(exam);
  const attemptsBadge = getAttemptsBadge(exam);
  const windowNotice = examWindowNotice(exam);

  return (
    <article className="flex flex-col rounded-2xl border border-[var(--color-neutral-200)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-card)]">
      <h3 className="text-lg font-semibold text-[var(--color-neutral-900)]">{exam.title}</h3>
      <p className="mt-1 text-sm text-[var(--color-neutral-600)]">
        {exam.durationMinutes} phút · {exam.questionCount} câu · {exam.maxScore} điểm
      </p>
      <p className="mt-2 inline-flex w-fit items-center rounded-full bg-[var(--color-primary-soft)] px-3 py-1 text-xs font-medium text-[var(--color-primary)]">
        {attemptsBadge}
      </p>
      {windowNotice && (
        <p className="mt-2 text-sm font-medium text-[var(--color-warning)]">{windowNotice}</p>
      )}
      <p className="mt-3 text-xs text-[var(--color-neutral-600)]">{SCORING_RULE}</p>
      <div className="mt-auto flex flex-wrap gap-2 pt-4">
        {resumeHref && (
          <Link href={resumeHref} className={primaryButton}>
            Làm tiếp
          </Link>
        )}
        {canStart && (
          <form action={action}>
            <input type="hidden" name="examId" value={exam.id} />
            <button type="submit" disabled={pending} className={primaryButton}>
              {pending ? 'Đang mở...' : 'Làm bài'}
            </button>
          </form>
        )}
        {resultHref && (
          <Link href={resultHref} className={resultButton}>
            Xem kết quả
          </Link>
        )}
      </div>
    </article>
  );
}
