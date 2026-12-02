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

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

describe('StudentHeader', () => {
  it('displays the signed-in student name and initial', () => {
    render(<StudentHeader title="Results" userName="Mai Nguyen" />);

    expect(screen.getByText('Mai Nguyen')).toBeInTheDocument();
    expect(screen.getByText('M')).toBeInTheDocument();
  });
});
