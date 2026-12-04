// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Result } from '@/features/shared/domain/types';
import { ResultTable } from './ResultTable';

function makeResult(overrides: Partial<Result> = {}): Result {
  return {
    attemptId: 'a1',
    status: 'SUBMITTED',
    examTitle: 'Đề thử',
    score: 5,
    maxScore: 10,
    submittedAt: '2026-12-04T10:00:00.000Z',
    correctCount: 1,
    wrongCount: 1,
    durationSeconds: 600,
    revealAt: '2026-12-05T00:00:00.000Z',
    canReviewAnswers: true,
    breakdown: [
      {
        questionId: 'q1',
        prompt: 'Giống nhau',
        chosen: ['Đáp án A'],
        correctAnswers: ['Đáp án A'],
        correct: true,
        awarded: 5,
      },
      {
        questionId: 'q2',
        prompt: 'Giống nhau',
        chosen: ['Đáp án B'],
        correctAnswers: ['Đáp án C'],
        correct: false,
        awarded: 0,
      },
    ],
    ...overrides,
  };
}

describe('ResultTable', () => {
  it('hiển thị hai câu có cùng nội dung thành hai dòng riêng', () => {
    render(<ResultTable result={makeResult()} />);

    const rows = screen.getAllByRole('row');
    expect(rows).toHaveLength(3);
    expect(screen.getAllByText('Giống nhau')).toHaveLength(2);
    expect(within(rows[1]).getAllByText('Đáp án A')).toHaveLength(2);
    expect(within(rows[2]).getByText('Đáp án B')).toBeInTheDocument();
    expect(within(rows[2]).getByText('Đáp án C')).toBeInTheDocument();
  });

  it('hiển thị trạng thái rỗng khi chưa có chi tiết câu hỏi', () => {
    render(<ResultTable result={makeResult({ breakdown: [] })} />);

    expect(screen.getByText('Chưa có chi tiết câu hỏi.')).toBeInTheDocument();
  });

  it('không lộ đáp án đúng khi chưa được xem lại', () => {
    render(<ResultTable result={makeResult({ canReviewAnswers: false })} />);

    expect(screen.queryByText('Đáp án đúng')).toBeNull();
    expect(screen.queryByText('Đáp án C')).toBeNull();
    expect(screen.getAllByText('Giống nhau')).toHaveLength(2);
  });
});
