import { describe, expect, it, vi } from 'vitest';
import { notFound } from 'next/navigation';
import { can, requirePermission } from './permissions';

vi.mock('next/navigation', () => ({
  notFound: vi.fn(),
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

describe('requirePermission', () => {
  it('requires permission server-side', async () => {
    await requirePermission({ role: 'STUDENT' }, 'users.create');
    expect(notFound).toHaveBeenCalled();
  });

  it('does not call notFound when the role is allowed', async () => {
    await requirePermission({ role: 'ADMIN' }, 'users.create');
    expect(notFound).not.toHaveBeenCalled();
  });
});
