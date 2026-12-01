import { describe, expect, it } from 'vitest';
import { assertSafeSeedDatabase } from './seed-safety';

describe('seed database safety', () => {
  it.each(['exam_dev', 'exam_test', 'exam_e2e'])('allows the local %s database', (databaseName) => {
    expect(() =>
      assertSafeSeedDatabase(`postgresql://postgres:postgres@localhost:5432/${databaseName}`),
    ).not.toThrow();
  });

  it('rejects a production host even when its database name is allowed', () => {
    expect(() =>
      assertSafeSeedDatabase('postgresql://postgres:secret@db.example.com:5432/exam_dev'),
    ).toThrow('Seed chỉ được chạy với database local');
  });

  it('rejects unapproved database names on localhost', () => {
    expect(() =>
      assertSafeSeedDatabase('postgresql://postgres:postgres@localhost:5432/production'),
    ).toThrow('Seed chỉ được chạy với database local');
  });

  it('rejects malformed database URLs', () => {
    expect(() => assertSafeSeedDatabase('not-a-database-url')).toThrow(
      'DATABASE_URL phải là PostgreSQL URL hợp lệ',
    );
  });
});
