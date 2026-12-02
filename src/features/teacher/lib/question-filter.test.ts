import { describe, expect, it } from 'vitest';
import type { Question } from '@/features/shared/domain/types';
import { collectTags, filterQuestions, questionStatus } from './question-filter';

const questions: Question[] = [
  {
    id: 'q-1',
    prompt: 'Thủ đô của Việt Nam?',
    type: 'SINGLE',
    points: 1,
    tags: ['dia-ly', 'on-tap'],
    options: [],
    archived: false,
  },
  {
    id: 'q-2',
    prompt: 'Phép cộng 7 + 5?',
    type: 'SINGLE',
    points: 1,
    tags: ['on-tap'],
    options: [],
    archived: true,
  },
];

describe('collectTags', () => {
  it('gộp tag duy nhất và sắp xếp', () => {
    expect(collectTags(questions)).toEqual(['dia-ly', 'on-tap']);
  });
});

describe('filterQuestions', () => {
  it('lọc theo tag và trim query', () => {
    expect(filterQuestions(questions, '', 'dia-ly').map((q) => q.id)).toEqual(['q-1']);
    expect(filterQuestions(questions, '  cộng  ', 'all').map((q) => q.id)).toEqual(['q-2']);
  });
  it('query không khớp trả rỗng', () => {
    expect(filterQuestions(questions, 'không có', 'all')).toEqual([]);
  });
});

describe('questionStatus', () => {
  it('archived hoặc đang ẩn đều là Đã lưu trữ', () => {
    expect(questionStatus(questions[0]!, []).label).toBe('Đang dùng');
    expect(questionStatus(questions[1]!, []).label).toBe('Đã lưu trữ');
    expect(questionStatus(questions[0]!, ['q-1']).label).toBe('Đã lưu trữ');
  });
});
