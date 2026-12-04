'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';
import { ROLE_OPTIONS, getRoleLabel, isRole, type Role } from '@/constants/roles';
import { getAccountStatusConfig } from '@/constants/statuses';
import {
  createUserAction,
  resetUserPasswordAction,
  updateUserAction,
} from '@/features/users/actions';
import { initialActionState } from '@/features/shared/action-state';
import { DataTable } from '@/features/shared/components/DataTable';
import { StatusBadge } from '@/features/shared/components/StatusBadge';
import { cell, control, field, link, primaryButton } from '@/features/shared/components/ui';
import type { UserAccount } from '@/features/shared/domain/types';

function statusBadge(locked: boolean) {
  const config = getAccountStatusConfig(locked);
  return <StatusBadge tone={config.tone}>{config.label}</StatusBadge>;
}

function CreateUserForm() {
  const [state, action, pending] = useActionState(createUserAction, initialActionState);
  return (
    <form action={action} className="flex flex-wrap gap-3 rounded-2xl border p-3">
      <label className={field}>
        Họ tên
        <input name="name" required className={`${control} w-full`} />
      </label>
      <label className={field}>
        Username
        <input name="username" required className={`${control} w-full`} />
      </label>
      <label className={field}>
        Mật khẩu
        <input
          name="password"
          type="password"
          minLength={8}
          maxLength={72}
          autoComplete="new-password"
          required
          className={`${control} w-full`}
        />
      </label>
      <label className={field}>
        Vai trò
        <select name="role" defaultValue="STUDENT" className={`${control} w-full`}>
          {ROLE_OPTIONS.map((value) => (
            <option key={value} value={value}>
              {getRoleLabel(value)}
            </option>
          ))}
        </select>
      </label>
      <div className="flex items-end">
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? 'Đang lưu...' : 'Lưu tài khoản'}
        </button>
      </div>
      {state.message && (
        <p role={state.ok ? 'status' : 'alert'} className="w-full text-sm">
          {state.message}
        </p>
      )}
    </form>
  );
}

function UserRowActions({ user }: { user: UserAccount }) {
  const [role, setRole] = useState<Role>(user.role);
  const [locked, setLocked] = useState(user.locked);
  const [updateState, updateAction, updatePending] = useActionState(
    updateUserAction,
    initialActionState,
  );
  const [passwordState, passwordAction, passwordPending] = useActionState(
    resetUserPasswordAction,
    initialActionState,
  );

  return (
    <div className="space-y-2">
      <form action={updateAction} className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="userId" value={user.id} />
        <input type="hidden" name="name" value={user.name} />
        <input type="hidden" name="locked" value={String(locked)} />
        <label className={field}>
          Vai trò
          <select
            name="role"
            value={role}
            onChange={(event) => {
              const nextRole = event.target.value;
              if (isRole(nextRole)) setRole(nextRole);
            }}
            className={control}
          >
            {ROLE_OPTIONS.map((value) => (
              <option key={value} value={value}>
                {getRoleLabel(value)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-h-[44px] items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={locked}
            onChange={(event) => setLocked(event.target.checked)}
            className="h-5 w-5 accent-[var(--color-primary)]"
          />
          Khóa
        </label>
        <button type="submit" disabled={updatePending} className={control}>
          {updatePending ? 'Đang lưu...' : 'Lưu'}
        </button>
      </form>
      {updateState.message && (
        <p role={updateState.ok ? 'status' : 'alert'} className="text-sm">
          {updateState.message}
        </p>
      )}
      <form action={passwordAction} className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="userId" value={user.id} />
        <label className={field}>
          Mật khẩu mới
          <input
            name="password"
            type="password"
            minLength={8}
            maxLength={72}
            autoComplete="new-password"
            required
            className={control}
          />
        </label>
        <button type="submit" disabled={passwordPending} className={control}>
          {passwordPending ? 'Đang đặt lại...' : 'Đặt lại mật khẩu'}
        </button>
      </form>
      {passwordState.message && (
        <p role={passwordState.ok ? 'status' : 'alert'} className="text-sm">
          {passwordState.message}
        </p>
      )}
    </div>
  );
}

export function UsersTable({ users }: { users: UserAccount[] }) {
  const [showCreate, setShowCreate] = useState(false);
  const view = users.length === 0 ? 'empty' : 'default';
  const nameLink = (user: UserAccount) => (
    <Link href={`/admin/users/${user.id}`} className={link}>
      {user.name}
    </Link>
  );

  return (
    <DataTable
      title="Người dùng"
      sectionTitle="Bảng người dùng"
      actions={
        <button
          type="button"
          onClick={() => setShowCreate((shown) => !shown)}
          className={primaryButton}
        >
          Tạo tài khoản
        </button>
      }
      headings={['Họ tên', 'Username', 'Vai trò', 'Trạng thái', 'Thao tác']}
      rows={users}
      rowKey={(user) => user.id}
      renderCells={(user) => [
        nameLink(user),
        user.username,
        getRoleLabel(user.role),
        statusBadge(user.locked),
        <UserRowActions key={user.id} user={user} />,
      ]}
      renderCard={(user) => (
        <>
          {nameLink(user)}
          <p className={cell}>
            {user.username} · {getRoleLabel(user.role)} · {statusBadge(user.locked)}
          </p>
          <UserRowActions user={user} />
        </>
      )}
      view={view}
      emptyMessage="Chưa có người dùng"
      errorMessage="Không tải được dữ liệu"
    >
      {showCreate && <CreateUserForm />}
    </DataTable>
  );
}
