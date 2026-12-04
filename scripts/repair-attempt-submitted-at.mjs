import { Client } from 'pg';
import { readFileSync } from 'node:fs';

const REPAIR_SQL = `
UPDATE "Attempt"
SET "submittedAt" = LEAST("submittedAt", "expiresAt")
WHERE "status" IN ('SUBMITTED','EXPIRED')
  AND "submittedAt" IS NOT NULL
  AND "submittedAt" > "expiresAt";
`;

const COUNT_SQL = `
SELECT count(*)::int AS count
FROM "Attempt"
WHERE "status" IN ('SUBMITTED','EXPIRED')
  AND "submittedAt" IS NOT NULL
  AND "submittedAt" > "expiresAt";
`;

/**
 * Sửa các dòng Attempt cũ có submittedAt vượt expiresAt để ràng buộc
 * attempt_state_chk có thể được tạo khi migrate.
 * Trả `{ found, updated }`; mặc định chỉ đếm (dry run) khi `apply` là false.
 */
export async function repairAttemptSubmittedAt(client, { apply = false } = {}) {
  const counted = await client.query(COUNT_SQL);
  const found = counted.rows[0].count;

  if (!apply || found === 0) {
    return { found, updated: 0 };
  }

  const updated = await client.query(REPAIR_SQL);
  return { found, updated: updated.rowCount ?? 0 };
}

function readDatabaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  if (process.env.NODE_ENV === 'test') return undefined;

  for (const file of ['.env.local', '.env']) {
    try {
      const match = readFileSync(file, 'utf8').match(/^DATABASE_URL\s*=\s*"?([^"\r\n]+)"?$/m);
      if (match) return match[1];
    } catch {
      // tệp không tồn tại: bỏ qua
    }
  }
  return undefined;
}

async function main() {
  const apply = process.argv.includes('--apply');
  const databaseUrl = readDatabaseUrl();
  if (!databaseUrl) {
    console.error('Thiếu DATABASE_URL. Đặt biến môi trường rồi chạy lại.');
    process.exitCode = 1;
    return;
  }

  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    const result = await repairAttemptSubmittedAt(client, { apply });
    const mode = apply ? 'apply' : 'dry-run';
    console.log(`[${mode}] found=${result.found} updated=${result.updated}`);
    if (!apply && result.found > 0) {
      console.log('Chạy lại với --apply để sửa các dòng này.');
    }
  } finally {
    await client.end();
  }
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, '/')}`) {
  await main();
}
