import type { ReactNode } from 'react';

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="font-[family-name:var(--font-heading)] text-2xl uppercase tracking-[0.08em] text-[var(--color-neutral-900)]">
          {title}
        </h1>
        {description !== undefined && (
          <p className="mt-1 text-sm text-[var(--color-neutral-600)]">{description}</p>
        )}
      </div>
      {actions !== undefined && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
