import { beforeEach, describe, expect, it, vi } from 'vitest';

const getSession = vi.fn();
vi.mock('@/features/auth/session', () => ({ getSession: () => getSession() }));
vi.mock('server-only', () => ({}));

const saveAnswer = vi.fn();
vi.mock('@/features/attempts/lib/attempt-service', () => ({
  saveAnswer: (input: unknown) => saveAnswer(input),
}));

import { POST } from './route';

const ctx = {
  params: Promise.resolve({ attemptId: 'a1' }),
} as RouteContext<'/api/attempts/[attemptId]/answers'>;

function request(body: unknown) {
  return new Request('http://localhost/api/attempts/a1/answers', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

const validBody = { questionId: 'q1', optionIds: ['o1'], clientSeq: 4, clientId: 'client-1' };

beforeEach(() => {
  getSession.mockReset();
  saveAnswer.mockReset();
});

describe('POST /api/attempts/[attemptId]/answers', () => {
  it('tra 401 SESSION_ENDED khi chua dang nhap de client giu hang doi', async () => {
    getSession.mockResolvedValue(null);

    const response = await POST(request(validBody), ctx);

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toMatchObject({
      ok: false,
      code: 'SESSION_ENDED',
    });
    expect(saveAnswer).not.toHaveBeenCalled();
  });

  it('tra 401 SESSION_ENDED khi chua dang nhap du attemptId khong ton tai', async () => {
    getSession.mockResolvedValue(null);
    const missingCtx = {
      params: Promise.resolve({ attemptId: 'missing-attempt' }),
    } as RouteContext<'/api/attempts/[attemptId]/answers'>;

    const response = await POST(request(validBody), missingCtx);

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toMatchObject({
      ok: false,
      code: 'SESSION_ENDED',
    });
    expect(saveAnswer).not.toHaveBeenCalled();
  });

  it('trả 404 khi bài làm thuộc học viên khác', async () => {
    getSession.mockResolvedValue({ id: 's1', name: 'Student', username: 's', role: 'STUDENT' });
    saveAnswer.mockResolvedValue({ status: 'not-found' });

    const response = await POST(request(validBody), ctx);

    expect(response.status).toBe(404);
    expect(saveAnswer).toHaveBeenCalledWith(
      expect.objectContaining({ attemptId: 'a1', studentId: 's1', questionId: 'q1' }),
    );
  });

  it('trả 400 khi body không hợp lệ', async () => {
    getSession.mockResolvedValue({ id: 's1', name: 'Student', username: 's', role: 'STUDENT' });

    const response = await POST(request({ questionId: '', optionIds: 'x' }), ctx);

    expect(response.status).toBe(400);
    expect(saveAnswer).not.toHaveBeenCalled();
  });

  it('trả accepted khi lưu thành công', async () => {
    getSession.mockResolvedValue({ id: 's1', name: 'Student', username: 's', role: 'STUDENT' });
    saveAnswer.mockResolvedValue({ status: 'saved' });

    const response = await POST(request(validBody), ctx);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({ status: 'accepted' });
    expect(saveAnswer).toHaveBeenCalledWith({
      attemptId: 'a1',
      studentId: 's1',
      questionId: 'q1',
      optionIds: ['o1'],
      clientSeq: 4,
      clientId: 'client-1',
    });
  });

  it('trả terminal khi bài đã kết thúc', async () => {
    getSession.mockResolvedValue({ id: 's1', name: 'Student', username: 's', role: 'STUDENT' });
    saveAnswer.mockResolvedValue({ status: 'terminal' });

    const response = await POST(request(validBody), ctx);

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ status: 'terminal' });
  });

  it('trả stale kèm currentOptionIds khi server đã có bản mới hơn', async () => {
    getSession.mockResolvedValue({ id: 's1', name: 'Student', username: 's', role: 'STUDENT' });
    saveAnswer.mockResolvedValue({ status: 'stale', currentOptionIds: ['o2'] });

    const response = await POST(request(validBody), ctx);

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ status: 'stale', currentOptionIds: ['o2'] });
  });

  it('trả invalid khi đáp án không thuộc câu hỏi của bài làm', async () => {
    getSession.mockResolvedValue({ id: 's1', name: 'Student', username: 's', role: 'STUDENT' });
    saveAnswer.mockResolvedValue({ status: 'invalid' });

    const response = await POST(request(validBody), ctx);

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ status: 'invalid' });
  });
});
