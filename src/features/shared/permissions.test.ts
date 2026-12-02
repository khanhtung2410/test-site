import { describe, expect, it, vi } from 'vitest';
import { notFound, redirect } from 'next/navigation';
import { can, requirePermission } from './permissions';

vi.mock('next/navigation', () => ({
  notFound: vi.fn(),
  redirect: vi.fn(),
}));

describe('can', () => {
  it('allows ADMIN to create users', () => {
    expect(can('ADMIN', 'users.create')).toBe(true);
  });

  it('denies STUDENT from creating users', () => {
    expect(can('STUDENT', 'users.create')).toBe(false);
  });

  it('denies TEACHER from starting attempts', () => {
    expect(can('TEACHER', 'attempts.start')).toBe(false);
  });

  it('allows only STUDENT to start attempts', () => {
    expect(can('STUDENT', 'attempts.start')).toBe(true);
    expect(can('ADMIN', 'attempts.start')).toBe(false);
  });

  it('allows TEACHER to create questions', () => {
    expect(can('TEACHER', 'questions.create')).toBe(true);
    expect(can('ADMIN', 'questions.create')).toBe(false);
    expect(can('STUDENT', 'questions.create')).toBe(false);
  });

  it('allows TEACHER and STUDENT to list open exams', () => {
    expect(can('TEACHER', 'exams.list')).toBe(true);
    expect(can('STUDENT', 'exams.list')).toBe(true);
    expect(can('ADMIN', 'exams.list')).toBe(false);
  });
});

describe('permission matrix', () => {
  it('restricts user management to ADMIN', () => {
    for (const action of [
      'users.list',
      'users.create',
      'users.update',
      'users.updateRole',
      'users.lock',
      'users.resetPassword',
    ] as const) {
      expect(can('ADMIN', action)).toBe(true);
      expect(can('TEACHER', action)).toBe(false);
      expect(can('STUDENT', action)).toBe(false);
    }
  });

  it('restricts teacher content management to TEACHER', () => {
    for (const action of [
      'questions.list',
      'questions.create',
      'questions.update',
      'questions.archive',
      'exams.create',
      'exams.update',
    ] as const) {
      expect(can('TEACHER', action)).toBe(true);
      expect(can('ADMIN', action)).toBe(false);
      expect(can('STUDENT', action)).toBe(false);
    }
  });

  it('restricts student attempt actions to STUDENT', () => {
    for (const action of [
      'exams.list',
      'results.read',
      'attempts.start',
      'attempts.save',
      'attempts.submit',
    ] as const) {
      expect(can('STUDENT', action)).toBe(true);
      expect(can('ADMIN', action)).toBe(false);
    }
    expect(can('TEACHER', 'attempts.start')).toBe(false);
  });
});

describe('requirePermission', () => {
  it('requires permission server-side', async () => {
    await requirePermission({ role: 'STUDENT' }, 'users.create');
    expect(notFound).toHaveBeenCalled();
  });

  it('does not call notFound when the role is allowed', async () => {
    await requirePermission({ role: 'ADMIN' }, 'users.create');
    expect(notFound).not.toHaveBeenCalled();
  });

  it('redirects unauthenticated callers to login', async () => {
    await requirePermission(null, 'users.create');
    expect(redirect).toHaveBeenCalledWith('/login');
    expect(notFound).not.toHaveBeenCalled();
  });
});
