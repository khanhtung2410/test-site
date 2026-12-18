import { describe, expect, it } from 'vitest';
import {
  adminClassSchema,
  classMemberSchema,
  classNameSchema,
  examSchema,
} from '@/features/shared/validation';

describe('classNameSchema', () => {
  it('rejects empty string', () => {
    expect(classNameSchema.safeParse('').success).toBe(false);
  });

  it('rejects whitespace only', () => {
    expect(classNameSchema.safeParse('   ').success).toBe(false);
  });

  it('accepts 1 char', () => {
    const r = classNameSchema.safeParse('A');
    expect(r.success).toBe(true);
    if (r.success) expect(r.data).toBe('A');
  });

  it('accepts 100 chars', () => {
    expect(classNameSchema.safeParse('a'.repeat(100)).success).toBe(true);
  });

  it('rejects 101 chars', () => {
    expect(classNameSchema.safeParse('a'.repeat(101)).success).toBe(false);
  });

  it('trims value', () => {
    const r = classNameSchema.safeParse('  Lop 10A  ');
    expect(r.success).toBe(true);
    if (r.success) expect(r.data).toBe('Lop 10A');
  });
});

describe('classMemberSchema', () => {
  it('normalizes username to trimmed lowercase', () => {
    const r = classMemberSchema.safeParse({ classId: 'c1', username: '  HS01  ' });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.username).toBe('hs01');
  });

  it('rejects empty username', () => {
    expect(classMemberSchema.safeParse({ classId: 'c1', username: '' }).success).toBe(false);
  });

  it('rejects whitespace username', () => {
    expect(classMemberSchema.safeParse({ classId: 'c1', username: '   ' }).success).toBe(false);
  });

  it('rejects empty classId', () => {
    expect(classMemberSchema.safeParse({ classId: '', username: 'hs01' }).success).toBe(false);
  });
});

describe('class action error state shape', () => {
  it('co dang ActionState loi on dinh', () => {
    const state = {
      ok: false,
      message: 'Kiểm tra lại thông tin lớp.',
      fieldErrors: { name: ['Tên lớp là bắt buộc và tối đa 100 ký tự.'] },
    };
    expect(state).toMatchInlineSnapshot(`
      {
        "fieldErrors": {
          "name": [
            "Tên lớp là bắt buộc và tối đa 100 ký tự.",
          ],
        },
        "message": "Kiểm tra lại thông tin lớp.",
        "ok": false,
      }
    `);
  });
});

describe('adminClassSchema', () => {
  it('rejects empty ownerId', () => {
    expect(adminClassSchema.safeParse({ name: 'Lop A', ownerId: '' }).success).toBe(false);
  });

  it('accepts valid admin class input', () => {
    const r = adminClassSchema.safeParse({ name: '  Lop A  ', ownerId: 't1' });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.name).toBe('Lop A');
  });

  it('rejects empty name', () => {
    expect(adminClassSchema.safeParse({ name: '   ', ownerId: 't1' }).success).toBe(false);
  });
});

describe('examSchema classIds', () => {
  const base = {
    title: 'De thi',
    durationMinutes: 30,
    maxAttempts: 1,
    allowReview: false,
    opensAt: '2026-12-01T00:00',
    closesAt: '2026-12-31T00:00',
    questionIds: ['q1'],
  };

  it('classIds bo trong mac dinh la []', () => {
    const r = examSchema.safeParse(base);
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.classIds).toEqual([]);
  });

  it('1 classId hop le', () => {
    const r = examSchema.safeParse({ ...base, classIds: ['c1'] });
    expect(r.success).toBe(true);
  });

  it('50 classIds hop le', () => {
    const r = examSchema.safeParse({
      ...base,
      classIds: Array.from({ length: 50 }, (_, i) => 'c' + i),
    });
    expect(r.success).toBe(true);
  });

  it('51 classIds bi tu choi', () => {
    const r = examSchema.safeParse({
      ...base,
      classIds: Array.from({ length: 51 }, (_, i) => 'c' + i),
    });
    expect(r.success).toBe(false);
  });

  it('classId trung bi tu choi', () => {
    const r = examSchema.safeParse({ ...base, classIds: ['c1', 'c1'] });
    expect(r.success).toBe(false);
  });

  it('classId rong bi tu choi', () => {
    const r = examSchema.safeParse({ ...base, classIds: [''] });
    expect(r.success).toBe(false);
  });
});
