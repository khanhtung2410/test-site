import type { ReactNode } from 'react';
import { cell, pageTitle } from '@/features/shared/components/ui';

export type DataTableProps<T> = {
  headings: string[];
  rows: T[];
  rowKey: (row: T) => string;
  renderCells: (row: T) => ReactNode[];
  renderCard: (row: T) => ReactNode;
  view: 'default' | 'empty' | 'error';
  emptyMessage: string;
  errorMessage: string;
  title: string;
  actions?: ReactNode;
  children?: ReactNode;
};

export function DataTable<T>({
  headings,
  rows,
  rowKey,
  renderCells,
  renderCard,
  view,
  emptyMessage,
  errorMessage,
  title,
  actions,
  children,
}: DataTableProps<T>) {
  return (
    <section className="space-y-4">
      {actions !== undefined ? (
        <div className="flex flex-wrap items-center gap-3">
          <h1 className={pageTitle}>{title}</h1>
          {actions}
        </div>
      ) : (
        <h1 className={pageTitle}>{title}</h1>
      )}
      {children}
      {view !== 'default' ? (
        <p role={view === 'error' ? 'alert' : 'status'} className={cell}>
          {view === 'error' ? errorMessage : emptyMessage}
        </p>
      ) : (
        <>
          <table className="hidden w-full border-collapse rounded-2xl border border-[var(--color-neutral-200)] bg-[var(--color-surface)] md:table">
            <thead className="bg-[var(--color-neutral-50)]">
              <tr>
                {headings.map((heading) => (
                  <th key={heading} scope="col" className={cell}>
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={rowKey(row)} className="border-t border-[var(--color-neutral-200)]">
                  {renderCells(row).map((content, index) => (
                    <td key={index} className={cell}>
                      {content}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="space-y-2 md:hidden">
            {rows.map((row) => (
              <li
                key={rowKey(row)}
                className="rounded-2xl border border-[var(--color-neutral-200)] p-3"
              >
                {renderCard(row)}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
