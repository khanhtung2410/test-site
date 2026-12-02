'use client';

import { useActionState, useState } from 'react';
import { ROLE_OPTIONS, getRoleLabel, isRole, type Role } from '@/constants/roles';
import { resetUserPasswordAction, updateUserAction } from '@/features/users/actions';
import type { UserAccount } from '@/features/shared/domain/types';
import { initialActionState } from '@/features/shared/action-state';
import { control, field, primaryButton } from '@/features/shared/components/ui';

export function UserActions({ user }: { user: UserAccount }) {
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
    <div className="space-y-3">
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
        <button type="submit" disabled={updatePending} className={primaryButton}>
          Lưu thay đổi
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
