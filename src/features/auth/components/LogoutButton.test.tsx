// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PendingAnswer } from '@/features/attempts/lib/offline-answers';

const replace = vi.fn();
const refresh = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace, refresh }) }));

const getAllQueuedAnswers = vi.fn(async (): Promise<PendingAnswer[]> => []);
const clearAllQueuedAnswers = vi.fn(async (): Promise<void> => undefined);
const removeQueuedAnswerIfSeq = vi.fn(
  async (attemptId: string, questionId: string, clientSeq: number): Promise<boolean> => {
    void attemptId;
    void questionId;
    void clientSeq;
    return true;
  },
);
vi.mock('@/features/attempts/lib/offline-answers', () => ({
  getAllQueuedAnswers: () => getAllQueuedAnswers(),
  clearAllQueuedAnswers: () => clearAllQueuedAnswers(),
  removeQueuedAnswerIfSeq: (attemptId: string, questionId: string, clientSeq: number) =>
    removeQueuedAnswerIfSeq(attemptId, questionId, clientSeq),
}));

import { LogoutButton } from './LogoutButton';

beforeEach(() => {
  replace.mockReset();
  refresh.mockReset();
  getAllQueuedAnswers.mockReset();
  getAllQueuedAnswers.mockResolvedValue([]);
  clearAllQueuedAnswers.mockReset();
  removeQueuedAnswerIfSeq.mockReset();
  vi.unstubAllGlobals();
});

describe('LogoutButton', () => {
  it('flushes queued answers before logout and clears queue after success', async () => {
    getAllQueuedAnswers
      .mockResolvedValueOnce([
        {
          attemptId: 'a1',
          questionId: 'q1',
          optionIds: ['o1'],
          clientSeq: 2,
          clientId: 'c1',
          savedAt: '2026-01-01T00:00:00.000Z',
        },
      ])
      .mockResolvedValueOnce([]);
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ status: 'accepted' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      );
    vi.stubGlobal('fetch', fetchMock as unknown as typeof fetch);

    render(<LogoutButton />);
    fireEvent.click(screen.getByRole('button', { name: 'Đăng xuất' }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith('/api/auth/logout', { method: 'POST' });
    });
    expect(fetchMock.mock.calls[0]?.[0]).toContain('/api/attempts/a1/answers');
    expect(clearAllQueuedAnswers).toHaveBeenCalled();
    expect(replace).toHaveBeenCalledWith('/login');
  });

  it('keeps queue when offline logout flush fails and user cancels', async () => {
    getAllQueuedAnswers.mockResolvedValue([
      {
        attemptId: 'a1',
        questionId: 'q1',
        optionIds: ['o1'],
        clientSeq: 2,
        clientId: 'c1',
        savedAt: '2026-01-01T00:00:00.000Z',
      },
    ]);
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('offline'));
    vi.stubGlobal('fetch', fetchMock as unknown as typeof fetch);

    render(<LogoutButton />);
    fireEvent.click(screen.getByRole('button', { name: 'Đăng xuất' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Đăng xuất và bỏ các câu này?');
    });
    fireEvent.click(screen.getByRole('button', { name: 'Hủy' }));

    expect(clearAllQueuedAnswers).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
  });

  it('clears queue only after logout succeeds when user confirms discard', async () => {
    getAllQueuedAnswers.mockResolvedValue([
      {
        attemptId: 'a1',
        questionId: 'q1',
        optionIds: ['o1'],
        clientSeq: 2,
        clientId: 'c1',
        savedAt: '2026-01-01T00:00:00.000Z',
      },
    ]);
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('offline'))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      );
    vi.stubGlobal('fetch', fetchMock as unknown as typeof fetch);

    render(<LogoutButton />);
    fireEvent.click(screen.getByRole('button', { name: 'Đăng xuất' }));
    await screen.findByRole('button', { name: 'Đăng xuất và bỏ' });
    fireEvent.click(screen.getByRole('button', { name: 'Đăng xuất và bỏ' }));

    await waitFor(() => {
      expect(replace).toHaveBeenCalledWith('/login');
    });
    expect(clearAllQueuedAnswers).toHaveBeenCalledTimes(1);
  });

  it('keeps queue when the session already ended on another device', async () => {
    getAllQueuedAnswers.mockResolvedValue([
      {
        attemptId: 'a1',
        questionId: 'q1',
        optionIds: ['o1'],
        clientSeq: 2,
        clientId: 'c1',
        savedAt: '2026-01-01T00:00:00.000Z',
      },
    ]);
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: false, code: 'SESSION_ENDED' }), {
          status: 401,
          headers: { 'content-type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      );
    vi.stubGlobal('fetch', fetchMock as unknown as typeof fetch);

    render(<LogoutButton />);
    fireEvent.click(screen.getByRole('button', { name: 'Đăng xuất' }));

    await waitFor(() => {
      expect(replace).toHaveBeenCalledWith('/login');
    });
    expect(clearAllQueuedAnswers).not.toHaveBeenCalled();
  });

  it('keeps queue when flush gets ambiguous 404 and asks before discard', async () => {
    getAllQueuedAnswers.mockResolvedValue([
      {
        attemptId: 'a1',
        questionId: 'q1',
        optionIds: ['o1'],
        clientSeq: 2,
        clientId: 'c1',
        savedAt: '2026-01-01T00:00:00.000Z',
      },
    ]);
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response(null, { status: 404 }));
    vi.stubGlobal('fetch', fetchMock as unknown as typeof fetch);

    render(<LogoutButton />);
    fireEvent.click(screen.getByRole('button', { name: 'Đăng xuất' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Đăng xuất và bỏ các câu này?');
    });
    expect(removeQueuedAnswerIfSeq).not.toHaveBeenCalled();
    expect(clearAllQueuedAnswers).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
  });

  it('does not clear queue when the logout request fails', async () => {
    getAllQueuedAnswers.mockResolvedValue([]);
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: false }), {
        status: 500,
        headers: { 'content-type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock as unknown as typeof fetch);

    render(<LogoutButton />);
    fireEvent.click(screen.getByRole('button', { name: 'Đăng xuất' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Không đăng xuất được');
    });
    expect(clearAllQueuedAnswers).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
  });
});
