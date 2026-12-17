// @vitest-environment jsdom
import type { ComponentProps } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Question } from '@/features/shared/domain/types';

const archiveQuestionAction = vi.fn<(questionId: string) => Promise<void>>();

vi.mock('@/features/questions/actions', () => ({
  archiveQuestionAction: (questionId: string) => archiveQuestionAction(questionId),
}));

vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: ComponentProps<'a'> & { href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

import { QuestionBank } from './QuestionBank';

function makeQuestion(overrides: Partial<Question> = {}): Question {
  return {
    id: 'q-1',
    prompt: 'What is 2 + 2?',
    type: 'SINGLE',
    points: 5,
    tags: ['math'],
    options: [
      { id: 'o-1', label: '4', isCorrect: true },
      { id: 'o-2', label: '3', isCorrect: false },
    ],
    archived: false,
    ...overrides,
  };
}

function getArchiveButton() {
  const table = screen.getByRole('table');
  return within(table).getByRole('button', { name: 'Lưu trữ' });
}

function getTable() {
  return screen.getByRole('table');
}

describe('QuestionBank', () => {
  beforeEach(() => {
    archiveQuestionAction.mockReset();
  });

  it('renders the question table title, headings and rows', () => {
    render(<QuestionBank questions={[makeQuestion({ id: 'q-1', prompt: 'What is 2 + 2?' })]} />);

    expect(screen.getByText('Ngân hàng câu hỏi')).toBeInTheDocument();
    expect(screen.getByText('Bảng câu hỏi')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Câu hỏi' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Loại' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Tag' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Điểm' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Trạng thái' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Thao tác' })).toBeInTheDocument();
    expect(within(getTable()).getByText('What is 2 + 2?')).toBeInTheDocument();
    expect(screen.getByText('Một đáp án')).toBeInTheDocument();
    expect(within(getTable()).getByText('math')).toBeInTheDocument();
    expect(within(getTable()).getByText('5')).toBeInTheDocument();
    expect(screen.getAllByText('Đang dùng')).toHaveLength(2);
  });

  it('renders a link to create a new question', () => {
    render(<QuestionBank questions={[makeQuestion()]} />);

    const createLink = screen.getByRole('link', { name: 'Tạo câu hỏi' });
    expect(createLink).toHaveAttribute('href', '/teacher/questions/new');
  });

  it('renders the empty state when there is no question', () => {
    render(<QuestionBank questions={[]} />);

    expect(screen.getByRole('status')).toHaveTextContent('Chưa có câu hỏi');
  });

  it('archives a question through the server action and confirms with a status message', async () => {
    archiveQuestionAction.mockResolvedValue(undefined);

    render(<QuestionBank questions={[makeQuestion({ id: 'q-1', prompt: 'What is 2 + 2?' })]} />);

    fireEvent.click(getArchiveButton());

    await waitFor(() => expect(archiveQuestionAction).toHaveBeenCalledWith('q-1'));
    expect(await screen.findByText('Đã lưu trữ câu hỏi.')).toBeInTheDocument();
    expect(within(getTable()).getByText('Đã lưu trữ')).toBeInTheDocument();
  });

  it('shows an error message when archiving fails', async () => {
    archiveQuestionAction.mockRejectedValue(new Error('offline'));

    render(<QuestionBank questions={[makeQuestion({ id: 'q-1', prompt: 'What is 2 + 2?' })]} />);

    fireEvent.click(getArchiveButton());

    expect(await screen.findByText('Không thể lưu trữ câu hỏi.')).toBeInTheDocument();
    expect(screen.queryByText('Đã lưu trữ câu hỏi.')).not.toBeInTheDocument();
  });

  it('shows a pending state while the archive action runs', async () => {
    let resolveArchive!: () => void;
    archiveQuestionAction.mockReturnValue(
      new Promise<void>((resolve) => {
        resolveArchive = resolve;
      }),
    );

    render(<QuestionBank questions={[makeQuestion({ id: 'q-1', prompt: 'What is 2 + 2?' })]} />);

    fireEvent.click(getArchiveButton());
    const pendingButton = await within(getTable()).findByRole('button', {
      name: 'Đang lưu trữ...',
    });
    expect(pendingButton).toBeDisabled();

    resolveArchive();
    await waitFor(() =>
      expect(within(getTable()).getByRole('button', { name: 'Lưu trữ' })).toBeInTheDocument(),
    );
  });

  it('filters the question list by search query', () => {
    render(
      <QuestionBank
        questions={[
          makeQuestion({ id: 'q-1', prompt: 'What is 2 + 2?' }),
          makeQuestion({ id: 'q-2', prompt: 'What is 2 + 3?' }),
        ]}
      />,
    );

    fireEvent.change(screen.getByLabelText('Tìm kiếm'), { target: { value: '2 + 2' } });

    expect(within(getTable()).getByText('What is 2 + 2?')).toBeInTheDocument();
    expect(within(getTable()).queryByText('What is 2 + 3?')).not.toBeInTheDocument();
  });

  it('filters the question list by tag', () => {
    render(
      <QuestionBank
        questions={[
          makeQuestion({ id: 'q-1', prompt: 'What is 2 + 2?', tags: ['math'] }),
          makeQuestion({ id: 'q-2', prompt: 'What is 2 + 3?', tags: ['science'] }),
        ]}
      />,
    );

    fireEvent.change(screen.getByLabelText('Tag'), { target: { value: 'math' } });

    expect(within(getTable()).getByText('What is 2 + 2?')).toBeInTheDocument();
    expect(within(getTable()).queryByText('What is 2 + 3?')).not.toBeInTheDocument();
  });
});
