import type { ReactNode } from 'react';
import type { StatusTone } from '@/constants/statuses';

const toneClass = {
  success: 'bg-[var(--color-success)] text-[var(--color-surface)]',
  warning: 'bg-[var(--color-warning)] text-[var(--color-surface)]',
  danger: 'bg-[var(--color-error)] text-[var(--color-surface)]',
  neutral: 'bg-[var(--color-neutral-200)] text-[var(--color-neutral-900)]',
} as const;

export function StatusBadge({
  tone,
  children,
}: {
  tone: StatusTone;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ${toneClass[tone]}`}
    >
      {children}
    </span>
  );
}
