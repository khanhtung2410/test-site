'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import {
  addClassMemberAction,
  deleteClassAction,
  removeClassMemberAction,
  renameClassAction,
} from '@/features/classes/actions';
import type { ClassDetailView } from '@/features/classes/queries';
import { PageHeader } from '@/features/shared/components/PageHeader';
import { SectionCard } from '@/features/shared/components/SectionCard';
import { control, field, hint, link, primaryButton, secondaryButton } from '@/features/shared/components/ui';
import { initialActionState } from '@/features/shared/action-state';

const errorText = 'text-sm text-[var(--color-error)]';

export function ClassDetail({ detail }: { detail: ClassDetailView }) {
  const [renameState, renameAction, renamePending] = useActionState(
    renameClassAction,
    initialActionState,
  );
  const [addState, addAction, addPending] = useActionState(addClassMemberAction, initialActionState);
  const [deleteState, deleteAction, deletePending] = useActionState(
    deleteClassAction,
    initialActionState,
  );
  const hasExams = detail.exams.length > 0;

  const remove = async (formData: FormData) => {
    await removeClassMemberAction(initialActionState, formData);
  };

  return (
    <div className="space-y-4">
      <PageHeader title={detail.name} />
      <p>
        <Link href="/teacher/classes" className={link}>
          Quay lại danh sách lớp
        </Link>
      </p>
      <SectionCard title="Đổi tên lớp">
        <form action={renameAction} className="space-y-3">
          <input type="hidden" name="classId" value={detail.id} />
          <label className={field}>
            Tên lớp
            <input
              name="name"
              required
              maxLength={100}
              defaultValue={detail.name}
              aria-invalid={Boolean(renameState.fieldErrors.name)}
              aria-describedby={renameState.fieldErrors.name ? 'rename-error' : undefined}
              className={`${control} w-full`}
            />
          </label>
          {renameState.fieldErrors.name && (
            <p id="rename-error" role="alert" className={errorText}>
              {renameState.fieldErrors.name.join(' ')}
            </p>
          )}
          <button type="submit" disabled={renamePending} className={secondaryButton}>
            {renamePending ? 'Đang lưu...' : 'Đổi tên'}
          </button>
          {renameState.message && (
            <p
              role={renameState.ok ? 'status' : 'alert'}
              className={`text-sm ${
                renameState.ok ? 'text-[var(--color-success)]' : errorText
              }`}
            >
              {renameState.message}
            </p>
          )}
        </form>
      </SectionCard>
      <SectionCard title="Thành viên">
        <div className="space-y-3">
          <form action={addAction} className="space-y-3">
            <input type="hidden" name="classId" value={detail.id} />
            <label className={field}>
              Tên đăng nhập học viên
              <input
                name="username"
                required
                maxLength={32}
                aria-invalid={Boolean(addState.fieldErrors.username)}
                aria-describedby={addState.fieldErrors.username ? 'member-error' : undefined}
                className={`${control} w-full`}
              />
            </label>
            <p className={hint}>Nhập đúng tên đăng nhập của tài khoản học viên.</p>
            {addState.fieldErrors.username && (
              <p id="member-error" role="alert" className={errorText}>
                {addState.fieldErrors.username.join(' ')}
              </p>
            )}
            <button type="submit" disabled={addPending} className={primaryButton}>
              {addPending ? 'Đang thêm...' : 'Thêm học viên'}
            </button>
            {addState.message && (
              <p
                role={addState.ok ? 'status' : 'alert'}
                className={`text-sm ${addState.ok ? 'text-[var(--color-success)]' : errorText}`}
              >
                {addState.message}
              </p>
            )}
          </form>
          {detail.members.length === 0 ? (
            <p role="status" className="text-sm">
              Chưa có học viên
            </p>
          ) : (
            <ul className="space-y-2">
              {detail.members.map((member) => (
                <li
                  key={member.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--color-neutral-50)] p-3"
                >
                  <span className="text-sm">
                    {member.name} · {member.username}
                  </span>
                  <form action={remove}>
                    <input type="hidden" name="classId" value={detail.id} />
                    <input type="hidden" name="studentId" value={member.id} />
                    <button type="submit" className={secondaryButton}>
                      Bớt
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </div>
      </SectionCard>
      <SectionCard title="Đề đã gán">
        {detail.exams.length === 0 ? (
          <p role="status" className="text-sm">
            Chưa gán đề nào
          </p>
        ) : (
          <ul className="space-y-2">
            {detail.exams.map((exam) => (
              <li key={exam.id} className="text-sm">
                <Link href={`/teacher/exams/${exam.id}`} className={link}>
                  {exam.title}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
      <SectionCard title="Xóa lớp">
        <div className="space-y-3">
          {hasExams ? (
            <p role="status" className="text-sm">
              Lớp đang được gán đề. Gỡ đề khỏi lớp trước khi xóa.
            </p>
          ) : (
            <p className={hint}>Xóa lớp sẽ bỏ toàn bộ thành viên khỏi lớp.</p>
          )}
          <form
            action={deleteAction}
            onSubmit={(event) => {
              if (!window.confirm('Xóa lớp này?')) event.preventDefault();
            }}
          >
            <input type="hidden" name="classId" value={detail.id} />
            <button
              type="submit"
              disabled={hasExams || deletePending}
              className={`${secondaryButton} disabled:opacity-60`}
            >
              {deletePending ? 'Đang xóa...' : 'Xóa lớp'}
            </button>
          </form>
          {deleteState.message && (
            <p
              role={deleteState.ok ? 'status' : 'alert'}
              className={`text-sm ${deleteState.ok ? 'text-[var(--color-success)]' : errorText}`}
            >
              {deleteState.message}
            </p>
          )}
        </div>
      </SectionCard>
    </div>
  );
}
