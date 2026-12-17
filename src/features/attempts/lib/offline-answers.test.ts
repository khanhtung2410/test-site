import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';
import type { Attempt, AttemptQuestion } from '@/features/shared/domain/types';
import {
  cacheAttempt,
  getQueuedAnswers,
  removeQueuedAnswerIfSeq,
  reserveClientSeq,
  saveCurrentQuestionIndex,
  savePendingAnswer,
} from './offline-answers';

const attempts: Record<string, Attempt> = {};

function attemptFor(attemptId: string): Attempt {
  attempts[attemptId] ??= {
    id: attemptId,
    examId: 'e1',
    examTitle: 'Đề thử',
    status: 'IN_PROGRESS',
    expiresAt: '2099-01-01T00:30:00.000Z',
    serverNow: '2099-01-01T00:00:00.000Z',
    currentQuestionIndex: 0,
    lastClientSeq: 0,
    answers: {},
    savedAt: {},
  };
  return attempts[attemptId];
}

const questions: AttemptQuestion[] = [
  {
    id: 'q1',
    index: 1,
    type: 'single',
    prompt: 'Câu một',
    points: 5,
    options: [
      { id: 'A', label: 'Đáp án A' },
      { id: 'B', label: 'Đáp án B' },
    ],
  },
];

function cache(attemptId: string) {
  return cacheAttempt(attemptFor(attemptId), 'Đề thử', questions);
}

describe('reserveClientSeq', () => {
  it('không lùi số sau khi tải lại trang', async () => {
    await cache('a1');

    const first = await reserveClientSeq('a1', 10);
    vi.resetModules();
    const reloaded = await import('./offline-answers');
    const second = await reloaded.reserveClientSeq('a1', 10);

    expect(first).toBe(11);
    expect(second).toBe(12);
  });

  it('hai lời gọi song song nhận hai số khác nhau', async () => {
    await cache('a2');

    const [left, right] = await Promise.all([reserveClientSeq('a2', 0), reserveClientSeq('a2', 0)]);

    expect(new Set([left, right]).size).toBe(2);
  });

  it('đổi câu hiện tại không xóa bộ đếm', async () => {
    await cache('a3');

    const before = await reserveClientSeq('a3', 0);
    await saveCurrentQuestionIndex('a3', 2);

    expect(await reserveClientSeq('a3', 0)).toBe(before + 1);
  });

  it('lưu câu trả lời chờ không xóa bộ đếm', async () => {
    await cache('a7');
    const savedAt = '2099-01-01T00:00:00.000Z';
    const seeded = await reserveClientSeq('a7', 0);

    // Bộ đếm dự phòng nằm ở module: nạp bản mới để chỉ còn IndexedDB giữ số.
    vi.resetModules();
    const reloaded = await import('./offline-answers');
    await reloaded.savePendingAnswer(
      {
        attemptId: 'a7',
        questionId: 'q1',
        optionIds: ['A'],
        clientSeq: seeded + 1,
        clientId: 'client-test',
        savedAt,
      },
      1,
    );

    expect(await reloaded.reserveClientSeq('a7', 0)).toBe(seeded + 1);
  });

  it('lưu đáp án máy chủ đã nhận không xóa bộ đếm', async () => {
    await cache('a8');
    const seeded = await reserveClientSeq('a8', 0);

    vi.resetModules();
    const reloaded = await import('./offline-answers');
    await reloaded.cacheAnswer('a8', 'q1', ['A'], 1);

    expect(await reloaded.reserveClientSeq('a8', 0)).toBe(seeded + 1);
  });

  it('vẫn cấp số khi IndexedDB không mở được', async () => {
    // Bộ đếm dự phòng nằm ở module: nạp một bản mới để mốc bắt đầu là 0.
    vi.resetModules();
    const isolated = await import('./offline-answers');
    const open = vi.spyOn(globalThis.indexedDB, 'open').mockImplementation(() => {
      throw new Error('blocked');
    });

    try {
      expect(await isolated.reserveClientSeq('a5', 5)).toBe(6);
      expect(await isolated.reserveClientSeq('a5', 5)).toBe(7);
    } finally {
      open.mockRestore();
    }
  });
});

