// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Attempt, AttemptQuestion } from '@/features/shared/domain/types';
import type { ActionState } from '@/features/shared/action-state';
import {
  ATTEMPT_ACCESS_NOTICE_KEY,
  ATTEMPT_UNAVAILABLE_NOTICE,
} from '@/features/attempts/lib/access-notice';

const saveAnswerAction = vi.fn<(input: unknown) => Promise<ActionState>>();
const submitAttemptAction = vi.fn<(attemptId: string) => Promise<ActionState>>();
const queuedAnswers = vi.hoisted(() => ({
  getQueuedAnswers: vi.fn(
    async () => [] as import('@/features/attempts/lib/offline-answers').PendingAnswer[],
  ),
}));
const queueRemove = vi.hoisted(() => ({ removeQueuedAnswerIfSeq: vi.fn(async () => true) }));
const queueSeq = vi.hoisted(() => ({ reserveClientSeq: vi.fn(async () => 7) }));
const queueClient = vi.hoisted(() => ({ getOrCreateClientId: vi.fn(async () => 'client-1') }));
const queueState = vi.hoisted(() => ({ cleared: false }));

vi.mock('@/features/attempts/actions', () => ({
  saveAnswerAction: (input: unknown) => saveAnswerAction(input),
  submitAttemptAction: (attemptId: string) => submitAttemptAction(attemptId),
}));

vi.mock('@/features/attempts/lib/offline-answers', () => ({
  cacheAttempt: vi.fn(async () => undefined),
  savePendingAnswer: vi.fn(async () => undefined),
  cacheAnswer: vi.fn(async () => undefined),
  getQueuedAnswers: queuedAnswers.getQueuedAnswers,
  removeQueuedAnswerIfSeq: queueRemove.removeQueuedAnswerIfSeq,
  clearAttemptQueue: vi.fn(async () => {
    queueState.cleared = true;
  }),
  getCurrentQuestionIndex: vi.fn(async () => null),
  saveCurrentQuestionIndex: vi.fn(async () => undefined),
  reserveClientSeq: queueSeq.reserveClientSeq,
  getOrCreateClientId: queueClient.getOrCreateClientId,
}));

const router = { refresh: vi.fn(), push: vi.fn(), replace: vi.fn(), back: vi.fn() };
vi.mock('next/navigation', () => ({
  useRouter: () => router,
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
}));

import { AttemptView } from './AttemptView';

