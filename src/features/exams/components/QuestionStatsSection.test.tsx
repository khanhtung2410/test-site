// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  buildQuestionStats,
  type AttemptSummary,
  type OptionGroupRow,
  type QuestionGroupRow,
} from '@/features/exams/lib/question-stats';
import { QuestionStatsSection } from './QuestionStatsSection';

const summary: AttemptSummary = { terminal: 4, submitted: 3, expired: 1, students: 2 };

function questionRow(overrides: Partial<QuestionGroupRow> = {}): QuestionGroupRow {
  return {
    sourceQuestionId: 'q1',
    fingerprint: 'fp1',
    text: 'Câu một',
    type: 'SINGLE',
    points: 1,
    examOrder: 0,
    attempts: 0,
    correct: 0,
    blank: 0,
    latestAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  };
}

function optionRow(overrides: Partial<OptionGroupRow> = {}): OptionGroupRow {
  return {
    sourceQuestionId: 'q1',
    fingerprint: 'fp1',
    sourceOptionId: 'o1',
    text: 'A',
    isCorrect: true,
    picks: 0,
    ...overrides,
  };
}

describe('QuestionStatsSection', () => {
  it('hai phiên bản của cùng câu dùng chung một số thứ tự', () => {
    const stats = buildQuestionStats({
      summary,
      questions: [
        questionRow({
          sourceQuestionId: 'q1',
          fingerprint: 'fp-old',
          text: 'Câu một bản cũ',
          examOrder: 0,
          attempts: 1,
          correct: 1,
          latestAt: '2026-12-01T00:00:00.000Z',
        }),
        questionRow({
          sourceQuestionId: 'q1',
          fingerprint: 'fp-new',
          text: 'Câu một bản mới',
          examOrder: 0,
          attempts: 1,
          correct: 0,
          latestAt: '2026-12-02T00:00:00.000Z',
        }),
        questionRow({
          sourceQuestionId: 'q2',
          fingerprint: 'fp-q2',
          text: 'Câu hai',
          examOrder: 1,
          attempts: 1,
          correct: 1,
          latestAt: '2026-12-01T00:00:00.000Z',
        }),
      ],
      options: [],
    });

    render(<QuestionStatsSection stats={stats} />);

    expect(screen.getAllByRole('article')).toHaveLength(3);
    expect(screen.getAllByRole('article', { name: 'Thống kê câu 1' })).toHaveLength(2);
    expect(screen.getByRole('article', { name: 'Thống kê câu 2' })).toBeInTheDocument();
    expect(screen.queryByRole('article', { name: 'Thống kê câu 3' })).toBeNull();

    const versionHeadings = screen.getAllByRole('heading', { level: 2, name: /^Câu 1:/ });
    expect(versionHeadings.map((heading) => heading.textContent)).toEqual([
      'Câu 1: Câu một bản mới (phiên bản 1/2)',
      'Câu 1: Câu một bản cũ (phiên bản 2/2)',
    ]);
    expect(screen.getByRole('heading', { level: 2, name: /^Câu 2:/ })).toHaveTextContent(
      'Câu 2: Câu hai',
    );
    expect(screen.queryByRole('heading', { name: /^Câu 3:/ })).toBeNull();
  });

  it('câu gốc đã xóa chỉ hiện nhãn một lần cho trình đọc màn hình', () => {
    const stats = buildQuestionStats({
      summary,
      questions: [
        questionRow({
          sourceQuestionId: null,
          fingerprint: 'fp-deleted',
          text: 'Câu đã xóa',
          examOrder: null,
          attempts: 2,
          correct: 1,
        }),
      ],
      options: [],
    });

    render(<QuestionStatsSection stats={stats} />);

    const article = screen.getByRole('article', { name: 'Thống kê câu 1' });
    expect(within(article).getAllByText('Câu gốc đã xóa')).toHaveLength(1);
    expect(article).not.toHaveTextContent('(câu đã xóa)');
    expect(screen.getByRole('heading', { level: 2, name: /^Câu 1: Câu đã xóa/ })).toHaveTextContent(
      'Câu 1: Câu đã xóa Câu gốc đã xóa',
    );
  });

  it('hòa đáp án sai nổi bật liệt kê đủ các phương án và tỉ lệ', () => {
    const stats = buildQuestionStats({
      summary,
      questions: [
        questionRow({
          type: 'MULTI',
          text: 'Câu hòa đáp án sai',
          points: 2,
          attempts: 5,
          correct: 1,
        }),
      ],
      options: [
        optionRow({ sourceOptionId: 'o1', text: 'A', isCorrect: true, picks: 1 }),
        optionRow({ sourceOptionId: 'o2', text: 'C', isCorrect: false, picks: 3 }),
        optionRow({ sourceOptionId: 'o3', text: 'B', isCorrect: false, picks: 3 }),
      ],
    });

    render(<QuestionStatsSection stats={stats} />);

    const article = screen.getByRole('article', { name: 'Thống kê câu 1' });
    expect(within(article).getByText(/B, C \(3 lượt, 60%\)/)).toBeInTheDocument();
  });

  it('câu nhiều đáp án hiện loại câu và số liệu đúng', () => {
    const stats = buildQuestionStats({
      summary,
      questions: [
        questionRow({
          type: 'MULTI',
          text: 'Câu chọn nhiều',
          points: 3,
          attempts: 6,
          correct: 2,
          blank: 1,
        }),
      ],
      options: [
        optionRow({ sourceOptionId: 'o1', text: 'A', isCorrect: true, picks: 4 }),
        optionRow({ sourceOptionId: 'o2', text: 'B', isCorrect: true, picks: 2 }),
        optionRow({ sourceOptionId: 'o3', text: 'C', isCorrect: false, picks: 1 }),
      ],
    });

    render(<QuestionStatsSection stats={stats} />);

    const article = screen.getByRole('article', { name: 'Thống kê câu 1' });
    expect(within(article).getByText('Nhiều đáp án · 3 điểm')).toBeInTheDocument();
    const valueOf = (label: string) => {
      const dt = within(article).getByText(label, { exact: true });
      return dt.closest('div')?.querySelector('dd')?.textContent;
    };
    expect(valueOf('Đúng')).toBe('2/6');
    expect(valueOf('Sai')).toBe('3');
    expect(valueOf('Bỏ trống')).toBe('1');
    expect(valueOf('Tỉ lệ đúng')).toBe('33%');
    expect(within(article).getByText('4 lượt chọn (67%)')).toBeInTheDocument();
    expect(within(article).getByText('2 lượt chọn (33%)')).toBeInTheDocument();
    expect(within(article).getByText(/C \(1 lượt, 17%\)/)).toBeInTheDocument();
  });
});
