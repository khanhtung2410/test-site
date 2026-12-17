'use client';

import type { Attempt, AttemptQuestion } from '@/features/shared/domain/types';

export type PendingAnswer = {
  attemptId: string;
  questionId: string;
  optionIds: string[];
  clientSeq: number;
  clientId: string;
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
const clientStoreName = 'client-profile';
const clientIdRecordKey = 'clientId';
const databaseVersion = 5;

type AttemptState = {
  attemptId: string;
  currentQuestionIndex?: number;
  lastClientSeq?: number;
};

/**
 * Bộ đếm dự phòng khi IndexedDB không dùng được. Số thật nằm trong object
 * store `attempt-state` để tải lại trang hoặc mở tab thứ hai không lùi số (K4).
 */
let fallbackSeq = 0;

/**
 * `clientId` dự phòng khi IndexedDB không dùng được. `clientId` thật được lưu
 * trong object store `client-profile`, nên tải lại trang và hai tab cùng origin
 * vẫn dùng chung một giá trị. Đây là id ngẫu nhiên của trình duyệt, không phải
 * id người dùng.
 */
let fallbackClientId = '';

function randomClientId(): string {
  const cryptoObject = globalThis.crypto;
  if (cryptoObject && typeof cryptoObject.randomUUID === 'function') {
    return cryptoObject.randomUUID();
  }
  return `client-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

/**
 * Trả `clientId` của hồ sơ trình duyệt này, tạo mới một lần nếu chưa có.
 * Chạy trong một transaction readwrite nên hai tab cùng origin không sinh hai
 * id khác nhau. IndexedDB lỗi vẫn trả id trong bộ nhớ để không chặn việc lưu.
 */
export async function getOrCreateClientId(): Promise<string> {
  try {
    const database = await openDatabase();
    try {
      const value = await new Promise<string>((resolve, reject) => {
        const transaction = database.transaction(clientStoreName, 'readwrite');
        const store = transaction.objectStore(clientStoreName);
        const request = store.get(clientIdRecordKey);
        let clientId = '';
        request.onsuccess = () => {
          const record = request.result as { key: string; value: string } | undefined;
          clientId = record?.value || randomClientId();
          if (!record?.value) store.put({ key: clientIdRecordKey, value: clientId });
        };
        request.onerror = () =>
          reject(request.error ?? new Error('Không đọc được clientId ngoại tuyến.'));
        transaction.oncomplete = () => resolve(clientId);
        transaction.onerror = () =>
          reject(transaction.error ?? new Error('Không ghi được clientId ngoại tuyến.'));
        transaction.onabort = () =>
          reject(transaction.error ?? new Error('Không ghi được clientId ngoại tuyến.'));
      });
      fallbackClientId = value;
      return value;
    } finally {
      database.close();
    }
  } catch {
    if (!fallbackClientId) fallbackClientId = randomClientId();
    return fallbackClientId;
  }
}

/**
 * Cấp số thứ tự tăng dần cho mỗi lần chọn đáp án của một bài làm.
 * Server dùng số này để bỏ qua bản ghi cũ đến muộn. `floor` là mốc lớn nhất
 * server đã nhận, nên số cấp ra luôn lớn hơn mốc đó kể cả sau khi tải lại.
 * IndexedDB lỗi không được chặn việc lưu qua server: khi đó dùng bộ đếm module.
 */
export async function reserveClientSeq(attemptId: string, floor: number): Promise<number> {
  try {
    const database = await openDatabase();
    try {
      const next = await new Promise<number>((resolve, reject) => {
        const transaction = database.transaction(stateStoreName, 'readwrite');
        const store = transaction.objectStore(stateStoreName);
        const request = store.get(attemptId);
        let reserved = 0;
        request.onsuccess = () => {
          const record = request.result as AttemptState | undefined;
          reserved = Math.max(floor, record?.lastClientSeq ?? 0, fallbackSeq) + 1;
          store.put({ ...record, attemptId, lastClientSeq: reserved });
        };
        request.onerror = () =>
          reject(request.error ?? new Error('Không đọc được bộ đếm ngoại tuyến.'));
        transaction.oncomplete = () => resolve(reserved);
        transaction.onerror = () =>
          reject(transaction.error ?? new Error('Không ghi được bộ đếm ngoại tuyến.'));
        transaction.onabort = () =>
          reject(transaction.error ?? new Error('Không ghi được bộ đếm ngoại tuyến.'));
      });
      fallbackSeq = Math.max(fallbackSeq, next);
      return next;
    } finally {
      database.close();
    }
  } catch {
    fallbackSeq = Math.max(floor, fallbackSeq) + 1;
    return fallbackSeq;
  }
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
      if (!request.result.objectStoreNames.contains(clientStoreName)) {
        request.result.createObjectStore(clientStoreName, { keyPath: 'key' });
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
        const answerStore = transaction.objectStore(storeName);
        const answerRequest = answerStore.get([answer.attemptId, answer.questionId]);
        answerRequest.onsuccess = () => {
          const existing = answerRequest.result as PendingAnswer | undefined;
          if (!existing || existing.clientSeq < answer.clientSeq) {
            answerStore.put(answer);
          }
        };
        const stateStore = transaction.objectStore(stateStoreName);
        const stateRequest = stateStore.get(answer.attemptId);
        stateRequest.onsuccess = () => {
          const state = stateRequest.result as AttemptState | undefined;
          stateStore.put({ ...state, attemptId: answer.attemptId, currentQuestionIndex });
        };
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
        const stateStore = transaction.objectStore(stateStoreName);
        const stateRequest = stateStore.get(attemptId);
        stateRequest.onsuccess = () => {
          const state = stateRequest.result as AttemptState | undefined;
          stateStore.put({ ...state, attemptId, currentQuestionIndex });
        };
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

export async function getAllQueuedAnswers(): Promise<PendingAnswer[]> {
  return transactStore<PendingAnswer[]>(storeName, 'readonly', (store) => store.getAll());
}

/**
 * Xóa một lựa chọn khỏi hàng đợi chỉ khi bản ghi hiện tại đúng là bản ghi vừa
 * được server xác nhận. Xác nhận một `clientSeq` cũ không được xóa lựa chọn
 * mới hơn đang chờ (K4). Trả về `true` khi đã xóa.
 */
export async function removeQueuedAnswerIfSeq(
  attemptId: string,
  questionId: string,
  clientSeq: number,
): Promise<boolean> {
  const database = await openDatabase();
  try {
    return await new Promise<boolean>((resolve, reject) => {
      const transaction = database.transaction(storeName, 'readwrite');
      const store = transaction.objectStore(storeName);
      const request = store.get([attemptId, questionId]);
      let removed = false;
      request.onsuccess = () => {
        const entry = request.result as PendingAnswer | undefined;
        if (entry?.clientSeq === clientSeq) {
          store.delete([attemptId, questionId]);
          removed = true;
        }
      };
      request.onerror = () =>
        reject(request.error ?? new Error('Không đọc được hàng đợi ngoại tuyến.'));
      transaction.oncomplete = () => resolve(removed);
      transaction.onerror = () =>
        reject(transaction.error ?? new Error('Không xóa được hàng đợi ngoại tuyến.'));
      transaction.onabort = () =>
        reject(transaction.error ?? new Error('Không xóa được hàng đợi ngoại tuyến.'));
    });
  } finally {
    database.close();
  }
}

/** Lưu câu đang xem mà không ghi đè các trường khác của bản ghi `attempt-state`. */
export async function saveCurrentQuestionIndex(
  attemptId: string,
  currentQuestionIndex: number,
): Promise<void> {
  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(stateStoreName, 'readwrite');
      const store = transaction.objectStore(stateStoreName);
      const request = store.get(attemptId);
      request.onsuccess = () => {
        const state = request.result as AttemptState | undefined;
        store.put({ ...state, attemptId, currentQuestionIndex });
      };
      request.onerror = () =>
        reject(request.error ?? new Error('Không đọc được dữ liệu ngoại tuyến.'));
      transaction.oncomplete = () => resolve();
      transaction.onerror = () =>
        reject(transaction.error ?? new Error('Không cập nhật được dữ liệu ngoại tuyến.'));
      transaction.onabort = () =>
        reject(transaction.error ?? new Error('Không cập nhật được dữ liệu ngoại tuyến.'));
    });
  } finally {
    database.close();
  }
}

export async function getCurrentQuestionIndex(attemptId: string): Promise<number | null> {
  const state = await transactStore<AttemptState | undefined>(stateStoreName, 'readonly', (store) =>
    store.get(attemptId),
  );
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
