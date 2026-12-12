'use client';

import { useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import {
  clearAllQueuedAnswers,
  getAllQueuedAnswers,
  removeQueuedAnswerIfSeq,
} from '@/features/attempts/lib/offline-answers';
import { secondaryButton } from '@/features/shared/components/ui';

type FlushResult = 'done' | 'pending' | 'session-ended';

async function flushQueuedAnswers(): Promise<FlushResult> {
  let queued;
  try {
    queued = await getAllQueuedAnswers();
  } catch {
    return 'pending';
  }
  if (queued.length === 0) return 'done';

  const sorted = [...queued].sort((left, right) => left.clientSeq - right.clientSeq);
  for (const item of sorted) {
    try {
      const response = await fetch(`/api/attempts/${item.attemptId}/answers`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          questionId: item.questionId,
          optionIds: item.optionIds,
          clientSeq: item.clientSeq,
          clientId: item.clientId,
        }),
      });
      const body = (await response.json().catch(() => null)) as {
        code?: string;
        status?: string;
      } | null;
      if (response.status === 401 && body?.code === 'SESSION_ENDED') return 'session-ended';
      if (response.status === 404) {
        await removeQueuedAnswerIfSeq(item.attemptId, item.questionId, item.clientSeq).catch(
          () => undefined,
        );
        continue;
      }
      if (body?.status === 'accepted' || body?.status === 'stale' || body?.status === 'terminal') {
        await removeQueuedAnswerIfSeq(item.attemptId, item.questionId, item.clientSeq).catch(
          () => undefined,
        );
        continue;
      }
      return 'pending';
    } catch {
      return 'pending';
    }
  }
  const remaining = await getAllQueuedAnswers().catch(
    () => [] as Awaited<ReturnType<typeof getAllQueuedAnswers>>,
  );
  return remaining.length === 0 ? 'done' : 'pending';
}

export function LogoutButton({ confirmMessage }: { confirmMessage?: string }) {
  const router = useRouter();
  const busy = useRef(false);
  const [error, setError] = useState('');
  const [pendingCount, setPendingCount] = useState<number | null>(null);

  async function doLogout(clearQueue: boolean) {
    const response = await fetch('/api/auth/logout', { method: 'POST' });
    if (!response.ok) {
      throw new Error('Không đăng xuất được. Vui lòng thử lại.');
    }
    if (clearQueue) {
      await clearAllQueuedAnswers().catch(() => undefined);
    }
    router.replace('/login');
    router.refresh();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    busy.current = true;
    setError('');
    try {
      if (confirmMessage && !window.confirm(confirmMessage)) return;

      const flushResult = await flushQueuedAnswers();
      if (flushResult === 'pending') {
        const remaining = await getAllQueuedAnswers().catch(() => []);
        setPendingCount(remaining.length);
        return;
      }

      // done or session-ended: session already invalid on server side for session-ended,
      // but we still call logout endpoint to clear local cookie.
      await doLogout(flushResult === 'done');
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : 'Không đăng xuất được. Vui lòng thử lại.',
      );
    } finally {
      busy.current = false;
    }
  }

  async function confirmDiscardAndLogout() {
    if (busy.current) return;
    busy.current = true;
    setError('');
    try {
      await doLogout(true);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : 'Không đăng xuất được. Vui lòng thử lại.',
      );
    } finally {
      busy.current = false;
    }
  }

  return (
    <div>
      <form action="/api/auth/logout" method="post" onSubmit={(event) => void handleSubmit(event)}>
        <button type="submit" className={secondaryButton}>
          Đăng xuất
        </button>
      </form>
      {pendingCount !== null && pendingCount > 0 && (
        <div
          role="alert"
          className="mt-2 rounded-xl border border-[var(--color-warning)] bg-[var(--color-surface)] p-3 text-sm"
        >
          <p>{pendingCount} câu chưa gửi. Đăng xuất và bỏ các câu này?</p>
          <div className="mt-2 flex gap-2">
            <button type="button" className={secondaryButton} onClick={() => setPendingCount(null)}>
              Hủy
            </button>
            <button
              type="button"
              className={secondaryButton}
              onClick={() => void confirmDiscardAndLogout()}
            >
              Đăng xuất và bỏ
            </button>
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-[var(--color-error)]">
          {error}
        </p>
      )}
    </div>
  );
}
