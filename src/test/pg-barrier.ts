import type { Client } from 'pg';

const MAX_POLLS = 2000;

/**
 * Chờ đến khi một phiên khác đang bị khóa trong câu SQL khớp mẫu.
 * Dùng vòng lặp thăm dò có giới hạn, không dùng sleep/setTimeout.
 */
export async function waitForLockWait(observer: Client, pattern: string): Promise<void> {
  for (let attempt = 0; attempt < MAX_POLLS; attempt += 1) {
    const result = await observer.query<{ count: number }>(
      `SELECT count(*)::int AS count
       FROM pg_stat_activity
       WHERE datname = current_database()
         AND pid <> pg_backend_pid()
         AND state = 'active'
         AND wait_event_type = 'Lock'
         AND query ILIKE $1`,
      [pattern],
    );
    if ((result.rows[0]?.count ?? 0) > 0) return;
  }
  throw new Error('Không thấy phiên chờ khóa khớp mẫu: ' + pattern);
}
