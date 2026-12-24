'use client';

import { useActionState, useEffect, useState } from 'react';
import { loginAction, type LoginState } from '@/features/auth/actions';
import { consumeAttemptAccessNotice } from '@/features/attempts/lib/access-notice';
import { pageTitle, primaryButtonWide } from '@/features/shared/components/ui';

const fieldClass =
  'min-h-[44px] w-full rounded-2xl border border-[var(--color-neutral-200)] bg-[var(--color-surface)] px-3 text-sm text-[var(--color-neutral-900)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]';

const initialState: LoginState = { message: '', fieldErrors: {} };

export function LoginForm() {
  const [state, formAction, pending] = useActionState(loginAction, initialState);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setNotice(consumeAttemptAccessNotice());
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--color-neutral-50)] px-4 py-10">
      <div className="w-full max-w-sm rounded-2xl border border-[var(--color-neutral-200)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-card)]">
        <h1 className={pageTitle}>Đăng nhập</h1>
        <p className="mt-1 text-sm text-[var(--color-neutral-600)]">Site thi trắc nghiệm online</p>
        <form action={formAction} className="mt-6 space-y-4">
          <div>
            <label htmlFor="username" className="block text-sm font-medium">
              Tên đăng nhập
            </label>
            <input
              id="username"
              name="username"
              type="text"
              autoComplete="username"
              required
              minLength={3}
              maxLength={32}
              aria-invalid={Boolean(state.fieldErrors.username)}
              className={`${fieldClass} mt-1`}
            />
            {state.fieldErrors.username?.map((error) => (
              <p key={error} className="mt-1 text-sm text-[var(--color-error)]">
                Tên đăng nhập chưa hợp lệ.
              </p>
            ))}
          </div>
          <div>
            <label htmlFor="password" className="block text-sm font-medium">
              Mật khẩu
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              maxLength={72}
              aria-invalid={Boolean(state.fieldErrors.password)}
              className={`${fieldClass} mt-1`}
            />
            {state.fieldErrors.password?.map((error) => (
              <p key={error} className="mt-1 text-sm text-[var(--color-error)]">
                Mật khẩu là bắt buộc.
              </p>
            ))}
          </div>
          {notice && (
            <p role="alert" className="text-sm text-[var(--color-error)]">
              {notice}
            </p>
          )}
          {state.message && (
            <p role="alert" className="text-sm text-[var(--color-error)]">
              {state.message}
            </p>
          )}
          <button type="submit" disabled={pending} className={primaryButtonWide}>
            {pending ? 'Đang đăng nhập...' : 'Đăng nhập'}
          </button>
        </form>
      </div>
    </main>
  );
}
