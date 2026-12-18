'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import {
  addClassMemberAction,
  deleteClassAction,
  removeClassMemberAction,
  renameClassAction,
} from '@/features/classes/actions';
import type { ActionState } from '@/features/shared/action-state';
import { PageHeader } from '@/features/shared/components/PageHeader';
import { SectionCard } from '@/features/shared/components/SectionCard';
import {
  control,
  field,
  hint,
  link,
  primaryButton,
  secondaryButton,
} from '@/features/shared/components/ui';
import { initialActionState } from '@/features/shared/action-state';

const errorText = 'text-sm text-[var(--color-error)]';

type ClassAction = (previousState: ActionState, formData: FormData) => Promise<ActionState>;

type Detail = {
  id: string;
  name: string;
  owner?: { id: string; name: string };
  members: { id: string; name: string; username: string }[];
  exams: { id: string; title: string; ownerName?: string; canOpen?: boolean }[];
};

type ExamOption = { id: string; title: string; ownerName: string };

export function ClassDetail({
  detail,
  basePath = '/teacher/classes',
  examHrefBase = '/teacher/exams',
  actions,
  examOptions,
}: {
  detail: Detail;
  basePath?: string;
  examHrefBase?: string;
  actions?: {
    rename?: ClassAction;
    remove?: ClassAction;
    addMember?: ClassAction;
    removeMember?: ClassAction;
    assignExam?: ClassAction;
    unassignExam?: ClassAction;
  };
  examOptions?: ExamOption[];
}) {
  const rename = actions?.rename ?? renameClassAction;
  const removeAction = actions?.remove ?? deleteClassAction;
  const addMember = actions?.addMember ?? addClassMemberAction;
  const removeMember = actions?.removeMember ?? removeClassMemberAction;

  const [renameState, renameFormAction, renamePending] = useActionState(rename, initialActionState);
  const [addState, addAction, addPending] = useActionState(addMember, initialActionState);
  const [deleteState, deleteAction, deletePending] = useActionState(
    removeAction,
    initialActionState,
  );
  const [assignState, assignAction, assignPending] = useActionState(
    actions?.assignExam ?? (async (s: ActionState) => s),
    initialActionState,
  );
  const hasExams = detail.exams.length > 0;

  const removeMemberForm = async (formData: FormData) => {
    await removeMember(initialActionState, formData);
  };
  const unassignForm = async (formData: FormData) => {
    if (actions?.unassignExam) await actions.unassignExam(initialActionState, formData);
  };

  return (
    <div className="space-y-4">
      <PageHeader title={detail.name} />
      <p>
        <Link href={basePath} className={link}>
          Quay lại danh sách lớp
        </Link>
      </p>
      {detail.owner && (
        <p className="text-sm text-[var(--color-neutral-600)]">
          Giáo viên phụ trách: {detail.owner.name}
        </p>
      )}
      <SectionCard title="Đổi tên lớp">
        <form action={renameFormAction} className="space-y-3">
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
              className={`text-sm ${renameState.ok ? 'text-[var(--color-success)]' : errorText}`}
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
                  <form action={removeMemberForm}>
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
        <div className="space-y-3">
          {actions?.assignExam && examOptions && (
            <form action={assignAction} className="space-y-3">
              <input type="hidden" name="classId" value={detail.id} />
              <label className={field}>
                Chọn đề
                <select name="examId" required className={`${control} w-full`} defaultValue="">
                  <option value="" disabled>
                    Chọn đề
                  </option>
                  {examOptions.map((exam) => (
                    <option key={exam.id} value={exam.id}>
                      {exam.title} · {exam.ownerName}
                    </option>
                  ))}
                </select>
              </label>
              <button type="submit" disabled={assignPending} className={primaryButton}>
                {assignPending ? 'Đang gán...' : 'Gán đề'}
              </button>
              {assignState.message && (
                <p
                  role={assignState.ok ? 'status' : 'alert'}
                  className={`text-sm ${assignState.ok ? 'text-[var(--color-success)]' : errorText}`}
                >
                  {assignState.message}
                </p>
              )}
            </form>
          )}
          {detail.exams.length === 0 ? (
            <p role="status" className="text-sm">
              Chưa gán đề nào
            </p>
          ) : (
            <ul className="space-y-2">
              {detail.exams.map((exam) => (
                <li
                  key={exam.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--color-neutral-50)] p-3"
                >
                  <span className="text-sm">
                    {exam.canOpen === false ? (
                      exam.title
                    ) : (
                      <Link href={`${examHrefBase}/${exam.id}`} className={link}>
                        {exam.title}
                      </Link>
                    )}
                    {exam.ownerName ? ` · ${exam.ownerName}` : ''}
                  </span>
                  {actions?.unassignExam && (
                    <form action={unassignForm}>
                      <input type="hidden" name="classId" value={detail.id} />
                      <input type="hidden" name="examId" value={exam.id} />
                      <button type="submit" className={secondaryButton}>
                        Gỡ đề
                      </button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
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
