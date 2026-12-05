// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getQueuedAnswers: vi.fn(),
  clearAttemptQueue: vi.fn(),
}));

vi.mock('@/features/attempts/lib/offline-answers', () => ({
  getQueuedAnswers: mocks.getQueuedAnswers,
  clearAttemptQueue: mocks.clearAttemptQueue,
}));

import { AttemptQueueCleanup } from './AttemptQueueCleanup';

beforeEach(() => {
  mocks.getQueuedAnswers.mockReset();
  mocks.clearAttemptQueue.mockReset();
  mocks.clearAttemptQueue.mockResolvedValue(undefined);
});

describe('AttemptQueueCleanup', () => {
  it('báo số câu chưa lưu trước khi xóa hàng đợi', async () => {
    mocks.getQueuedAnswers.mockResolvedValue([
      {
        attemptId: 'a1',
        questionId: 'q1',
        optionIds: ['o1'],
        clientSeq: 1,
        savedAt: '2026-12-05T00:00:00.000Z',
      },
      {
        attemptId: 'a1',
        questionId: 'q2',
        optionIds: ['o2'],
        clientSeq: 2,
        savedAt: '2026-12-05T00:00:00.000Z',
      },
    ]);

    render(<AttemptQueueCleanup attemptId="a1" status="EXPIRED" />);

    const status = await screen.findByRole('status');
    expect(status).toHaveTextContent('2 câu chưa lưu trước khi hết giờ không được tính.');
    await waitFor(() => expect(mocks.clearAttemptQueue).toHaveBeenCalledWith('a1'));
  });

  it('dùng câu chữ SUBMITTED và đọc hàng đợi trước khi xóa', async () => {
    const order: string[] = [];
    mocks.getQueuedAnswers.mockImplementation(async () => {
      order.push('read');
      return [
        {
          attemptId: 'a1',
          questionId: 'q1',
          optionIds: ['o1'],
          clientSeq: 1,
          savedAt: '2026-12-05T00:00:00.000Z',
        },
      ];
    });
    mocks.clearAttemptQueue.mockImplementation(async () => {
      order.push('clear');
    });

    render(<AttemptQueueCleanup attemptId="a1" status="SUBMITTED" />);

    const status = await screen.findByRole('status');
    expect(status).toHaveTextContent('1 câu chưa lưu đã không được tính.');
    await waitFor(() => expect(order).toEqual(['read', 'clear']));
  });
});
