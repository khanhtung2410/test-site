import { describe, expect, it } from 'vitest';
import { ROLE_CONFIG, ROLE_OPTIONS, getRoleLabel, isRole, role } from '@/constants/roles';

describe('vai trò', () => {
  it('giữ đúng tập giá trị', () => {
    expect(Object.values(role)).toEqual(['ADMIN', 'TEACHER', 'STUDENT']);
  });

  it('guard chỉ nhận giá trị hợp lệ', () => {
    expect(isRole('ADMIN')).toBe(true);
    expect(isRole('admin')).toBe(false);
    expect(isRole(undefined)).toBe(false);
  });

  it('nhãn tiếng Việt khớp UI hiện tại', () => {
    expect(getRoleLabel('ADMIN')).toBe('Quản trị');
    expect(getRoleLabel('TEACHER')).toBe('Giáo viên');
    expect(getRoleLabel('STUDENT')).toBe('Học viên');
  });

  it('cấu hình badge', () => {
    expect(ROLE_CONFIG.ADMIN).toEqual({ label: 'Quản trị', tone: 'warning' });
    expect(ROLE_CONFIG.TEACHER).toEqual({ label: 'Giáo viên', tone: 'neutral' });
    expect(ROLE_CONFIG.STUDENT).toEqual({ label: 'Học viên', tone: 'neutral' });
  });

  it('thứ tự option giữ như select hiện tại', () => {
    expect(ROLE_OPTIONS).toEqual(['ADMIN', 'TEACHER', 'STUDENT']);
  });
});
