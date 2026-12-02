'use client';

import { useRef, useState, type FormEvent } from 'react';
import { logoutAction } from '@/features/auth/actions';
import { clearAllQueuedAnswers } from '@/features/attempts/lib/offline-answers';
import { secondaryButton } from '@/features/shared/components/ui';

export function LogoutButton() {
  const bypass = useRef(false);
  const [error, setError] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    if (bypass.current) return;
    event.preventDefault();
    const form = event.currentTarget;
    try {
      await clearAllQueuedAnswers();
      bypass.current = true;
      form.requestSubmit();
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : 'Không xóa được câu trả lời ngoại tuyến.',
      );
    }
  }

  return (
    <div>
      <form action={logoutAction} onSubmit={handleSubmit}>
        <button type="submit" className={secondaryButton}>
          Đăng xuất
        </button>
      </form>
      {error && (
        <p role="alert" className="text-sm text-[var(--color-error)]">
          {error}
        </p>
      )}
    </div>
  );
}
