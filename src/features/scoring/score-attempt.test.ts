import { describe, expect, it } from 'vitest';
import { scoreAttempt } from './score-attempt';

const question = {
  id: 'question-1',
  type: 'MULTI' as const,
  points: 4,
  correctOptionIds: ['option-a', 'option-c'],
};

describe('scoreAttempt', () => {
  it.each([
    ['empty answer', [], false],
    ['all correct answers', ['option-a', 'option-c'], true],
    ['missing a correct answer', ['option-a'], false],
    ['including an incorrect answer', ['option-a', 'option-c', 'option-d'], false],
    ['all incorrect answers', ['option-b', 'option-d'], false],
  ])('scores %s using all-or-nothing rules', (_label, selected, isCorrect) => {
    const result = scoreAttempt([question], { [question.id]: selected });

    expect(result.perQuestion.get(question.id)).toBe(isCorrect);
    expect(result.score).toBe(isCorrect ? question.points : 0);
    expect(result.maxScore).toBe(question.points);
  });

  it('scores single-answer questions and sums distinct question points', () => {
    const single = {
      id: 'question-2',
      type: 'SINGLE' as const,
      points: 2,
      correctOptionIds: ['option-b'],
    };

    const result = scoreAttempt([question, single], {
      [question.id]: ['option-a', 'option-c'],
      [single.id]: ['option-b'],
    });

    expect(result.score).toBe(6);
    expect(result.maxScore).toBe(6);
    expect(result.perQuestion.get(question.id)).toBe(true);
    expect(result.perQuestion.get(single.id)).toBe(true);
  });

  it('không cộng điểm khi câu không có đáp án đúng', () => {
    const broken = { id: 'q-empty', type: 'SINGLE' as const, points: 5, correctOptionIds: [] };
    expect(scoreAttempt([broken], { 'q-empty': [] }).score).toBe(0);
    expect(scoreAttempt([broken], { 'q-empty': ['x'] }).score).toBe(0);
  });

  it('so sánh theo tập hợp nên id trùng vẫn tính là một đáp án', () => {
    const dup = { id: 'q-dup', type: 'MULTI' as const, points: 3, correctOptionIds: ['a'] };
    expect(scoreAttempt([dup], { 'q-dup': ['a', 'a'] }).score).toBe(3);
  });
});
