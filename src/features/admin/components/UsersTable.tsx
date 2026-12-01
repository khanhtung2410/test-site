'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { DataTable } from '@/features/shared/components/DataTable';
import { StatusBadge } from '@/features/shared/components/StatusBadge';
import { cell, control, field, link, primaryButton } from '@/features/shared/components/ui';
import type { UserAccount } from '@/features/shared/domain/types';
import { ROLE_OPTIONS, getRoleLabel, type Role } from '@/constants/roles';
import { getAccountStatusConfig } from '@/constants/statuses';

type View = 'default' | 'empty' | 'error';

const status = (locked: boolean) => {
  const config = getAccountStatusConfig(locked);
  return <StatusBadge tone={config.tone}>{config.label}</StatusBadge>;
};

export function UsersTable({ users, view }: { users: UserAccount[]; view: View }) {
  const [accounts, setAccounts] = useState(users);
  const [toast, setToast] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [role, setRole] = useState<Role>('STUDENT');

  const toggleLock = (user: UserAccount) => {
    setAccounts((list) =>
      list.map((item) => (item.id === user.id ? { ...item, locked: !item.locked } : item)),
    );
    setToast(`${user.locked ? 'Đã mở khóa' : 'Đã khóa'} tài khoản ${user.username}`);
  };

  const create = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const added: UserAccount = {
      id: `u-${accounts.length + 1}`,
      name: name.trim(),
      username: username.trim(),
      role,
      locked: false,
    };
    setAccounts((list) => [...list, added]);
    setToast(`Đã tạo tài khoản (mô phỏng): ${added.username}`);
    setName('');
    setUsername('');
    setRole('STUDENT');
    setShowCreate(false);
  };

  const actions = (user: UserAccount) => (
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={() => toggleLock(user)} className={control}>
        {user.locked ? 'Mở khóa' : 'Khóa'}
      </button>
      <button
        type="button"
        onClick={() => setToast(`Đã đặt lại mật khẩu (mô phỏng): ${user.username}`)}
        className={control}
      >
        Đặt lại mật khẩu
      </button>
    </div>
  );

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
        view === 'default' ? (
          <button
            type="button"
            onClick={() => setShowCreate((shown) => !shown)}
            className={primaryButton}
          >
            Tạo tài khoản
          </button>
        ) : null
      }
      headings={['Họ tên', 'Username', 'Vai trò', 'Trạng thái', 'Thao tác']}
      rows={accounts}
      rowKey={(user) => user.id}
      renderCells={(user) => [
        nameLink(user),
        user.username,
        getRoleLabel(user.role),
        status(user.locked),
        actions(user),
      ]}
      renderCard={(user) => (
        <>
          {nameLink(user)}
          <p className={cell}>
            {user.username} · {getRoleLabel(user.role)} · {status(user.locked)}
          </p>
          {actions(user)}
        </>
      )}
      view={view}
      emptyMessage="Chưa có người dùng"
      errorMessage="Không tải được dữ liệu"
    >
      {toast && (
        <p role="status" className="rounded-2xl bg-[var(--color-primary-soft)] p-2 text-sm">
          {toast}
        </p>
      )}
      {view === 'default' && showCreate && (
        <form onSubmit={create} className="flex flex-wrap gap-3 rounded-2xl border p-3">
          <label className={field}>
            Họ tên
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              className={`${control} w-full`}
            />
          </label>
          <label className={field}>
            Username
            <input
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              required
              className={`${control} w-full`}
            />
          </label>
          <label className={field}>
            Vai trò
            <select
              value={role}
              onChange={(event) => setRole(event.target.value as Role)}
              className={`${control} w-full`}
            >
              {ROLE_OPTIONS.map((value) => (
                <option key={value} value={value}>
                  {getRoleLabel(value)}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-end">
            <button type="submit" className={primaryButton}>
              Lưu tài khoản
            </button>
          </div>
        </form>
      )}
    </DataTable>
  );
}
