import { describe, expect, it } from 'vitest';
import { getMockAttempt, getMockQuestions } from './attempts';

describe('attempt mocks', () => {
  it('alias e-1 tới a-1', () => {
    expect(getMockAttempt('e-1')).toBe(getMockAttempt('a-1'));
  });
  it('tạo 30 câu và giữ câu chưa trả lời', () => {
    const attempt = getMockAttempt('a-1');
    expect(attempt?.status).toBe('IN_PROGRESS');
    if (!attempt) throw new Error('Thiếu attempt a-1');
    const questions = getMockQuestions(attempt);
    expect(questions).toHaveLength(30);
    expect(questions.find((question) => question.index === 9)?.type).toBe('multiple');
    expect(attempt.answers[`a-1-q-7`]).toBeUndefined();
    expect(attempt.answers[`a-1-q-12`]).toBeUndefined();
  });
  it('đánh dấu lượt đã nộp', () => {
    expect(getMockAttempt('a-2')?.status).toBe('SUBMITTED');
  });
});
