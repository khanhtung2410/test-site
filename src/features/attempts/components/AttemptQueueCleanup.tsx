'use client';

import { useEffect, useState } from 'react';
import { clearAttemptQueue } from '@/features/attempts/lib/offline-answers';

export function AttemptQueueCleanup({ attemptId }: { attemptId: string }) {
  const [error, setError] = useState('');

  useEffect(() => {
    void clearAttemptQueue(attemptId).catch((caught: unknown) => {
      setError(caught instanceof Error ? caught.message : 'Không xóa được hàng đợi ngoại tuyến.');
    });
  }, [attemptId]);

  return error ? (
    <p role="alert" className="mx-auto max-w-5xl px-4 py-2 text-sm text-[var(--color-error)]">
      {error}
    </p>
  ) : null;
}
