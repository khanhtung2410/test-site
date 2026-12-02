import { describe, expect, it } from 'vitest';
import { sumPoints, validateExamDraft, type ExamDraft } from './exam-form';

const valid: ExamDraft = {
  title: 'Đề kiểm tra',
  duration: '45',
  attempts: '1',
  opensAt: '2026-12-01T10:00',
  closesAt: '2026-12-01T11:00',
  questionIds: ['q-1'],
};

describe('validateExamDraft', () => {
  it('chấp nhận đề hợp lệ', () => {
    expect(validateExamDraft(valid, 5)).toEqual({});
  });
  it('chặn tiêu đề rỗng sau trim', () => {
    expect(validateExamDraft({ ...valid, title: '   ' }, 5).title).toBe(
      'Tên đề thi là bắt buộc.',
    );
  });
  it.each(['0', '481', '1.5', '', 'abc'])('chặn thời lượng %s', (duration) => {
    expect(validateExamDraft({ ...valid, duration }, 5).duration).toBe(
      'Thời lượng phải là số nguyên từ 1 đến 480 phút.',
    );
  });
  it.each(['0', '11', '1.5', ''])('chặn số lượt %s', (attempts) => {
    expect(validateExamDraft({ ...valid, attempts }, 5).attempts).toBe(
      'Số lượt tối đa phải là số nguyên từ 1 đến 10.',
    );
  });
  it('chặn thiếu giờ hoặc giờ đóng không sau giờ mở', () => {
    expect(validateExamDraft({ ...valid, closesAt: '' }, 5).time).toBe(
      'Cần nhập cả thời gian mở và đóng.',
    );
    expect(validateExamDraft({ ...valid, closesAt: valid.opensAt }, 5).time).toBe(
      'Thời gian đóng phải sau thời gian mở.',
    );
  });
  it('chặn đề không có câu, trùng câu, quá 100 câu hoặc vượt ngân hàng', () => {
    expect(validateExamDraft({ ...valid, questionIds: [] }, 5).questions).toBe(
      'Cần chọn ít nhất 1 câu hỏi.',
    );
    expect(validateExamDraft({ ...valid, questionIds: ['q-1', 'q-1'] }, 5).questions).toBe(
      'Không được chọn trùng câu hỏi.',
    );
    expect(
      validateExamDraft(
        { ...valid, questionIds: Array.from({ length: 101 }, (_, index) => `q-${index}`) },
        500,
      ).questions,
    ).toBe('Số câu chọn không được vượt quá 100.');
    expect(validateExamDraft({ ...valid, questionIds: ['q-1', 'q-2'] }, 1).questions).toBe(
      'Số câu chọn không được vượt quá ngân hàng câu hỏi.',
    );
  });
});

describe('sumPoints', () => {
  it('chỉ cộng câu đã chọn', () => {
    expect(
      sumPoints(
        [
          { id: 'q-1', points: 2 },
          { id: 'q-2', points: 3 },
        ],
        ['q-2'],
      ),
    ).toBe(3);
  });
});
