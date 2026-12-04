'use client';

import type { Attempt, AttemptQuestion } from '@/features/shared/domain/types';

export type PendingAnswer = {
  attemptId: string;
  questionId: string;
  optionIds: string[];
  clientSeq: number;
  savedAt: string;
};

export type CachedAttempt = {
  attemptId: string;
  attempt: Attempt;
  examTitle: string;
  questions: AttemptQuestion[];
  cachedAtClient: number;
};

const databaseName = 'exam-offline-answers';
const storeName = 'answers';
const stateStoreName = 'attempt-state';
const attemptStoreName = 'attempt-cache';
const databaseVersion = 4;

let lastClientSeq = 0;

/**
 * Số thứ tự tăng dần theo client cho mỗi lần chọn đáp án.
 * Server dùng số này để bỏ qua bản ghi cũ đến muộn. `floor` là mốc lớn nhất
 * server đã nhận để lần tải lại không sinh số nhỏ hơn (K4).
 */
export function nextClientSeq(floor = 0): number {
  lastClientSeq = Math.max(floor, lastClientSeq + 1);
  return lastClientSeq;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, databaseVersion);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(storeName)) {
        request.result.createObjectStore(storeName, { keyPath: ['attemptId', 'questionId'] });
      }
      if (!request.result.objectStoreNames.contains(stateStoreName)) {
        request.result.createObjectStore(stateStoreName, { keyPath: 'attemptId' });
      }
      if (!request.result.objectStoreNames.contains(attemptStoreName)) {
        request.result.createObjectStore(attemptStoreName, { keyPath: 'attemptId' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('Không mở được dữ liệu ngoại tuyến.'));
  });
}

async function transactStore<T>(
  name: string,
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(name, mode);
    const request = operation(transaction.objectStore(name));
    let result: T;
    request.onsuccess = () => {
      result = request.result;
    };
    request.onerror = () =>
      reject(request.error ?? new Error('Không cập nhật được dữ liệu ngoại tuyến.'));
    transaction.oncomplete = () => {
      database.close();
      resolve(result);
    };
    transaction.onerror = () => {
      database.close();
      reject(transaction.error ?? new Error('Không cập nhật được dữ liệu ngoại tuyến.'));
    };
  });
}

export function cacheAttempt(attempt: Attempt, examTitle: string, questions: AttemptQuestion[]) {
  return transactStore(attemptStoreName, 'readwrite', (store) =>
    store.put({
      attemptId: attempt.id,
      attempt,
      examTitle,
      questions,
      cachedAtClient: Date.now(),
    } satisfies CachedAttempt),
  );
}

export async function savePendingAnswer(
  answer: PendingAnswer,
  currentQuestionIndex: number,
): Promise<void> {
  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(
        [storeName, attemptStoreName, stateStoreName],
        'readwrite',
      );
      const attemptStore = transaction.objectStore(attemptStoreName);
      const request = attemptStore.get(answer.attemptId);
      request.onsuccess = () => {
        const cached = request.result as CachedAttempt | undefined;
        if (!cached) {
          transaction.abort();
          return;
        }
        cached.attempt.answers = {
          ...cached.attempt.answers,
          [answer.questionId]: answer.optionIds,
        };
        cached.attempt.currentQuestionIndex = currentQuestionIndex;
        cached.attempt.lastClientSeq = Math.max(
          cached.attempt.lastClientSeq ?? 0,
          answer.clientSeq,
        );
        attemptStore.put(cached);
        transaction.objectStore(storeName).put(answer);
        transaction.objectStore(stateStoreName).put({
          attemptId: answer.attemptId,
          currentQuestionIndex,
        });
      };
      transaction.oncomplete = () => resolve();
      transaction.onerror = () =>
        reject(transaction.error ?? new Error('Không lưu được câu trả lời ngoại tuyến.'));
      transaction.onabort = () =>
        reject(new Error('Không tìm thấy bản làm bài ngoại tuyến để lưu câu trả lời.'));
    });
  } finally {
    database.close();
  }
}

export async function cacheAnswer(
  attemptId: string,
  questionId: string,
  optionIds: string[],
  currentQuestionIndex: number,
): Promise<void> {
  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction([attemptStoreName, stateStoreName], 'readwrite');
      const attemptStore = transaction.objectStore(attemptStoreName);
      const request = attemptStore.get(attemptId);
      request.onsuccess = () => {
        const cached = request.result as CachedAttempt | undefined;
        if (cached) {
          cached.attempt.answers = { ...cached.attempt.answers, [questionId]: optionIds };
          cached.attempt.currentQuestionIndex = currentQuestionIndex;
          attemptStore.put(cached);
        }
        transaction.objectStore(stateStoreName).put({ attemptId, currentQuestionIndex });
      };
      transaction.oncomplete = () => resolve();
      transaction.onerror = () =>
        reject(transaction.error ?? new Error('Không cập nhật được bản làm bài ngoại tuyến.'));
      transaction.onabort = () =>
        reject(transaction.error ?? new Error('Không cập nhật được bản làm bài ngoại tuyến.'));
    });
  } finally {
    database.close();
  }
}

export async function getQueuedAnswers(attemptId: string): Promise<PendingAnswer[]> {
  const all = await transactStore<PendingAnswer[]>(storeName, 'readonly', (store) =>
    store.getAll(),
  );
  return all.filter((answer) => answer.attemptId === attemptId);
}

export function removeQueuedAnswer(attemptId: string, questionId: string): Promise<undefined> {
  return transactStore(storeName, 'readwrite', (store) => store.delete([attemptId, questionId]));
}

export function saveCurrentQuestionIndex(
  attemptId: string,
  currentQuestionIndex: number,
): Promise<IDBValidKey> {
  return transactStore(stateStoreName, 'readwrite', (store) =>
    store.put({ attemptId, currentQuestionIndex }),
  );
}

export async function getCurrentQuestionIndex(attemptId: string): Promise<number | null> {
  const state = await transactStore<
    { attemptId: string; currentQuestionIndex: number } | undefined
  >(stateStoreName, 'readonly', (store) => store.get(attemptId));
  return state?.currentQuestionIndex ?? null;
}

export async function clearAttemptQueue(attemptId: string): Promise<void> {
  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(
        [storeName, stateStoreName, attemptStoreName],
        'readwrite',
      );
      const store = transaction.objectStore(storeName);
      const request = store.getAll();
      request.onsuccess = () => {
        for (const answer of request.result as PendingAnswer[]) {
          if (answer.attemptId === attemptId) store.delete([attemptId, answer.questionId]);
        }
        transaction.objectStore(stateStoreName).delete(attemptId);
        transaction.objectStore(attemptStoreName).delete(attemptId);
      };
      transaction.oncomplete = () => resolve();
      transaction.onerror = () =>
        reject(transaction.error ?? new Error('Không xóa được dữ liệu ngoại tuyến.'));
      transaction.onabort = () =>
        reject(transaction.error ?? new Error('Không xóa được dữ liệu ngoại tuyến.'));
    });
  } finally {
    database.close();
  }
}

export async function clearAllQueuedAnswers(): Promise<void> {
  await Promise.all([
    transactStore(storeName, 'readwrite', (store) => store.clear()),
    transactStore(stateStoreName, 'readwrite', (store) => store.clear()),
    transactStore(attemptStoreName, 'readwrite', (store) => store.clear()),
  ]);
}
