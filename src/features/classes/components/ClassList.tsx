'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { createClassAction } from '@/features/classes/actions';
import type { ActionState } from '@/features/shared/action-state';
import { DataTable } from '@/features/shared/components/DataTable';
import { PageHeader } from '@/features/shared/components/PageHeader';
import { SectionCard } from '@/features/shared/components/SectionCard';
import { cell, control, field, link, primaryButton } from '@/features/shared/components/ui';
import { initialActionState } from '@/features/shared/action-state';

const errorText = 'text-sm text-[var(--color-error)]';

type ClassAction = (previousState: ActionState, formData: FormData) => Promise<ActionState>;

type ClassListItem = {
  id: string;
  name: string;
  memberCount: number;
  examCount: number;
  ownerName?: string;
};

export function ClassList({
  classes,
  basePath = '/teacher/classes',
  createAction = createClassAction,
  teacherOptions,
}: {
  classes: ClassListItem[];
  basePath?: string;
  createAction?: ClassAction;
  teacherOptions?: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState(createAction, initialActionState);
  const view = classes.length === 0 ? 'empty' : 'default';
  const titleLink = (item: ClassListItem) => (
    <Link href={`${basePath}/${item.id}`} className={link}>
      {item.name}
    </Link>
  );
  const headings = teacherOptions
    ? ['Lớp', 'Giáo viên', 'Số thành viên', 'Số đề']
    : ['Lớp', 'Số thành viên', 'Số đề'];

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
          {teacherOptions && (
            <div>
              <label className={field}>
                Giáo viên phụ trách
                <select
                  name="ownerId"
                  required
                  aria-invalid={Boolean(state.fieldErrors.ownerId)}
                  aria-describedby={state.fieldErrors.ownerId ? 'class-owner-error' : undefined}
                  className={`${control} w-full`}
                  defaultValue=""
                >
                  <option value="" disabled>
                    Chọn giáo viên
                  </option>
                  {teacherOptions.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </label>
              {state.fieldErrors.ownerId && (
                <p id="class-owner-error" role="alert" className={errorText}>
                  {state.fieldErrors.ownerId.join(' ')}
                </p>
              )}
            </div>
          )}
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
        headings={headings}
        rows={classes}
        rowKey={(item) => item.id}
        renderCells={(item) =>
          teacherOptions
            ? [titleLink(item), item.ownerName ?? '', item.memberCount, item.examCount]
            : [titleLink(item), item.memberCount, item.examCount]
        }
        renderCard={(item) => (
          <>
            {titleLink(item)}
            {item.ownerName && <p className={cell}>Giáo viên: {item.ownerName}</p>}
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
