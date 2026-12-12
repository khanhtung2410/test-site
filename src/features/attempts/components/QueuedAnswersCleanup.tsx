'use client';

import { useEffect } from 'react';
import { clearAttemptQueue, getAllQueuedAnswers } from '@/features/attempts/lib/offline-answers';

type AttemptState = { attemptId: string; status: string };

/**
 * Don hang doi offline chi khi luot da ket thuc (SUBMITTED/EXPIRED). Khong xoa
 * khi 404: 404 cung mo ho (khong ton tai, cua nguoi khac, sai vai tro) nen co
 * the la dap an chua gui cua nguoi khac tren may dung chung (K4).
 */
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
