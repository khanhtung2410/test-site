// @vitest-environment jsdom
import type { ComponentProps } from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { StudentHeader } from './StudentHeader';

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

describe('StudentHeader', () => {
  it('shows the signed-in name, a real results link and logout', () => {
    render(<StudentHeader title="Kết quả của tôi" userName="Mai Nguyen" />);

    expect(screen.getByText('Mai Nguyen')).toBeInTheDocument();
    expect(screen.getByText('M')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Kết quả' })).toHaveAttribute('href', '/results');
    expect(screen.getByRole('button', { name: 'Đăng xuất' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Chuyển đổi vai trò' })).toBeNull();
  });
});
