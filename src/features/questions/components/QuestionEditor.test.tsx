// @vitest-environment jsdom
import type { ComponentProps } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ActionState } from '@/features/shared/action-state';
import type { Question } from '@/features/shared/domain/types';

const saveQuestionAction =
  vi.fn<(state: ActionState, formData: FormData) => Promise<ActionState>>();

vi.mock('@/features/questions/actions', () => ({
  saveQuestionAction: (state: ActionState, formData: FormData) =>
    saveQuestionAction(state, formData),
}));

vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: ComponentProps<'a'> & { href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

import { QuestionEditor } from './QuestionEditor';

const question: Question = {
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
};

function getForm() {
  const field = screen.getByLabelText('Nội dung câu hỏi');
  const form = field.closest('form');
  if (!form) throw new Error('FORM_NOT_FOUND');
  return form;
}

describe('QuestionEditor', () => {
  beforeEach(() => {
    saveQuestionAction.mockReset();
  });

  it('renders the question fields from the question prop', () => {
    render(<QuestionEditor question={question} />);

    expect(screen.getByLabelText('Nội dung câu hỏi')).toHaveValue('What is 2 + 2?');
    expect(screen.getByLabelText('Loại câu hỏi')).toHaveValue('SINGLE');
    expect(screen.getByLabelText('Điểm')).toHaveValue(5);
    expect(screen.getByLabelText('Tag, cách nhau bằng dấu phẩy')).toHaveValue('math');
    expect(screen.getByLabelText('Đáp án 1 đúng')).toBeChecked();
    expect(screen.getByLabelText('Đáp án 2 đúng')).not.toBeChecked();
    expect(screen.getByLabelText('Nội dung đáp án 1')).toHaveValue('4');
    expect(screen.getByLabelText('Nội dung đáp án 2')).toHaveValue('3');
    expect(screen.getByRole('button', { name: 'Lưu câu hỏi' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Hủy' })).toHaveAttribute('href', '/teacher/questions');
  });

  it('renders two empty options and allows adding a third option', () => {
    render(<QuestionEditor />);

    expect(screen.getByLabelText('Nội dung câu hỏi')).toHaveValue('');
    expect(screen.getByLabelText('Nội dung đáp án 1')).toHaveValue('');
    expect(screen.getByLabelText('Nội dung đáp án 2')).toHaveValue('');
    expect(screen.queryByLabelText('Nội dung đáp án 3')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Thêm đáp án' }));

    expect(screen.getByLabelText('Nội dung đáp án 3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Xóa đáp án 3' })).toBeInTheDocument();
  });

  it('submits the saveQuestionAction and shows the success message', async () => {
    saveQuestionAction.mockResolvedValue({ ok: true, message: 'Đã lưu câu hỏi.', fieldErrors: {} });

    render(<QuestionEditor question={question} />);

    fireEvent.submit(getForm());

    await waitFor(() => expect(saveQuestionAction).toHaveBeenCalledTimes(1));

    const [state, formData] = saveQuestionAction.mock.calls[0] ?? [];
    expect(state).toEqual({
      ok: false,
      message: '',
      fieldErrors: {},
    });
    expect(formData).toBeInstanceOf(FormData);
    expect(formData.get('questionId')).toBe('q-1');
    expect(formData.get('text')).toBe('What is 2 + 2?');
    expect(formData.get('type')).toBe('SINGLE');
    expect(formData.get('points')).toBe('5');
    expect(formData.getAll('options')).toEqual(['4', '3']);
    expect(formData.getAll('correctIndexes')).toEqual(['0']);
    expect(formData.get('tags')).toBe('math');

    expect(await screen.findByText('Đã lưu câu hỏi.')).toBeInTheDocument();
  });

  it('keeps only one correct answer when switching back to single choice', async () => {
    saveQuestionAction.mockResolvedValue({ ok: true, message: 'Đã lưu câu hỏi.', fieldErrors: {} });

    render(<QuestionEditor />);

    fireEvent.change(screen.getByLabelText('Nội dung câu hỏi'), { target: { value: 'Cau hoi' } });
    fireEvent.change(screen.getByLabelText('Nội dung đáp án 1'), { target: { value: 'A' } });
    fireEvent.change(screen.getByLabelText('Nội dung đáp án 2'), { target: { value: 'B' } });
    fireEvent.change(screen.getByLabelText('Loại câu hỏi'), { target: { value: 'MULTI' } });
    fireEvent.click(screen.getByLabelText('Đáp án 1 đúng'));
    fireEvent.click(screen.getByLabelText('Đáp án 2 đúng'));
    fireEvent.change(screen.getByLabelText('Loại câu hỏi'), { target: { value: 'SINGLE' } });
    fireEvent.submit(getForm());

    await waitFor(() => expect(saveQuestionAction).toHaveBeenCalledTimes(1));
    const [, formData] = saveQuestionAction.mock.calls[0] ?? [];
    expect(formData.getAll('correctIndexes')).toEqual(['1']);
  });

  it('shows the server error message when saving fails', async () => {
    saveQuestionAction.mockResolvedValue({
      ok: false,
      message: 'Kiểm tra thông tin câu hỏi.',
      fieldErrors: {},
    });

    render(<QuestionEditor question={question} />);

    fireEvent.submit(getForm());

    expect(await screen.findByRole('alert')).toHaveTextContent('Kiểm tra thông tin câu hỏi.');
  });
});
