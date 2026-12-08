import type { Page } from '@playwright/test';

type QueuedAnswer = {
  attemptId: string;
  questionId: string;
  optionIds: string[];
};

/**
 * Doc hang doi dap an ngoai tuyen trong IndexedDB cua trang.
 * Dung de test cho ghi xong truoc khi reload (K4), tranh dua giua
 * banner "mat ket noi" (hien ngay) va giao dich IndexedDB.
 */
export function readQueuedAnswers(page: Page, attemptId: string): Promise<QueuedAnswer[]> {
  return page.evaluate(async (id: string): Promise<QueuedAnswer[]> => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('exam-offline-answers', 4);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('Khong mo duoc IndexedDB'));
    });
    try {
      const answers = await new Promise<QueuedAnswer[]>((resolve, reject) => {
        const transaction = database.transaction('answers', 'readonly');
        const request = transaction.objectStore('answers').getAll();
        request.onsuccess = () => resolve(request.result as QueuedAnswer[]);
        request.onerror = () => reject(request.error ?? new Error('Khong doc duoc IndexedDB'));
      });
      return answers.filter((answer) => answer.attemptId === id);
    } finally {
      database.close();
    }
  }, attemptId);
}
