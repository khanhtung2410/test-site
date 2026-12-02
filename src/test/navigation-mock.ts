import { vi } from 'vitest';

export const nav = {
  pathname: '/exams',
  search: '',
  push: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
  notFound: vi.fn(),
};

export function resetNav(): void {
  nav.pathname = '/exams';
  nav.search = '';
  nav.push.mockReset();
  nav.replace.mockReset();
  nav.refresh.mockReset();
  nav.notFound.mockReset();
}
