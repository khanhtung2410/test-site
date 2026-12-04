import { describe, expect, it } from 'vitest';
import { attemptsBadge, canStartExam, examActions, examWindowNotice } from './exam-card';

const base = {
  status: 'open' as const,
  attemptsUsed: 0,
  maxAttempts: 2,
  activeAttemptId: null,
  latestAttemptId: null,
  latestAttemptStatus: null,
};

describe('canStartExam', () => {
  it('chỉ mở khi đề open và còn lượt', () => {
    expect(canStartExam(base)).toBe(true);
    expect(canStartExam({ ...base, attemptsUsed: 2 })).toBe(false);
    expect(canStartExam({ ...base, status: 'closed' })).toBe(false);
  });
});

describe('attemptsBadge', () => {
  it('trả đúng ba chuỗi hiển thị', () => {
    expect(attemptsBadge(base)).toBe('Còn 2/2 lượt');
    expect(attemptsBadge({ ...base, attemptsUsed: 2 })).toBe('Đã dùng 2/2 lượt');
    expect(attemptsBadge({ ...base, status: 'closed' })).toBe('Đề đã đóng');
  });
});

describe('examActions', () => {
  it('offers a start when a fresh open exam has attempts left', () => {
    expect(examActions(base)).toEqual({ canStart: true, resumeHref: null, resultHref: null });
  });

  it('offers resume instead of start while an attempt is in progress', () => {
    expect(examActions({ ...base, attemptsUsed: 1, activeAttemptId: 'a-1' })).toEqual({
      canStart: false,
      resumeHref: '/attempts/a-1',
      resultHref: null,
    });
  });

  it('offers start and the latest result after a submitted attempt', () => {
    expect(
      examActions({
        ...base,
        attemptsUsed: 1,
        latestAttemptId: 'a-1',
        latestAttemptStatus: 'SUBMITTED',
      }),
    ).toEqual({
      canStart: true,
      resumeHref: null,
      resultHref: '/attempts/a-1/result',
    });
  });

  it('offers only the latest result once every attempt is used', () => {
    expect(
      examActions({
        ...base,
        attemptsUsed: 2,
        latestAttemptId: 'a-2',
        latestAttemptStatus: 'SUBMITTED',
      }),
    ).toEqual({ canStart: false, resumeHref: null, resultHref: '/attempts/a-2/result' });
  });

  it('does not offer a result for an in-progress latest attempt', () => {
    expect(
      examActions({
        ...base,
        attemptsUsed: 1,
        activeAttemptId: 'a-1',
        latestAttemptId: 'a-1',
        latestAttemptStatus: 'IN_PROGRESS',
      }),
    ).toEqual({ canStart: false, resumeHref: '/attempts/a-1', resultHref: null });
  });

  it('never starts an upcoming or closed exam', () => {
    expect(examActions({ ...base, status: 'upcoming' }).canStart).toBe(false);
    expect(examActions({ ...base, status: 'closed' }).canStart).toBe(false);
  });

  it('labels an upcoming exam', () => {
    expect(attemptsBadge({ ...base, status: 'upcoming' })).toBe('Sắp mở');
  });
});

describe('examWindowNotice', () => {
  const windowBase = {
    status: 'open' as const,
    durationMinutes: 45,
    windowClosesAt: '2026-12-04T09:30:00.000Z',
    serverNow: '2026-12-04T09:00:00.000Z',
  };

  it('cảnh báo khi cửa sổ đóng trước khi hết thời gian làm bài', () => {
    expect(examWindowNotice(windowBase)).toBe(
      'Đề đóng sau 30 phút, thời gian làm bài ngắn hơn 45 phút.',
    );
  });

  it('không cảnh báo khi còn đủ thời gian', () => {
    expect(
      examWindowNotice({ ...windowBase, windowClosesAt: '2026-12-04T11:00:00.000Z' }),
    ).toBeNull();
  });

  it('không cảnh báo cho đề chưa mở hoặc đã đóng', () => {
    expect(examWindowNotice({ ...windowBase, status: 'upcoming' })).toBeNull();
    expect(examWindowNotice({ ...windowBase, status: 'closed' })).toBeNull();
  });
});
