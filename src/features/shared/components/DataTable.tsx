import type { ReactNode } from 'react';
import { PageHeader } from '@/features/shared/components/PageHeader';
import { SectionCard } from '@/features/shared/components/SectionCard';
import { cell } from '@/features/shared/components/ui';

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
  sectionTitle?: string;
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
  sectionTitle,
  actions,
  children,
}: DataTableProps<T>) {
  return (
    <div className="space-y-4">
      <PageHeader title={title} actions={actions} />
      <SectionCard title={sectionTitle ?? title} flush>
        {view !== 'default' ? (
          <p role={view === 'error' ? 'alert' : 'status'} className="p-4 text-sm">
            {view === 'error' ? errorMessage : emptyMessage}
          </p>
        ) : (
          <>
            {children !== undefined && <div className="p-4">{children}</div>}
            <table className="hidden w-full border-collapse text-left md:table">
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
            <ul className="space-y-2 p-3 md:hidden">
              {rows.map((row) => (
                <li key={rowKey(row)} className="rounded-lg bg-[var(--color-neutral-50)] p-3">
                  {renderCard(row)}
                </li>
              ))}
            </ul>
          </>
        )}
      </SectionCard>
    </div>
  );
}
