import { describe, expect, it } from 'vitest';
import { isActiveHref, type NavItem } from './nav';

const items: NavItem[] = [
  { href: '/teacher/exams', label: 'Danh sách đề thi' },
  { href: '/teacher/exams?mode=create', label: 'Tạo đề thi' },
];

describe('isActiveHref', () => {
  it('khớp path không query khi không có link query đang chọn', () => {
    expect(isActiveHref('/teacher/exams', '', '/teacher/exams', items)).toBe(true);
  });
  it('link query chính xác thắng link không query', () => {
    expect(isActiveHref('/teacher/exams', 'mode=create', '/teacher/exams', items)).toBe(false);
    expect(isActiveHref('/teacher/exams', 'mode=create', '/teacher/exams?mode=create', items)).toBe(
      true,
    );
  });
  it('query lạ không khớp link nào', () => {
    expect(isActiveHref('/teacher/exams', 'state=empty', '/teacher/exams?mode=create', items)).toBe(
      false,
    );
    expect(isActiveHref('/teacher/exams', 'state=empty', '/teacher/exams', items)).toBe(true);
  });
  it('khác path luôn false', () => {
    expect(isActiveHref('/admin/users', '', '/teacher/exams', items)).toBe(false);
  });
});
