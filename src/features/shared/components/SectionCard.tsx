import type { ReactNode } from 'react';

export function SectionCard({
  title,
  meta,
  children,
}: {
  title: string;
  meta?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] px-4 py-3">
        <h2 className="font-mono text-sm uppercase tracking-[0.08em] text-[var(--color-neutral-900)]">
          {title}
        </h2>
        {meta !== undefined && (
          <div className="text-xs text-[var(--color-neutral-600)]">{meta}</div>
        )}
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}
