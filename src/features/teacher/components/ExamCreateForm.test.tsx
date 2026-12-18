// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Question } from '@/features/shared/domain/types';
import { initialActionState } from '@/features/shared/action-state';

const saveExamAction = vi.fn(async (_prev: unknown, data: FormData) => {
  void data;
  return initialActionState;
});

vi.mock('@/features/exams/actions', () => ({
  saveExamAction: (prev: unknown, data: FormData) => saveExamAction(prev, data),
}));

import { ExamCreateForm } from './ExamCreateForm';

const questions: Question[] = [
  {
    id: 'q-1',
    prompt: 'Cau hoi 1',
    type: 'SINGLE',
    points: 5,
    tags: [],
    options: [],
    archived: false,
  },
];

const classes = [
  { id: 'class-a', name: 'Alpha' },
  { id: 'class-b', name: 'Beta' },
];

const editableExam = {
  title: 'De mau',
  opensAt: '2026-12-01T00:00:00.000Z',
  closesAt: '2026-12-31T00:00:00.000Z',
  questionIds: ['q-1'],
};

function formData(): FormData {
  return saveExamAction.mock.calls[0][1];
}

describe('ExamCreateForm class picker', () => {
  it('hien thi thoi gian mo dong theo UTC+7 khong phu thuoc timezone may', () => {
    const offsetSpy = vi.spyOn(Date.prototype, 'getTimezoneOffset').mockReturnValue(0);
    try {
      render(
        <ExamCreateForm
          questions={questions}
          classes={classes}
          exam={{
            ...editableExam,
            opensAt: '2026-12-01T00:30:00.000Z',
            closesAt: '2026-12-01T02:45:00.000Z',
          }}
        />,
      );

      expect(screen.getByLabelText('Mở lúc')).toHaveValue('2026-12-01T07:30');
      expect(screen.getByLabelText('Đóng lúc')).toHaveValue('2026-12-01T09:45');
    } finally {
      offsetSpy.mockRestore();
    }
  });

  it('gui cac lop da chon qua classIds', async () => {
    saveExamAction.mockClear();
    render(<ExamCreateForm questions={questions} classes={classes} exam={editableExam} />);

    fireEvent.click(screen.getByRole('checkbox', { name: /Alpha/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: /Beta/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Lưu đề thi' }));

    await waitFor(() => expect(saveExamAction).toHaveBeenCalled());
    expect(formData().getAll('classIds')).toEqual(['class-a', 'class-b']);
  });

  it('de trong thi khong gui classIds va hien goi y cong khai', async () => {
    saveExamAction.mockClear();
    render(<ExamCreateForm questions={questions} classes={classes} exam={editableExam} />);

    expect(screen.getByText('Để trống nếu muốn mọi học viên thấy đề.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Lưu đề thi' }));

    await waitFor(() => expect(saveExamAction).toHaveBeenCalled());
    expect(formData().getAll('classIds')).toEqual([]);
  });

  it('giu cac lop da gan khi sua de', () => {
    render(
      <ExamCreateForm
        questions={questions}
        classes={classes}
        exam={{ ...editableExam, classIds: ['class-b'] }}
      />,
    );

    expect(screen.getByRole('checkbox', { name: /Alpha/ })).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: /Beta/ })).toBeChecked();
  });
});
