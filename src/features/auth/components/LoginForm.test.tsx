// @vitest-environment jsdom
import { StrictMode } from 'react';
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ATTEMPT_ACCESS_NOTICE_KEY,
  ATTEMPT_UNAVAILABLE_NOTICE,
} from '@/features/attempts/lib/access-notice';

vi.mock('@/features/auth/actions', () => ({
  loginAction: vi.fn(async () => ({ message: '', fieldErrors: {} })),
}));

import { LoginForm } from './LoginForm';

afterEach(() => {
  sessionStorage.clear();
});

describe('LoginForm', () => {
  it('hiển thị thông báo lý do khi bị chuyển về đăng nhập từ lượt làm', async () => {
    sessionStorage.setItem(ATTEMPT_ACCESS_NOTICE_KEY, ATTEMPT_UNAVAILABLE_NOTICE);

    render(
      <StrictMode>
        <LoginForm />
      </StrictMode>,
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(ATTEMPT_UNAVAILABLE_NOTICE);
    expect(sessionStorage.getItem(ATTEMPT_ACCESS_NOTICE_KEY)).toBeNull();
  });
});
