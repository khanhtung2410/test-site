'use client';

import { useEffect } from 'react';
import { clearAttemptQueue, getAllQueuedAnswers } from '@/features/attempts/lib/offline-answers';

type AttemptState = { attemptId: string; status: string };

export function QueuedAnswersCleanup() {
  useEffect(() => {
    void (async () => {
      let queued;
      try {
        queued = await getAllQueuedAnswers();
      } catch {
        return;
      }
      const attemptIds = [...new Set(queued.map((item) => item.attemptId))];
      for (const attemptId of attemptIds) {
        try {
          const response = await fetch(`/api/attempts/${attemptId}/clock`, { cache: 'no-store' });
          if (response.status === 404) {
            await clearAttemptQueue(attemptId).catch(() => undefined);
            continue;
          }
          if (!response.ok) continue;
          const data = (await response.json().catch(() => null)) as AttemptState | null;
          if (data?.status === 'SUBMITTED' || data?.status === 'EXPIRED') {
            await clearAttemptQueue(attemptId).catch(() => undefined);
          }
        } catch {
          // Offline or unavailable: keep queue for later.
        }
      }
    })();
  }, []);

  return null;
}
