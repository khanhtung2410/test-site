import { beforeEach, describe, expect, it, vi } from 'vitest';

const getSession = vi.fn();
vi.mock('@/features/auth/session', () => ({ getSession: () => getSession() }));
vi.mock('server-only', () => ({}));

const findFirst = vi.fn();
vi.mock('@/features/shared/db', () => ({
  getPrisma: () => ({ attempt: { findFirst } }),
}));

import { GET } from './route';

const ctx = {
  params: Promise.resolve({ attemptId: 'a1' }),
} as RouteContext<'/api/attempts/[attemptId]/clock'>;

beforeEach(() => {
  getSession.mockReset();
  findFirst.mockReset();
});

describe('GET /api/attempts/[attemptId]/clock', () => {
  it('trả 404 khi chưa đăng nhập', async () => {
    getSession.mockResolvedValue(null);

    const response = await GET(new Request('http://localhost/api/attempts/a1/clock'), ctx);

    expect(response.status).toBe(404);
    expect(findFirst).not.toHaveBeenCalled();
  });

  it('trả 404 khi người dùng không phải học viên', async () => {
    getSession.mockResolvedValue({ id: 't1', name: 'Teacher', username: 't', role: 'TEACHER' });

    const response = await GET(new Request('http://localhost/api/attempts/a1/clock'), ctx);

    expect(response.status).toBe(404);
  });

  it('trả 404 giống nhau khi bài làm thuộc học viên khác', async () => {
    getSession.mockResolvedValue({ id: 's1', name: 'Student', username: 's', role: 'STUDENT' });
    findFirst.mockResolvedValue(null);

    const response = await GET(new Request('http://localhost/api/attempts/a1/clock'), ctx);

    expect(response.status).toBe(404);
    expect(findFirst).toHaveBeenCalledWith({
      where: { id: 'a1', studentId: 's1' },
      select: { status: true, expiresAt: true, exam: { select: { hiddenFromStudents: true } } },
    });
  });

  it('trả serverNow, expiresAt và status cho chủ bài làm', async () => {
    getSession.mockResolvedValue({ id: 's1', name: 'Student', username: 's', role: 'STUDENT' });
    findFirst.mockResolvedValue({
      status: 'IN_PROGRESS',
      expiresAt: new Date('2099-12-04T10:00:00.000Z'),
      exam: { hiddenFromStudents: false },
    });

    const response = await GET(new Request('http://localhost/api/attempts/a1/clock'), ctx);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toMatchObject({
      expiresAt: '2099-12-04T10:00:00.000Z',
      status: 'IN_PROGRESS',
    });
    expect(typeof body.serverNow).toBe('string');
    expect(response.headers.get('cache-control')).toBe('no-store');
  });

  it('trả 404 khi đề bị ẩn và lượt còn đang làm', async () => {
    getSession.mockResolvedValue({ id: 's1', name: 'Student', username: 's', role: 'STUDENT' });
    findFirst.mockResolvedValue({
      status: 'IN_PROGRESS',
      expiresAt: new Date('2099-12-04T10:00:00.000Z'),
      exam: { hiddenFromStudents: true },
    });

    const response = await GET(new Request('http://localhost/api/attempts/a1/clock'), ctx);

    expect(response.status).toBe(404);
  });

  it('trả 200 cho lượt đã kết thúc trên đề bị ẩn', async () => {
    getSession.mockResolvedValue({ id: 's1', name: 'Student', username: 's', role: 'STUDENT' });
    findFirst.mockResolvedValue({
      status: 'SUBMITTED',
      expiresAt: new Date('2099-12-04T10:00:00.000Z'),
      exam: { hiddenFromStudents: true },
    });

    const response = await GET(new Request('http://localhost/api/attempts/a1/clock'), ctx);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.status).toBe('SUBMITTED');
  });

  it('trả EXPIRED cho lượt đã quá hạn trên đề bị ẩn để chuyển tới trang kết quả', async () => {
    getSession.mockResolvedValue({ id: 's1', name: 'Student', username: 's', role: 'STUDENT' });
    findFirst.mockResolvedValue({
      status: 'IN_PROGRESS',
      expiresAt: new Date('2000-01-01T00:00:00.000Z'),
      exam: { hiddenFromStudents: true },
    });

    const response = await GET(new Request('http://localhost/api/attempts/a1/clock'), ctx);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.status).toBe('EXPIRED');
  });

  it('tra 404 khi luot ton tai nhung de bi mat', async () => {
    getSession.mockResolvedValue({ id: 's1', name: 'Student', username: 's', role: 'STUDENT' });
    findFirst.mockResolvedValue({
      status: 'IN_PROGRESS',
      expiresAt: new Date('2099-12-04T10:00:00.000Z'),
    });

    const response = await GET(new Request('http://localhost/api/attempts/a1/clock'), ctx);

    expect(response.status).toBe(404);
  });
});
