'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { createClassAction } from '@/features/classes/actions';
import type { ClassSummary } from '@/features/classes/queries';
import { DataTable } from '@/features/shared/components/DataTable';
import { PageHeader } from '@/features/shared/components/PageHeader';
import { SectionCard } from '@/features/shared/components/SectionCard';
import { cell, control, field, link, primaryButton } from '@/features/shared/components/ui';
import { initialActionState } from '@/features/shared/action-state';

const errorText = 'text-sm text-[var(--color-error)]';

export function ClassList({ classes }: { classes: ClassSummary[] }) {
  const [state, action, pending] = useActionState(createClassAction, initialActionState);
  const view = classes.length === 0 ? 'empty' : 'default';
  const titleLink = (item: ClassSummary) => (
    <Link href={`/teacher/classes/${item.id}`} className={link}>
      {item.name}
    </Link>
  );

  return (
    <div className="space-y-4">
      <PageHeader title="Lớp học" />
      <SectionCard title="Tạo lớp">
        <form action={action} className="space-y-3">
          <div>
            <label className={field}>
              Tên lớp
              <input
                name="name"
                required
                maxLength={100}
                aria-invalid={Boolean(state.fieldErrors.name)}
                aria-describedby={state.fieldErrors.name ? 'class-name-error' : undefined}
                className={`${control} w-full`}
              />
            </label>
            {state.fieldErrors.name && (
              <p id="class-name-error" role="alert" className={errorText}>
                {state.fieldErrors.name.join(' ')}
              </p>
            )}
          </div>
          <button
            type="submit"
            disabled={pending}
            className={`${primaryButton} disabled:opacity-60`}
          >
            {pending ? 'Đang lưu...' : 'Tạo lớp'}
          </button>
          {state.message && (
            <p
              role={state.ok ? 'status' : 'alert'}
              className={`text-sm ${state.ok ? 'text-[var(--color-success)]' : errorText}`}
            >
              {state.message}
            </p>
          )}
        </form>
      </SectionCard>
      <DataTable
        title="Danh sách lớp"
        sectionTitle="Bảng lớp học"
        headings={['Lớp', 'Số thành viên', 'Số đề']}
        rows={classes}
        rowKey={(item) => item.id}
        renderCells={(item) => [titleLink(item), item.memberCount, item.examCount]}
        renderCard={(item) => (
          <>
            {titleLink(item)}
            <p className={cell}>
              {item.memberCount} thành viên · {item.examCount} đề
            </p>
          </>
        )}
        view={view}
        emptyMessage="Chưa có lớp"
        errorMessage="Không tải được dữ liệu"
      />
    </div>
  );
}