describe('getOrCreateClientId', () => {
  it('giữ cùng clientId sau reload và giữa hai instance module', async () => {
    vi.resetModules();
    const first = await import('./offline-answers');
    const value = await first.getOrCreateClientId();
    expect(value.length).toBeGreaterThanOrEqual(16);

    vi.resetModules();
    const reloaded = await import('./offline-answers');
    expect(await reloaded.getOrCreateClientId()).toBe(value);
  });

  it('hai lời gọi đồng thời vẫn trả cùng một clientId', async () => {
    vi.resetModules();
    const isolated = await import('./offline-answers');

    const [first, second] = await Promise.all([
      isolated.getOrCreateClientId(),
      isolated.getOrCreateClientId(),
    ]);

    expect(second).toBe(first);
  });

  it('vẫn cấp clientId khi IndexedDB không mở được', async () => {
    vi.resetModules();
    const isolated = await import('./offline-answers');
    const open = vi.spyOn(globalThis.indexedDB, 'open').mockImplementation(() => {
      throw new Error('blocked');
    });

    try {
      const first = await isolated.getOrCreateClientId();
      const second = await isolated.getOrCreateClientId();
      expect(first.length).toBeGreaterThanOrEqual(16);
      expect(second).toBe(first);
    } finally {
      open.mockRestore();
    }
  });
});

describe('savePendingAnswer', () => {
  it('giữ lựa chọn có clientSeq lớn hơn khi ghi ngược thứ tự vào hàng đợi', async () => {
    await cache('a9');
    const savedAt = '2099-01-01T00:00:00.000Z';

    await savePendingAnswer(
      {
        attemptId: 'a9',
        questionId: 'q1',
        optionIds: ['B'],
        clientSeq: 9,
        clientId: 'client-test',
        savedAt,
      },
      0,
    );
    await savePendingAnswer(
      {
        attemptId: 'a9',
        questionId: 'q1',
        optionIds: ['A'],
        clientSeq: 8,
        clientId: 'client-test',
        savedAt,
      },
      0,
    );

    const remaining = await getQueuedAnswers('a9');
    expect(remaining).toHaveLength(1);
    expect(remaining[0]).toMatchObject({ clientSeq: 9, optionIds: ['B'] });
  });
});

describe('removeQueuedAnswerIfSeq', () => {
  const savedAt = '2099-01-01T00:00:00.000Z';

  it('không xóa lựa chọn mới hơn khi xác nhận một seq cũ', async () => {
    await cache('a4');
    await savePendingAnswer(
      {
        attemptId: 'a4',
        questionId: 'q1',
        optionIds: ['A'],
        clientSeq: 8,
        clientId: 'client-test',
        savedAt,
      },
      0,
    );
    await savePendingAnswer(
      {
        attemptId: 'a4',
        questionId: 'q1',
        optionIds: ['B'],
        clientSeq: 9,
        clientId: 'client-test',
        savedAt,
      },
      0,
    );

    expect(await removeQueuedAnswerIfSeq('a4', 'q1', 8)).toBe(false);
    const remaining = await getQueuedAnswers('a4');
    expect(remaining).toHaveLength(1);
    expect(remaining[0]?.optionIds).toEqual(['B']);

    expect(await removeQueuedAnswerIfSeq('a4', 'q1', 9)).toBe(true);
    expect(await getQueuedAnswers('a4')).toHaveLength(0);
  });

  it('trả false khi không còn bản ghi nào để xóa', async () => {
    await cache('a6');

    expect(await removeQueuedAnswerIfSeq('a6', 'q1', 1)).toBe(false);
  });
});
