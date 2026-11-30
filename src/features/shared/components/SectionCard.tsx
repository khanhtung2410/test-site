import type { ReactNode } from 'react';

export function SectionCard({
  title,
  meta,
  children,
  flush = false,
}: {
  title: string;
  meta?: ReactNode;
  children: ReactNode;
  flush?: boolean;
}) {
  const headingId = `section-${title.toLowerCase().replace(/\s+/g, '-')}`;
  return (
    <section
      aria-labelledby={headingId}
      className="overflow-hidden rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] px-4 py-3">
        <h2
          id={headingId}
          className="font-[family-name:var(--font-heading)] text-sm uppercase tracking-[0.08em] text-[var(--color-neutral-900)]"
        >
          {title}
        </h2>
        {meta !== undefined && (
          <div className="text-xs text-[var(--color-neutral-600)]">{meta}</div>
        )}
      </div>
      {flush ? children : <div className="p-4">{children}</div>}
    </section>
  );
}
