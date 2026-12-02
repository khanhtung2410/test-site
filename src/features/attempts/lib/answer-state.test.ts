import { describe, expect, it } from 'vitest';
import { answeredPositions, toggleSelection, unansweredNumbers } from './answer-state';

const questions = [
  { id: 'q1', index: 1 },
  { id: 'q2', index: 2 },
  { id: 'q3', index: 3 },
];

describe('toggleSelection', () => {
  it('single thay đáp án cũ', () => {
    expect(toggleSelection(['a'], 'b', 'single')).toEqual(['b']);
  });
  it('multiple bật và tắt', () => {
    expect(toggleSelection(['a'], 'b', 'multiple')).toEqual(['a', 'b']);
    expect(toggleSelection(['a', 'b'], 'a', 'multiple')).toEqual(['b']);
  });
});

describe('answeredPositions và unansweredNumbers', () => {
  it('answered trả vị trí 0-based cho navigator', () => {
    expect(answeredPositions(questions, { q1: ['a'], q3: ['b'] })).toEqual([0, 2]);
  });
  it('unanswered trả số câu 1-based cho dialog', () => {
    expect(unansweredNumbers(questions, { q1: ['a'], q3: ['b'] })).toEqual([2]);
    expect(unansweredNumbers(questions, {})).toEqual([1, 2, 3]);
    expect(unansweredNumbers(questions, { q1: [], q2: ['x'] })).toEqual([1, 3]);
  });
});
