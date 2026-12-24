// @vitest-environment jsdom
import { StrictMode, type ComponentProps } from 'react';
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { StudentExam } from '@/features/shared/domain/types';
import {
  ATTEMPT_ACCESS_NOTICE_KEY,
  ATTEMPT_UNAVAILABLE_NOTICE,
} from '@/features/attempts/lib/access-notice';

vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: ComponentProps<'a'> & { href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('@/features/auth/components/LogoutButton', () => ({
  LogoutButton: () => <button type="button">Đăng xuất</button>,
}));

vi.mock('@/features/attempts/actions', () => ({
  startAttemptAction: vi.fn(async () => ({ ok: true, message: '', fieldErrors: {} })),
}));

import { ExamsClient } from './exams-client';

const session = {
  id: 'student-1',
  name: 'Mai Nguyễn',
  username: 'mai',
  role: 'STUDENT' as const,
};

function makeExam(overrides: Partial<StudentExam> = {}): StudentExam {
  return {
    id: 'exam-1',
    title: 'Đề kiểm tra giữa kỳ',
    durationMinutes: 45,
    questionCount: 10,
    maxScore: 10,
    maxAttempts: 2,
    attemptsUsed: 0,
    activeAttemptId: null,
    latestAttemptId: null,
    latestAttemptStatus: null,
    openAt: '2026-01-01T00:00:00.000Z',
    closeAt: '2099-01-01T00:00:00.000Z',
    status: 'open',
    windowClosesAt: '2099-01-01T00:00:00.000Z',
    serverNow: '2026-12-04T00:00:00.000Z',
    allowReview: false,
    ...overrides,
  };
}

afterEach(() => {
  sessionStorage.clear();
});

describe('ExamsClient', () => {
  it('hiển thị thông báo khi quay lại từ lượt làm không còn khả dụng', async () => {
    sessionStorage.setItem(ATTEMPT_ACCESS_NOTICE_KEY, ATTEMPT_UNAVAILABLE_NOTICE);

    render(
      <StrictMode>
        <ExamsClient session={session} exams={[]} />
      </StrictMode>,
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(ATTEMPT_UNAVAILABLE_NOTICE);
    expect(sessionStorage.getItem(ATTEMPT_ACCESS_NOTICE_KEY)).toBeNull();
  });

  it('hiển thị trạng thái rỗng khi danh sách thật không có đề', () => {
    render(<ExamsClient session={session} exams={[]} />);

    expect(screen.getByText('Chưa có đề nào')).toBeInTheDocument();
  });

  it('đề đang làm hiển thị liên kết Làm tiếp tới lượt đang mở', () => {
    render(
      <ExamsClient
        session={session}
        exams={[
          makeExam({
            attemptsUsed: 1,
            activeAttemptId: 'attempt-active',
            latestAttemptId: 'attempt-active',
            latestAttemptStatus: 'IN_PROGRESS',
          }),
        ]}
      />,
    );

    expect(screen.getByRole('link', { name: 'Làm tiếp' })).toHaveAttribute(
      'href',
      '/attempts/attempt-active',
    );
    expect(screen.queryByRole('button', { name: 'Làm bài' })).toBeNull();
  });

  it('đề đã có bài nộp hiển thị liên kết Xem kết quả', () => {
    render(
      <ExamsClient
        session={session}
        exams={[
          makeExam({
            status: 'closed',
            attemptsUsed: 1,
            latestAttemptId: 'attempt-done',
            latestAttemptStatus: 'SUBMITTED',
          }),
        ]}
      />,
    );

    expect(screen.getByRole('link', { name: 'Xem kết quả' })).toHaveAttribute(
      'href',
      '/attempts/attempt-done/result',
    );
  });

  it('đề đang mở và còn lượt hiển thị nút bắt đầu kèm mã đề', () => {
    render(<ExamsClient session={session} exams={[makeExam()]} />);

    expect(screen.getByRole('button', { name: 'Làm bài' })).toBeInTheDocument();
    expect(screen.getByDisplayValue('exam-1')).toHaveAttribute('name', 'examId');
  });
});
