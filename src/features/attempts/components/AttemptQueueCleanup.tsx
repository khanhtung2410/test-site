'use client';

import { useEffect, useState } from 'react';
import { clearAttemptQueue, getQueuedAnswers } from '@/features/attempts/lib/offline-answers';

export function AttemptQueueCleanup({
  attemptId,
  status,
}: {
  attemptId: string;
  status: 'SUBMITTED' | 'EXPIRED';
}) {
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function run() {
      // Đọc trước khi xóa để không mất im lặng đáp án chọn ngoại tuyến
      // (D-21: K2 thắng K4, nhưng người học phải được báo).
      try {
        const queued = await getQueuedAnswers(attemptId);
        if (!cancelled && queued.length > 0) {
          setMessage(
            status === 'EXPIRED'
              ? `${queued.length} câu chưa lưu trước khi hết giờ không được tính.`
              : `${queued.length} câu chưa lưu đã không được tính.`,
          );
        }
      } catch {
        // Không đọc được hàng đợi: vẫn thử xóa như hành vi trước đây.
      }
      try {
        await clearAttemptQueue(attemptId);
      } catch (caught) {
        if (!cancelled) {
          setError(
            caught instanceof Error ? caught.message : 'Không xóa được hàng đợi ngoại tuyến.',
          );
        }
      }
    }

    void run();
    return () => {
      cancelled = true;
    };
  }, [attemptId, status]);

  return (
    <>
      {message && (
        <p
          role="status"
          className="mx-auto max-w-5xl px-4 py-2 text-sm text-[var(--color-warning)]"
        >
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="mx-auto max-w-5xl px-4 py-2 text-sm text-[var(--color-error)]">
          {error}
        </p>
      )}
    </>
  );
}