const attempt: Attempt = {
  id: 'a1',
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

const questions: AttemptQuestion[] = [
  {
    id: 'q1',
    index: 1,
    type: 'single',
    prompt: 'Câu một',
    points: 5,
    options: [
      { id: 'o1', label: 'Đáp án A' },
      { id: 'o2', label: 'Đáp án B' },
    ],
  },
  {
    id: 'q2',
    index: 2,
    type: 'single',
    prompt: 'Câu hai',
    points: 5,
    options: [{ id: 'o3', label: 'Đáp án C' }],
  },
];

const savedStatus = () => screen.getByRole('status', { name: 'Trạng thái lưu' });
const defaultTitle = <h1 className="min-w-0 truncate text-lg font-semibold">Đề thử</h1>;

function deferred() {
  let resolve!: (value: ActionState) => void;
  const promise = new Promise<ActionState>((innerResolve) => {
    resolve = innerResolve;
  });
  return { promise, resolve };
}

function deferredNumber() {
  let resolve!: (value: number) => void;
  const promise = new Promise<number>((innerResolve) => {
    resolve = innerResolve;
  });
  return { promise, resolve };
}

afterEach(() => {
  sessionStorage.clear();
});

beforeEach(() => {
  sessionStorage.clear();
  saveAnswerAction.mockReset();
  submitAttemptAction.mockReset();
  queuedAnswers.getQueuedAnswers.mockReset();
  queuedAnswers.getQueuedAnswers.mockResolvedValue([]);
  queueRemove.removeQueuedAnswerIfSeq.mockReset();
  queueRemove.removeQueuedAnswerIfSeq.mockResolvedValue(true);
  queueSeq.reserveClientSeq.mockReset();
  queueSeq.reserveClientSeq.mockResolvedValue(7);
  queueClient.getOrCreateClientId.mockReset();
  queueClient.getOrCreateClientId.mockResolvedValue('client-1');
  queueState.cleared = false;
  router.refresh.mockReset();
  router.push.mockReset();
  router.replace.mockReset();
});

describe('AttemptView', () => {
  it('render tiêu đề từ node server được truyền vào', () => {
    render(
      <AttemptView
        attempt={attempt}
        questions={questions}
        title={<h1 className="min-w-0 truncate text-lg font-semibold">Tiêu đề server</h1>}
      />,
    );

    expect(screen.getByRole('heading', { name: 'Tiêu đề server' })).toBeInTheDocument();
    expect(screen.queryByText('Đề thử')).not.toBeInTheDocument();
  });

  it('gửi lựa chọn lên server với clientSeq và báo đã lưu khi thành công', async () => {
    const pending = deferred();
    saveAnswerAction.mockReturnValue(pending.promise);

    render(<AttemptView attempt={attempt} questions={questions} title={defaultTitle} />);

    fireEvent.click(screen.getByLabelText('Đáp án A'));

    await waitFor(() =>
      expect(saveAnswerAction).toHaveBeenCalledWith({
        attemptId: 'a1',
        questionId: 'q1',
        optionIds: ['o1'],
        clientSeq: 7,
        clientId: 'client-1',
      }),
    );
    expect(savedStatus()).toHaveTextContent('Chưa lưu');

    pending.resolve({ ok: true, message: 'Đã lưu.', fieldErrors: {} });

    await waitFor(() => expect(savedStatus()).toHaveTextContent('Đã lưu'));
  });

  it('giữ trạng thái chưa lưu và báo lỗi khi server từ chối', async () => {
    saveAnswerAction.mockResolvedValue({
      ok: false,
      message: 'Đáp án không hợp lệ.',
      fieldErrors: {},
    });

    render(<AttemptView attempt={attempt} questions={questions} title={defaultTitle} />);

    fireEvent.click(screen.getByLabelText('Đáp án A'));

    expect(await screen.findByRole('alert')).toHaveTextContent('Đáp án không hợp lệ.');
    expect(savedStatus()).toHaveTextContent('Chưa lưu');
  });

  it('áp dụng đáp án máy chủ và xóa hàng đợi khi stale không còn bản mới hơn', async () => {
    saveAnswerAction.mockResolvedValue({
      ok: false,
      stale: true,
      currentOptionIds: ['o2'],
      message: 'Đáp án trên máy chủ đã mới hơn; đã đồng bộ lại.',
      fieldErrors: {},
    });

    render(<AttemptView attempt={attempt} questions={questions} title={defaultTitle} />);

    fireEvent.click(screen.getByLabelText('Đáp án A'));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Đáp án trên máy chủ đã mới hơn; đã đồng bộ lại.',
    );
    await waitFor(() =>
      expect(queueRemove.removeQueuedAnswerIfSeq).toHaveBeenCalledWith('a1', 'q1', 7),
    );
    await waitFor(() => expect(screen.getByLabelText('Đáp án B')).toBeChecked());
    expect(screen.getByLabelText('Đáp án A')).not.toBeChecked();
    expect(savedStatus()).toHaveTextContent('Đã lưu');
  });

  it('giữ lựa chọn mới của máy này và báo chưa lưu khi stale còn bản mới hơn', async () => {
    const newer = {
      attemptId: 'a1',
      questionId: 'q1',
      optionIds: ['o2'],
      clientSeq: 9,
      clientId: 'client-1',
      savedAt: '2099-01-01T00:00:00.000Z',
    };
    saveAnswerAction.mockResolvedValue({
      ok: false,
      stale: true,
      currentOptionIds: ['o2'],
      message: 'Đáp án trên máy chủ đã mới hơn.',
      fieldErrors: {},
    });
    queueRemove.removeQueuedAnswerIfSeq.mockResolvedValue(false);

    render(<AttemptView attempt={attempt} questions={questions} title={defaultTitle} />);
    // Chờ lượt đẩy hàng đợi lúc mở trang xong rồi mới mô phỏng bản ghi mới hơn.
    await waitFor(() => expect(queuedAnswers.getQueuedAnswers).toHaveBeenCalledTimes(2));
    queuedAnswers.getQueuedAnswers.mockResolvedValue([newer]);

    fireEvent.click(screen.getByLabelText('Đáp án A'));

    expect(await screen.findByRole('alert')).toHaveTextContent('Đáp án trên máy chủ đã mới hơn.');
    await waitFor(() =>
      expect(queueRemove.removeQueuedAnswerIfSeq).toHaveBeenCalledWith('a1', 'q1', 7),
    );
    expect(screen.getByLabelText('Đáp án A')).toBeChecked();
    expect(screen.getByLabelText('Đáp án B')).not.toBeChecked();
    expect(savedStatus()).toHaveTextContent('Chưa lưu');
  });

  it('giữ lựa chọn mới nhất khi phản hồi stale của lần chọn trước về muộn', async () => {
    const firstSave = deferred();
    const secondSave = deferred();
    saveAnswerAction.mockImplementation(async (input) => {
      const data = input as { optionIds: string[] };
      return data.optionIds.includes('o1') ? firstSave.promise : secondSave.promise;
    });
    const secondReservation = deferredNumber();
    queueSeq.reserveClientSeq
      .mockResolvedValueOnce(7)
      .mockReturnValueOnce(secondReservation.promise);

    render(<AttemptView attempt={attempt} questions={questions} title={defaultTitle} />);

    fireEvent.click(screen.getByLabelText('Đáp án A'));
    await waitFor(() => expect(saveAnswerAction).toHaveBeenCalledTimes(1));

    // Chọn B trong lúc lần cấp số thứ hai còn chờ: mô phỏng đúng khoảng thời gian
    // trước khi máy này kịp ghi nhận clientSeq mới.
    fireEvent.click(screen.getByLabelText('Đáp án B'));
    expect(screen.getByLabelText('Đáp án B')).toBeChecked();

    firstSave.resolve({
      ok: false,
      stale: true,
      currentOptionIds: ['o1'],
      message: 'Đáp án trên máy chủ đã mới hơn; đã đồng bộ lại.',
      fieldErrors: {},
    });
    await waitFor(() =>
      expect(queueRemove.removeQueuedAnswerIfSeq).toHaveBeenCalledWith('a1', 'q1', 7),
    );
    expect(screen.getByLabelText('Đáp án B')).toBeChecked();
    expect(screen.getByLabelText('Đáp án A')).not.toBeChecked();
    expect(savedStatus()).toHaveTextContent('Chưa lưu');

    secondReservation.resolve(8);
    await waitFor(() => expect(saveAnswerAction).toHaveBeenCalledTimes(2));
    expect(savedStatus()).toHaveTextContent('Chưa lưu');

    secondSave.resolve({ ok: true, message: 'Đã lưu.', fieldErrors: {} });
    await waitFor(() => expect(savedStatus()).toHaveTextContent('Đã lưu'));
  });

  it('nộp bài qua server action rồi chuyển sang trang kết quả', async () => {
    submitAttemptAction.mockResolvedValue({
      ok: true,
      terminal: true,
      message: 'Bài làm đã được nộp.',
      fieldErrors: {},
    });

    render(<AttemptView attempt={attempt} questions={questions} title={defaultTitle} />);

    fireEvent.click(screen.getAllByRole('button', { name: 'Nộp bài' })[0]);
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Nộp bài' }));

    await waitFor(() => expect(submitAttemptAction).toHaveBeenCalledWith('a1'));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/attempts/a1/result'));
  });

  it.each([
    [
      'Next 16 fallback 404',
      Object.assign(new Error('NEXT_HTTP_ERROR_FALLBACK;404'), {
        digest: 'NEXT_HTTP_ERROR_FALLBACK;404',
      }),
    ],
    ['legacy NEXT_NOT_FOUND', new Error('NEXT_NOT_FOUND')],
  ])(
    'nộp bài thủ công gặp lỗi mất quyền %s thì rời trang ngay kèm thông báo',
    async (_label, error) => {
      submitAttemptAction.mockRejectedValue(error);
      const fetchMock = vi.fn<typeof fetch>(async (input) => {
        if (String(input).includes('/clock')) {
          return Response.json({
            serverNow: '2099-01-01T00:00:00.000Z',
            expiresAt: '2099-01-01T00:30:00.000Z',
            status: 'IN_PROGRESS',
          });
        }
        return new Response(null, { status: 404 });
      });
      vi.stubGlobal('fetch', fetchMock);
      try {
        render(<AttemptView attempt={attempt} questions={questions} title={defaultTitle} />);

        fireEvent.click(screen.getAllByRole('button', { name: 'Nộp bài' })[0]);
        const dialog = await screen.findByRole('dialog');
        fireEvent.click(within(dialog).getByRole('button', { name: 'Nộp bài' }));

        await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/exams'));
        expect(router.replace).toHaveBeenCalledTimes(1);
        expect(screen.queryByLabelText('Đáp án A')).not.toBeInTheDocument();
        expect(screen.getByRole('alert')).toHaveTextContent(ATTEMPT_UNAVAILABLE_NOTICE);
        expect(sessionStorage.getItem(ATTEMPT_ACCESS_NOTICE_KEY)).toBe(ATTEMPT_UNAVAILABLE_NOTICE);
      } finally {
        vi.unstubAllGlobals();
      }
    },
  );

  it('nộp bài thủ công gặp lỗi mạng tạm thời thì giữ câu hỏi và báo lỗi chung', async () => {
    submitAttemptAction.mockRejectedValue(new Error('network down'));
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      if (String(input).includes('/clock')) {
        return Response.json({
          serverNow: '2099-01-01T00:00:00.000Z',
          expiresAt: '2099-01-01T00:30:00.000Z',
          status: 'IN_PROGRESS',
        });
      }
      return new Response(null, { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);
    try {
      render(<AttemptView attempt={attempt} questions={questions} title={defaultTitle} />);

      fireEvent.click(screen.getAllByRole('button', { name: 'Nộp bài' })[0]);
      const dialog = await screen.findByRole('dialog');
      fireEvent.click(within(dialog).getByRole('button', { name: 'Nộp bài' }));

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Không nộp được bài. Kiểm tra kết nối và thử lại.',
      );
      expect(screen.getByLabelText('Đáp án A')).toBeInTheDocument();
      expect(router.replace).not.toHaveBeenCalledWith('/exams');
      expect(sessionStorage.getItem(ATTEMPT_ACCESS_NOTICE_KEY)).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('hiện trạng thái đang chốt bài ngay khi đồng hồ về 0', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn(() => new Promise<Response>(() => undefined));
    vi.stubGlobal('fetch', fetchMock);
    try {
      render(
        <AttemptView
          attempt={{
            ...attempt,
            expiresAt: '2099-01-01T00:00:02.000Z',
            serverNow: '2099-01-01T00:00:00.000Z',
          }}
          questions={questions}
          title={defaultTitle}
        />,
      );

      await act(async () => {
        vi.advanceTimersByTime(2000);
      });
      expect(screen.getByText('Đang chốt bài...')).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });

  it('đóng hộp thoại nộp bài khi đồng hồ về 0', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2099-01-01T00:00:00.000Z'));
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>(() => new Promise<Response>(() => undefined)),
    );
    try {
      render(
        <AttemptView
          attempt={{
            ...attempt,
            expiresAt: '2099-01-01T00:00:02.000Z',
            serverNow: '2099-01-01T00:00:00.000Z',
          }}
          questions={questions}
          title={defaultTitle}
        />,
      );

      fireEvent.click(screen.getAllByRole('button', { name: 'Nộp bài' })[0]);
      expect(screen.getByRole('dialog')).toBeInTheDocument();

      await act(async () => {
        await vi.advanceTimersByTimeAsync(2000);
      });
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(screen.getByText('Đang chốt bài...')).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });

  it('giữ trạng thái chốt bài tới khi máy chủ báo trạng thái kết thúc', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2099-01-01T00:00:00.000Z'));
    let resolveClock!: (response: Response) => void;
    const secondClock = new Promise<Response>((resolve) => {
      resolveClock = resolve;
    });
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        Response.json({
          serverNow: '2099-01-01T00:00:00.000Z',
          expiresAt: '2099-01-01T00:00:02.000Z',
          status: 'IN_PROGRESS',
        }),
      )
      .mockReturnValueOnce(secondClock)
      .mockResolvedValueOnce(
        Response.json({
          serverNow: '2099-01-01T00:00:05.000Z',
          expiresAt: '2099-01-01T00:00:02.000Z',
          status: 'IN_PROGRESS',
        }),
      );
    vi.stubGlobal('fetch', fetchMock);
    try {
      render(
        <AttemptView
          attempt={{
            ...attempt,
            expiresAt: '2099-01-01T00:00:02.000Z',
            serverNow: '2099-01-01T00:00:00.000Z',
          }}
          questions={questions}
          title={defaultTitle}
        />,
      );

      await act(async () => {
        await vi.advanceTimersByTimeAsync(2000);
      });
      expect(screen.getByText('Đang chốt bài...')).toBeInTheDocument();
      await act(async () => {
        resolveClock(
          Response.json({
            serverNow: '2099-01-01T00:00:01.000Z',
            expiresAt: '2099-01-01T00:00:02.000Z',
            status: 'IN_PROGRESS',
          }),
        );
        await secondClock;
      });
      expect(screen.getByText('Đang chốt bài...')).toBeInTheDocument();
      expect(screen.getAllByRole('timer')[0]).toHaveTextContent('00:00:01');
      expect(screen.getAllByRole('button', { name: 'Nộp bài' })[0]).toBeDisabled();

      await act(async () => {
        await vi.advanceTimersByTimeAsync(1000);
      });
      expect(router.replace).toHaveBeenCalledWith('/attempts/a1/result');
    } finally {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });

  it('chạy lại /clock ngay khi đồng hồ về 0 trong lúc request trước còn đang bay', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2099-01-01T00:00:00.000Z'));
    let resolveFirst!: (response: Response) => void;
    let resolveSecond!: (response: Response) => void;
    const firstClock = new Promise<Response>((resolve) => {
      resolveFirst = resolve;
    });
    const secondClock = new Promise<Response>((resolve) => {
      resolveSecond = resolve;
    });
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockReturnValueOnce(firstClock)
      .mockReturnValueOnce(secondClock);
    vi.stubGlobal('fetch', fetchMock);
    try {
      render(
        <AttemptView
          attempt={{
            ...attempt,
            expiresAt: '2099-01-01T00:00:02.000Z',
            serverNow: '2099-01-01T00:00:00.000Z',
          }}
          questions={questions}
          title={defaultTitle}
        />,
      );

      await act(async () => {
        await vi.advanceTimersByTimeAsync(2000);
      });
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(screen.getByText('Đang chốt bài...')).toBeInTheDocument();

      await act(async () => {
        resolveFirst(
          Response.json({
            serverNow: '2099-01-01T00:00:00.000Z',
            expiresAt: '2099-01-01T00:00:03.000Z',
            status: 'IN_PROGRESS',
          }),
        );
        await firstClock;
      });
      expect(screen.getByText('Đang chốt bài...')).toBeInTheDocument();
      expect(fetchMock).toHaveBeenCalledTimes(2);

      await act(async () => {
        resolveSecond(
          Response.json({
            serverNow: '2099-01-01T00:00:04.000Z',
            expiresAt: '2099-01-01T00:00:03.000Z',
            status: 'IN_PROGRESS',
          }),
        );
        await secondClock;
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(router.replace).toHaveBeenCalledWith('/attempts/a1/result');
    } finally {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });

  it('giữ overlay và cho thử lại ngay khi flush chốt bài còn dở', async () => {
    const pending = {
      attemptId: 'a1',
      questionId: 'q1',
      optionIds: ['o1'],
      clientSeq: 3,
      clientId: 'client-1',
      savedAt: '2099-01-01T00:00:00.000Z',
    };
    let removed = false;
    let allowAnswers = false;
    queuedAnswers.getQueuedAnswers.mockImplementation(async () => (removed ? [] : [pending]));
    queueRemove.removeQueuedAnswerIfSeq.mockImplementation(async () => {
      removed = true;
      return true;
    });
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = String(input);
      if (url.includes('/clock')) {
        return Response.json({
          serverNow: '2099-01-01T00:31:00.000Z',
          expiresAt: '2099-01-01T00:30:00.000Z',
          status: 'IN_PROGRESS',
        });
      }
      if (url.includes('/answers')) {
        if (!allowAnswers) return new Response(null, { status: 500 });
        return Response.json({ status: 'accepted' });
      }
      return Response.json({});
    });
    vi.stubGlobal('fetch', fetchMock);
    try {
      render(<AttemptView attempt={attempt} questions={questions} title={defaultTitle} />);

      expect(await screen.findByText('Đang chốt bài...')).toBeInTheDocument();
      const retry = await screen.findByRole('button', { name: 'Thử lại ngay' });
      expect(router.replace).not.toHaveBeenCalled();

      allowAnswers = true;
      fireEvent.click(retry);
      await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/attempts/a1/result'));
      expect(removed).toBe(true);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('giữ trạng thái chốt bài và cho thử lại khi không gọi được máy chủ', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2099-01-01T00:00:00.000Z'));
    const fetchMock = vi.fn<typeof fetch>().mockRejectedValue(new Error('offline'));
    vi.stubGlobal('fetch', fetchMock);
    try {
      render(
        <AttemptView
          attempt={{
            ...attempt,
            expiresAt: '2099-01-01T00:00:02.000Z',
            serverNow: '2099-01-01T00:00:00.000Z',
          }}
          questions={questions}
          title={defaultTitle}
        />,
      );

      await act(async () => {
        await vi.advanceTimersByTimeAsync(2000);
      });
      expect(screen.getByText('Đang chốt bài...')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Thử lại ngay' })).toBeInTheDocument();
      expect(screen.getAllByRole('button', { name: 'Nộp bài' })[0]).toBeDisabled();

      const callsAfterExpiry = fetchMock.mock.calls.length;
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1000);
      });
      expect(fetchMock.mock.calls.length).toBeGreaterThan(callsAfterExpiry);
      expect(screen.getByText('Đang chốt bài...')).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });

  it('dùng expiresAt mới nhất từ /clock cho cả hai đồng hồ và lịch chốt bài', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2099-01-01T00:00:00.000Z'));
    const fetchMock = vi.fn<typeof fetch>(async () =>
      Response.json({
        serverNow: '2099-01-01T00:00:00.000Z',
        expiresAt: '2099-01-01T00:01:00.000Z',
        status: 'IN_PROGRESS',
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    try {
      render(
        <AttemptView
          attempt={{
            ...attempt,
            expiresAt: '2099-01-01T00:00:02.000Z',
            serverNow: '2099-01-01T00:00:00.000Z',
          }}
          questions={questions}
          title={defaultTitle}
        />,
      );

      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });
      const timers = screen.getAllByRole('timer');
      expect(timers).toHaveLength(2);
      for (const timer of timers) expect(timer).toHaveTextContent('00:01:00');
      expect(fetchMock).toHaveBeenCalledTimes(1);

      await act(async () => {
        await vi.advanceTimersByTimeAsync(4000);
      });
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(screen.queryByText('Đang chốt bài...')).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });

  it('đặt inert cho phần nền khi overlay chốt bài hiện', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2099-01-01T00:00:00.000Z'));
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>(() => new Promise<Response>(() => undefined)),
    );
    try {
      render(
        <AttemptView
          attempt={{
            ...attempt,
            expiresAt: '2099-01-01T00:00:02.000Z',
            serverNow: '2099-01-01T00:00:00.000Z',
          }}
          questions={questions}
          title={defaultTitle}
        />,
      );
      expect(screen.getByLabelText('Đáp án A').closest('[inert]')).toBeNull();

      await act(async () => {
        await vi.advanceTimersByTimeAsync(2000);
      });
      expect(screen.getByText('Đang chốt bài...')).toBeInTheDocument();
      expect(screen.getByLabelText('Đáp án A').closest('[inert]')).not.toBeNull();
      expect(screen.getByText('Đang chốt bài...').closest('[inert]')).toBeNull();
    } finally {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });

  it('chuyển sang trang kết quả khi đồng hồ server báo đã quá hạn', async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({
        serverNow: '2099-01-01T00:31:00.000Z',
        expiresAt: '2099-01-01T00:30:00.000Z',
        status: 'IN_PROGRESS',
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    try {
      render(<AttemptView attempt={attempt} questions={questions} title={defaultTitle} />);

      await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/attempts/a1/result'));
      expect(router.replace).toHaveBeenCalledTimes(1);
      expect(router.refresh).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('cảnh báo số câu chưa lưu khi mất mạng và vô hiệu nút nộp bài', async () => {
    saveAnswerAction.mockRejectedValue(new Error('offline'));

    render(<AttemptView attempt={attempt} questions={questions} title={defaultTitle} />);

    fireEvent.click(screen.getByLabelText('Đáp án A'));

    const alert = await screen.findByRole('alert');
    await waitFor(() =>
      expect(alert).toHaveTextContent('1 câu chưa lưu trước khi hết giờ sẽ không được tính.'),
    );
    for (const button of screen.getAllByRole('button', { name: 'Nộp bài' })) {
      expect(button).toBeDisabled();
    }
  });

  it('giu hang doi local khi nhan 404 (khong xoa dap an cua nguoi khac)', async () => {
    queuedAnswers.getQueuedAnswers.mockResolvedValue([
      {
        attemptId: 'a1',
        questionId: 'q1',
        optionIds: ['o1'],
        clientSeq: 2,
        clientId: 'client-1',
        savedAt: '2099-01-01T00:00:00.000Z',
      },
    ]);
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).includes('/clock')) {
        return Response.json({
          serverNow: '2099-01-01T00:00:00.000Z',
          expiresAt: '2099-01-01T00:30:00.000Z',
          status: 'IN_PROGRESS',
        });
      }
      return new Response(null, { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock as unknown as typeof fetch);

    render(<AttemptView attempt={attempt} questions={questions} title={defaultTitle} />);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Không lưu được câu trả lời.');
    });
    expect(queueState.cleared).toBe(false);
    expect(queueRemove.removeQueuedAnswerIfSeq).not.toHaveBeenCalled();

    vi.unstubAllGlobals();
  });

  it('giu hang doi va bao dang nhap lai khi het phien', async () => {
    queuedAnswers.getQueuedAnswers.mockResolvedValue([
      {
        attemptId: 'a1',
        questionId: 'q1',
        optionIds: ['o1'],
        clientSeq: 2,
        clientId: 'client-1',
        savedAt: '2099-01-01T00:00:00.000Z',
      },
    ]);
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).includes('/clock')) {
        return Response.json({
          serverNow: '2099-01-01T00:00:00.000Z',
          expiresAt: '2099-01-01T00:30:00.000Z',
          status: 'IN_PROGRESS',
        });
      }
      return new Response(
        JSON.stringify({
          ok: false,
          code: 'SESSION_ENDED',
          message: 'Phiên đăng nhập đã kết thúc. Đăng nhập lại để gửi đáp án đã lưu.',
        }),
        { status: 401, headers: { 'content-type': 'application/json' } },
      );
    });
    vi.stubGlobal('fetch', fetchMock as unknown as typeof fetch);

    render(<AttemptView attempt={attempt} questions={questions} title={defaultTitle} />);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Đăng nhập lại để gửi đáp án đã lưu.');
    });
    expect(screen.getByRole('link', { name: 'Đăng nhập lại' })).toHaveAttribute('href', '/login');
    expect(queueRemove.removeQueuedAnswerIfSeq).not.toHaveBeenCalled();
    expect(queueState.cleared).toBe(false);

    vi.unstubAllGlobals();
  });

  it('không tự chuyển trang khi hết hạn mà còn đáp án chờ', async () => {
    queuedAnswers.getQueuedAnswers.mockImplementation(async () =>
      queueState.cleared
        ? []
        : [
            {
              attemptId: 'a1',
              questionId: 'q1',
              optionIds: ['o2'],
              clientSeq: 3,
              clientId: 'client-1',
              savedAt: '2099-01-01T00:00:00.000Z',
            },
          ],
    );
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/clock')) {
        return Response.json({
          serverNow: '2099-01-01T00:31:00.000Z',
          expiresAt: '2099-01-01T00:30:00.000Z',
          status: 'IN_PROGRESS',
        });
      }
      if (url.includes('/answers')) return Response.json({ status: 'terminal' });
      return Response.json({});
    });
    vi.stubGlobal('fetch', fetchMock);

    try {
      render(<AttemptView attempt={attempt} questions={questions} title={defaultTitle} />);

      const dialog = await screen.findByRole('alertdialog');
      await waitFor(() =>
        expect(dialog).toHaveTextContent('1 câu chưa lưu trước khi hết giờ không được tính.'),
      );
      expect(router.replace).not.toHaveBeenCalled();

      await new Promise((resolve) => setTimeout(resolve, 20));
      window.dispatchEvent(new Event('focus'));
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(router.replace).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('hiển thị lựa chọn đang chờ trong hàng đợi sau khi tải lại trang', async () => {
    queuedAnswers.getQueuedAnswers.mockResolvedValue([
      {
        attemptId: 'a1',
        questionId: 'q1',
        optionIds: ['o2'],
        clientSeq: 3,
        clientId: 'client-1',
        savedAt: '2099-01-01T00:00:00.000Z',
      },
    ]);

    render(<AttemptView attempt={attempt} questions={questions} title={defaultTitle} />);

    await waitFor(() => expect(screen.getByLabelText('Đáp án B')).toBeChecked());
    expect(screen.getByLabelText('Đáp án A')).not.toBeChecked();
  });

  it('clock 404 khi đang chốt bài: bỏ overlay, dừng retry và rời trang kèm thông báo', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2099-01-01T00:00:00.000Z'));
    let clockCalls = 0;
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = String(input);
      if (url.includes('/clock')) {
        clockCalls += 1;
        if (clockCalls === 1) {
          return Response.json({
            serverNow: '2099-01-01T00:00:00.000Z',
            expiresAt: '2099-01-01T00:00:02.000Z',
            status: 'IN_PROGRESS',
          });
        }
        return new Response(null, { status: 404 });
      }
      return new Response(null, { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);
    try {
      render(
        <AttemptView
          attempt={{
            ...attempt,
            expiresAt: '2099-01-01T00:00:02.000Z',
            serverNow: '2099-01-01T00:00:00.000Z',
          }}
          questions={questions}
          title={defaultTitle}
        />,
      );

      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(screen.getByLabelText('Đáp án A')).toBeInTheDocument();

      await act(async () => {
        await vi.advanceTimersByTimeAsync(2000);
      });

      expect(
        fetchMock.mock.calls.filter((call) => String(call[0]).includes('/clock')),
      ).toHaveLength(2);
      expect(screen.queryByText('Đang chốt bài...')).not.toBeInTheDocument();
      expect(screen.queryByLabelText('Đáp án A')).not.toBeInTheDocument();
      expect(screen.getByRole('alert')).toHaveTextContent(ATTEMPT_UNAVAILABLE_NOTICE);
      expect(router.replace).toHaveBeenCalledWith('/exams');
      expect(router.replace).toHaveBeenCalledTimes(1);
      expect(sessionStorage.getItem(ATTEMPT_ACCESS_NOTICE_KEY)).toBe(ATTEMPT_UNAVAILABLE_NOTICE);

      const callsAfterLeaving = fetchMock.mock.calls.length;
      await act(async () => {
        await vi.advanceTimersByTimeAsync(31_000);
      });
      expect(fetchMock.mock.calls.length).toBe(callsAfterLeaving);
      expect(router.replace).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });

  it.each([401, 403, 404, 410])(
    'clock trả %i là lỗi vĩnh viễn: rời trang, ẩn câu hỏi và không gọi lại',
    async (status) => {
      const fetchMock = vi.fn<typeof fetch>(async () => new Response(null, { status }));
      vi.stubGlobal('fetch', fetchMock);
      try {
        render(<AttemptView attempt={attempt} questions={questions} title={defaultTitle} />);

        await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/exams'));
        expect(router.replace).toHaveBeenCalledTimes(1);
        expect(screen.queryByLabelText('Đáp án A')).not.toBeInTheDocument();
        expect(screen.getByRole('alert')).toHaveTextContent(ATTEMPT_UNAVAILABLE_NOTICE);
        expect(sessionStorage.getItem(ATTEMPT_ACCESS_NOTICE_KEY)).toBe(ATTEMPT_UNAVAILABLE_NOTICE);

        const calls = fetchMock.mock.calls.length;
        window.dispatchEvent(new Event('focus'));
        await new Promise((resolve) => setTimeout(resolve, 20));
        expect(fetchMock.mock.calls.length).toBe(calls);
      } finally {
        vi.unstubAllGlobals();
      }
    },
  );

  it('giữ overlay và thử lại khi /clock trả 500 tạm thời, rồi chuyển kết quả khi server báo hết giờ', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2099-01-01T00:00:00.000Z'));
    let clockCalls = 0;
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = String(input);
      if (!url.includes('/clock')) return new Response(null, { status: 404 });
      clockCalls += 1;
      if (clockCalls === 1) {
        return Response.json({
          serverNow: '2099-01-01T00:00:00.000Z',
          expiresAt: '2099-01-01T00:00:02.000Z',
          status: 'IN_PROGRESS',
        });
      }
      if (clockCalls === 2) {
        return new Response(null, { status: 500 });
      }
      return Response.json({
        serverNow: '2099-01-01T00:00:05.000Z',
        expiresAt: '2099-01-01T00:00:02.000Z',
        status: 'IN_PROGRESS',
      });
    });
    vi.stubGlobal('fetch', fetchMock);
    try {
      render(
        <AttemptView
          attempt={{
            ...attempt,
            expiresAt: '2099-01-01T00:00:02.000Z',
            serverNow: '2099-01-01T00:00:00.000Z',
          }}
          questions={questions}
          title={defaultTitle}
        />,
      );

      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(2000);
      });
      expect(screen.getByText('Đang chốt bài...')).toBeInTheDocument();
      expect(clockCalls).toBe(2);
      expect(router.replace).not.toHaveBeenCalled();

      await act(async () => {
        await vi.advanceTimersByTimeAsync(1000);
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(clockCalls).toBe(3);
      expect(router.replace).toHaveBeenCalledWith('/attempts/a1/result');
      expect(router.replace).not.toHaveBeenCalledWith('/exams');
    } finally {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });

  it.each([408, 425, 429])(
    'clock trả %i là lỗi tạm thời: giữ overlay, giữ câu hỏi và thử lại tới khi xong',
    async (status) => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2099-01-01T00:00:00.000Z'));
      let clockCalls = 0;
      const fetchMock = vi.fn<typeof fetch>(async (input) => {
        const url = String(input);
        if (!url.includes('/clock')) return new Response(null, { status: 404 });
        clockCalls += 1;
        if (clockCalls === 1) {
          return Response.json({
            serverNow: '2099-01-01T00:00:00.000Z',
            expiresAt: '2099-01-01T00:00:02.000Z',
            status: 'IN_PROGRESS',
          });
        }
        if (clockCalls === 2) {
          return new Response(null, { status });
        }
        return Response.json({
          serverNow: '2099-01-01T00:00:05.000Z',
          expiresAt: '2099-01-01T00:00:02.000Z',
          status: 'IN_PROGRESS',
        });
      });
      vi.stubGlobal('fetch', fetchMock);
      try {
        render(
          <AttemptView
            attempt={{
              ...attempt,
              expiresAt: '2099-01-01T00:00:02.000Z',
              serverNow: '2099-01-01T00:00:00.000Z',
            }}
            questions={questions}
            title={defaultTitle}
          />,
        );

        await act(async () => {
          await vi.advanceTimersByTimeAsync(0);
        });
        await act(async () => {
          await vi.advanceTimersByTimeAsync(2000);
        });
        expect(clockCalls).toBe(2);
        expect(screen.getByText('Đang chốt bài...')).toBeInTheDocument();
        expect(screen.getByLabelText('Đáp án A')).toBeInTheDocument();
        expect(router.replace).not.toHaveBeenCalled();
        expect(sessionStorage.getItem(ATTEMPT_ACCESS_NOTICE_KEY)).toBeNull();

        await act(async () => {
          await vi.advanceTimersByTimeAsync(1000);
          await vi.advanceTimersByTimeAsync(0);
        });
        expect(clockCalls).toBe(3);
        expect(router.replace).toHaveBeenCalledWith('/attempts/a1/result');
        expect(router.replace).not.toHaveBeenCalledWith('/exams');
      } finally {
        vi.useRealTimers();
        vi.unstubAllGlobals();
      }
    },
  );

  it('clock 200 báo SUBMITTED cho lượt trên đề bị ẩn vẫn chuyển tới trang kết quả', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      Response.json({
        serverNow: '2099-01-01T00:00:00.000Z',
        expiresAt: '2099-01-01T00:30:00.000Z',
        status: 'SUBMITTED',
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    try {
      render(<AttemptView attempt={attempt} questions={questions} title={defaultTitle} />);

      await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/attempts/a1/result'));
      expect(router.replace).not.toHaveBeenCalledWith('/exams');
      expect(sessionStorage.getItem(ATTEMPT_ACCESS_NOTICE_KEY)).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
