'use client';

import Link from 'next/link';
import { getMockExam } from '@/features/exams/mocks/exams';
import { primaryButton, secondaryButton } from '@/features/shared/components/ui';
import type { Attempt } from '@/features/shared/domain/types';
import { Timer } from './Timer';

export function AttemptHeader({
  attempt,
  label,
  saved,
  timerState,
  onToggleNav,
  onExit,
  onSubmit,
}: {
  attempt: Attempt;
  label: string;
  saved: boolean;
  timerState?: string;
  onToggleNav: () => void;
  onExit: () => void;
  onSubmit: () => void;
}) {
  const title = getMockExam(attempt.examId)?.title ?? 'Bài làm';
  const badge = saved ? 'text-[var(--color-success)]' : 'text-[var(--color-warning)]';

  return (
    <header className="border-b border-[var(--color-neutral-200)] bg-[var(--color-surface)]">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-2">
        <Link
          href="/exams"
          className={`${secondaryButton} font-semibold text-[var(--color-primary)]`}
        >
          Quay lại
        </Link>
        <h1 className="min-w-0 truncate text-lg font-semibold">{title}</h1>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleNav}
            aria-label="Mở danh sách câu"
            className={`${secondaryButton} md:hidden`}
          >
            <span aria-hidden="true">▦</span> Câu
          </button>
          <span
            role="status"
            className={`inline-flex min-h-[44px] items-center gap-1 rounded-full bg-[var(--color-primary-soft)] px-3 text-sm font-medium ${badge}`}
          >
            <span aria-hidden="true">{saved ? '✓' : '!'}</span>
            {saved ? 'Đã lưu' : 'Chưa lưu'}
          </span>
          <button type="button" onClick={onExit} className={secondaryButton}>
            Lưu & thoát
          </button>
          <button type="button" onClick={onSubmit} className={primaryButton}>
            Nộp bài
          </button>
        </div>
      </div>
      <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 pb-3 text-sm">
        <span className="font-medium">{label}</span>
        <Timer
          key={timerState ?? 'default'}
          expiresAt={attempt.expiresAt}
          serverNow={attempt.serverNow}
          state={timerState}
        />
      </div>
    </header>
  );
}
