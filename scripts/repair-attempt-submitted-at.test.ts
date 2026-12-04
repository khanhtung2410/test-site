import { Client } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { repairAttemptSubmittedAt } from './repair-attempt-submitted-at.mjs';

const connectionString = process.env.DATABASE_URL;

describe.skipIf(!connectionString)('repairAttemptSubmittedAt', () => {
  const client = new Client({ connectionString });

  beforeAll(async () => {
    await client.connect();
    await client.query('SET search_path TO pg_temp');
    await client.query(`
      CREATE TEMP TABLE "Attempt" (
        id text PRIMARY KEY,
        status text NOT NULL,
        "submittedAt" timestamptz,
        "expiresAt" timestamptz NOT NULL
      )
    `);
    await client.query(`
      INSERT INTO "Attempt" (id, status, "submittedAt", "expiresAt") VALUES
        ('legacy', 'SUBMITTED', '2026-12-03T10:31:00.000Z', '2026-12-03T10:30:00.000Z'),
        ('valid', 'EXPIRED', '2026-12-03T10:30:00.000Z', '2026-12-03T10:30:00.000Z')
    `);
  });

  afterAll(async () => {
    await client.query('DROP TABLE IF EXISTS "Attempt"');
    await client.end();
  });

  it('dry run báo found nhưng không sửa dòng nào', async () => {
    const result = await repairAttemptSubmittedAt(client);

    expect(result).toEqual({ found: 1, updated: 0 });
    const row = await client.query('SELECT "submittedAt" FROM "Attempt" WHERE id = $1', ['legacy']);
    expect(new Date(row.rows[0].submittedAt).toISOString()).toBe('2026-12-03T10:31:00.000Z');
  });

  it('apply đặt submittedAt bằng expiresAt và chạy lại không còn dòng lỗi', async () => {
    const applied = await repairAttemptSubmittedAt(client, { apply: true });

    expect(applied).toEqual({ found: 1, updated: 1 });
    const row = await client.query('SELECT "submittedAt" FROM "Attempt" WHERE id = $1', ['legacy']);
    expect(new Date(row.rows[0].submittedAt).toISOString()).toBe('2026-12-03T10:30:00.000Z');

    const second = await repairAttemptSubmittedAt(client, { apply: true });
    expect(second).toEqual({ found: 0, updated: 0 });
  });
});
