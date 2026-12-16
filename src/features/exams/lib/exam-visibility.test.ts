import { describe, expect, it } from 'vitest';
import { isExamVisibleToStudent } from '@/features/exams/lib/exam-visibility';

describe('isExamVisibleToStudent', () => {
  it('de trong thi cong khai', () => {
    expect(isExamVisibleToStudent([], [])).toBe(true);
    expect(isExamVisibleToStudent([], ['lop-a'])).toBe(true);
  });

  it('de co lop va hoc vien khong co lop thi an', () => {
    expect(isExamVisibleToStudent(['lop-a'], [])).toBe(false);
  });

  it('giao lop thi hien', () => {
    expect(isExamVisibleToStudent(['lop-a', 'lop-b'], ['lop-b'])).toBe(true);
  });

  it('khong giao lop thi an', () => {
    expect(isExamVisibleToStudent(['lop-a'], ['lop-b'])).toBe(false);
  });

  it('hoc vien thuoc nhieu lop van hien', () => {
    expect(isExamVisibleToStudent(['lop-c'], ['lop-a', 'lop-b', 'lop-c'])).toBe(true);
  });

  it('de gan nhieu lop chi can mot giao', () => {
    expect(isExamVisibleToStudent(['lop-a', 'lop-b'], ['lop-b', 'lop-c'])).toBe(true);
  });
});
