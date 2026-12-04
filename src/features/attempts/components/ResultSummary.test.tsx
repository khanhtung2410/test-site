// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Result } from '@/features/shared/domain/types';
import { ResultSummary } from './ResultSummary';

function makeResult(overrides: Partial<Result> = {}): Result {
  return {
    attemptId: 'a1',
    status: 'SUBMITTED',
    examTitle: 'Đề thật',
    score: 5,
    maxScore: 10,
    submittedAt: '2026-12-04T10:00:00.000Z',
    correctCount: 1,
    wrongCount: 1,
    durationSeconds: 754,
    revealAt: '2026-12-05T00:00:00.000Z',
    canReviewAnswers: true,
    breakdown: [],
    ...overrides,
  };
}

describe('ResultSummary', () => {
  it('dùng tên đề, điểm và thống kê thật từ kết quả', () => {
    render(<ResultSummary result={makeResult()} />);

    expect(screen.getByText('Đề thật')).toBeInTheDocument();
    expect(screen.getByText('5/10')).toBeInTheDocument();
    expect(screen.getByText('Nộp lúc 10:00, 04/12/2026')).toBeInTheDocument();
    expect(screen.getAllByText('1')).toHaveLength(2);
    expect(screen.getByText('12 phút 34 giây')).toBeInTheDocument();
  });

  it('hiển thị dấu gạch khi chưa được xem đáp án', () => {
    render(
      <ResultSummary
        result={makeResult({ canReviewAnswers: false, correctCount: null, wrongCount: null })}
      />,
    );

    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(2);
  });

  it('không còn nút xem lại bài làm chết', () => {
    render(<ResultSummary result={makeResult()} />);

    expect(screen.queryByRole('button', { name: 'Xem lại bài làm' })).toBeNull();
  });
});
