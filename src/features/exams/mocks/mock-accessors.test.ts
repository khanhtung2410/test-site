import { describe, expect, it } from 'vitest';
import {
  getMockExamDetail,
  getMockResultRows,
  getMockTeacherExams,
} from './teacher-exams';

describe('teacher exam mocks', () => {
  it('trả 4 đề và hỗ trợ trạng thái rỗng', () => {
    expect(getMockTeacherExams()).toHaveLength(4);
    expect(getMockTeacherExams('empty')).toEqual([]);
    expect(getMockTeacherExams('error')).toEqual([]);
  });
  it('trả chi tiết và kết quả đúng', () => {
    expect(getMockExamDetail('e-1')?.questionIds).toHaveLength(5);
    expect(getMockResultRows('e-1')).toHaveLength(3);
    expect(getMockResultRows('e-1').find((row) => row.status === 'EXPIRED')?.score).toBeNull();
    expect(getMockResultRows('unknown')).toEqual([]);
  });
});
