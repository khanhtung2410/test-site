import { describe, expect, it } from 'vitest';
import { attemptsBadge, canStartExam } from './exam-card';

const base = { status: 'open' as const, attemptsUsed: 0, maxAttempts: 2 };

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
