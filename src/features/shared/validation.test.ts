import { describe, expect, it } from 'vitest';
import { answerSchema, examSchema, loginSchema, questionSchema } from './validation';

describe('shared validation', () => {
  it('normalizes login names before authentication', () => {
    expect(loginSchema.parse({ username: ' Teacher_1 ', password: 'valid-pass' })).toEqual({
      username: 'teacher_1',
      password: 'valid-pass',
    });
  });

  it('rejects invalid usernames and passwords over the bcrypt limit', () => {
    expect(loginSchema.safeParse({ username: 'Bad Name', password: 'valid-pass' }).success).toBe(
      false,
    );
    expect(
      loginSchema.safeParse({ username: 'valid_name', password: 'x'.repeat(73) }).success,
    ).toBe(false);
  });

  it('requires exactly one correct option for a single-answer question', () => {
    const result = questionSchema.safeParse({
      text: 'Question',
      type: 'SINGLE',
      points: 2,
      options: ['First', 'Second'],
      correctIndexes: [0, 1],
      tags: [],
    });

    expect(result.success).toBe(false);
  });

  it('accepts decimal integer strings for points and rejects non-decimal forms', () => {
    const base = {
      text: 'Question',
      type: 'SINGLE',
      options: ['First', 'Second'],
      correctIndexes: [0],
      tags: [],
    };

    expect(questionSchema.safeParse({ ...base, points: '2' }).success).toBe(true);
    for (const points of ['0x10', '1e2', '2.5', '']) {
      expect(questionSchema.safeParse({ ...base, points }).success).toBe(false);
    }
  });

  it('rejects duplicate option text regardless of case', () => {
    const result = questionSchema.safeParse({
      text: 'Question',
      type: 'MULTI',
      points: 2,
      options: ['Answer', 'answer'],
      correctIndexes: [0],
      tags: [],
    });

    expect(result.success).toBe(false);
  });

  it('rejects impossible local dates and exam windows that close before they open', () => {
    const base = {
      title: 'Exam',
      durationMinutes: 45,
      maxAttempts: 1,
      allowReview: false,
      opensAt: '2026-02-31T09:00',
      closesAt: '2026-03-01T09:00',
      questionIds: ['question-1'],
    };

    expect(examSchema.safeParse(base).success).toBe(false);
    expect(
      examSchema.safeParse({
        ...base,
        opensAt: '2026-03-01T10:00',
        closesAt: '2026-03-01T09:00',
      }).success,
    ).toBe(false);
  });

  it('rejects duplicated selected answer ids', () => {
    expect(
      answerSchema.safeParse({
        attemptId: 'attempt-1',
        questionId: 'question-1',
        optionIds: ['option-1', 'option-1'],
      }).success,
    ).toBe(false);
  });
});
