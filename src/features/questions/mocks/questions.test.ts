import { describe, expect, it } from 'vitest';
import { getMockQuestion, getMockQuestions } from './questions';

describe('question mocks', () => {
  it('hỗ trợ view rỗng hoặc lỗi', () => {
    expect(getMockQuestions('empty')).toEqual([]);
    expect(getMockQuestions('error')).toEqual([]);
  });
  it('giữ bất biến dữ liệu câu hỏi', () => {
    const questions = getMockQuestions();
    expect(getMockQuestion('q-6')?.archived).toBe(true);
    for (const question of questions) {
      expect(question.options.length).toBeGreaterThanOrEqual(2);
      expect(question.options.length).toBeLessThanOrEqual(6);
      expect(question.points).toBeGreaterThanOrEqual(1);
      expect(question.points).toBeLessThanOrEqual(100);
      expect(question.tags.length).toBeLessThanOrEqual(5);
      const correctCount = question.options.filter((option) => option.isCorrect).length;
      if (question.type === 'SINGLE') expect(correctCount).toBe(1);
      if (question.type === 'MULTI') expect(correctCount).toBeGreaterThanOrEqual(1);
    }
  });
});
