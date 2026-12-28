import type { Client } from 'pg';
import { describe, expect, it, vi } from 'vitest';
import type { FixtureCleanupRecord } from './helpers/fixture-cleanup';
import { cleanupFixtureRecords } from './global-teardown';

function createFakeClient(failOnQuestionId: string) {
  const calls: string[] = [];
  const query = vi.fn(async (sql: string, values?: unknown[]) => {
    calls.push(values ? `${sql} ${JSON.stringify(values)}` : sql);
    if (
      sql.startsWith('DELETE FROM "Question" WHERE id = $1') &&
      Array.isArray(values) &&
      values[0] === failOnQuestionId
    ) {
      throw new Error('fixture group boom');
    }
    return { rows: [] };
  });
  return { client: { query } as unknown as Client, calls };
}

describe('cleanupFixtureRecords', () => {
  it('dọn mỗi nhóm fixture trong transaction riêng và tiếp tục nhóm khác khi một nhóm lỗi', async () => {
    const logError = vi.fn();
    const { client, calls } = createFakeClient('q-fail');
    const failing: FixtureCleanupRecord = {
      kind: 'question',
      questionId: 'q-fail',
      tagId: 'tag-fail',
    };
    const succeeding: FixtureCleanupRecord = {
      kind: 'question',
      questionId: 'q-ok',
      tagId: 'tag-ok',
    };

    const result = await cleanupFixtureRecords(client, [failing, succeeding], logError);

    expect(result.cleaned).toBe(1);
    expect(result.failed).toHaveLength(1);
    expect(result.failed[0]?.record).toEqual(failing);
    expect(result.failed[0]?.error).toBeInstanceOf(Error);
    expect(result.failed[0]?.error.message).toBe('fixture group boom');
    expect(logError).toHaveBeenCalledTimes(1);
    expect(logError.mock.calls[0]?.[0]).toContain('q-fail');
    expect(logError.mock.calls[0]?.[1]).toBe(result.failed[0]?.error);

    expect(calls.filter((call) => /^(BEGIN|COMMIT|ROLLBACK)$/.test(call))).toEqual([
      'BEGIN',
      'ROLLBACK',
      'BEGIN',
      'COMMIT',
    ]);
    expect(calls.some((call) => call.includes('q-fail') && call.startsWith('DELETE FROM "Tag"'))).toBe(
      false,
    );
    expect(calls.some((call) => call.includes('q-ok') && call.startsWith('DELETE FROM "Question"'))).toBe(
      true,
    );
    expect(calls.some((call) => call.includes('tag-ok') && call.startsWith('DELETE FROM "Tag"'))).toBe(
      true,
    );
  });
});
