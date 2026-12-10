import { Client } from 'pg';
import { deleteSmokeRows, readManifest, removeManifest, type SmokeManifest } from './smoke-lib';

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Thiếu env ${name}`);
  return value;
}

const MIN_SMOKE_TAG_LENGTH = 16;

function assertValidSmokeTag(tag: string): void {
  if (!tag.startsWith('smoke-')) {
    throw new Error('SMOKE_TAG phải bắt đầu bằng smoke-.');
  }
  if (tag.length < MIN_SMOKE_TAG_LENGTH) {
    throw new Error(`SMOKE_TAG quá ngắn (tối thiểu ${MIN_SMOKE_TAG_LENGTH}).`);
  }
  if (/[%_\\\s]/.test(tag)) {
    throw new Error('SMOKE_TAG không được chứa %, _, \\ hoặc khoảng trắng.');
  }
}

export async function deleteSmokeRowsByTag(connectionString: string, tag: string): Promise<void> {
  assertValidSmokeTag(tag);
  const client = new Client({ connectionString });
  await client.connect();
  try {
    await client.query('BEGIN');
    const prefix = `${tag}-`;
    // Count-check logic (simplified): verify we only touch prefixed rows by scanning ids/usernames
    const examRows = await client.query<{ id: string }>(
      'SELECT id FROM "Exam" WHERE id LIKE $1 OR id = $2',
      [`${prefix}%`, tag],
    );
    for (const r of examRows.rows) {
      if (!r.id.startsWith(prefix)) {
        await client.query('ROLLBACK');
        throw new Error(`Exam id không khớp prefix: ${r.id}`);
      }
    }
    // Use starts_with anchored behavior via prefix match enforced
    const userRows = await client.query<{ id: string; username: string }>(
      `SELECT id, username FROM "User" WHERE id LIKE $1 OR username LIKE $2`,
      [`${prefix}%`, `${prefix}%`],
    );
    for (const r of userRows.rows) {
      if (!r.id.startsWith(prefix) && !r.username.startsWith(prefix)) {
        await client.query('ROLLBACK');
        throw new Error(`User không khớp prefix: ${r.id}`);
      }
    }
    if (examRows.rows.length > 10 || userRows.rows.length > 10) {
      await client.query('ROLLBACK');
      throw new Error('Số lượng hàng smoke vượt ngưỡng an toàn; abort.');
    }
    await client.query(
      'DELETE FROM "AttemptAnswer" WHERE "attemptId" IN (SELECT id FROM "Attempt" WHERE "examId" IN (SELECT id FROM "Exam" WHERE id LIKE $1))',
      [`${prefix}%`],
    );
    await client.query(
      'DELETE FROM "AttemptQuestion" WHERE "attemptId" IN (SELECT id FROM "Attempt" WHERE "examId" IN (SELECT id FROM "Exam" WHERE id LIKE $1))',
      [`${prefix}%`],
    );
    await client.query(
      'DELETE FROM "AttemptOption" WHERE "attemptQuestionId" IN (SELECT aq.id FROM "AttemptQuestion" aq JOIN "Attempt" a ON a.id = aq."attemptId" WHERE a."examId" IN (SELECT id FROM "Exam" WHERE id LIKE $1))',
      [`${prefix}%`],
    );
    await client.query(
      'DELETE FROM "Attempt" WHERE "examId" IN (SELECT id FROM "Exam" WHERE id LIKE $1)',
      [`${prefix}%`],
    );
    await client.query(
      'DELETE FROM "ExamQuestion" WHERE "examId" IN (SELECT id FROM "Exam" WHERE id LIKE $1)',
      [`${prefix}%`],
    );
    await client.query(
      'DELETE FROM "QuestionOption" WHERE "questionId" IN (SELECT id FROM "Question" WHERE id LIKE $1)',
      [`${prefix}%`],
    );
    await client.query(
      'DELETE FROM "QuestionTag" WHERE "questionId" IN (SELECT id FROM "Question" WHERE id LIKE $1)',
      [`${prefix}%`],
    );
    await client.query('DELETE FROM "Question" WHERE id LIKE $1', [`${prefix}%`]);
    await client.query('DELETE FROM "Exam" WHERE id LIKE $1', [`${prefix}%`]);
    await client.query('DELETE FROM "User" WHERE id LIKE $1 OR username LIKE $1', [`${prefix}%`]);
    await client.query('DELETE FROM "LoginAttempt" WHERE username LIKE $1', [`${prefix}%`]);
    await client.query('COMMIT');
  } catch (e) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // ignore
    }
    throw e;
  } finally {
    await client.end();
  }
}

async function main(): Promise<void> {
  const databaseUrl = requiredEnv('DATABASE_URL');
  const manifest = readManifest();
  if (manifest) {
    if (
      !manifest.smokeTag.startsWith('smoke-') ||
      manifest.smokeTag.length < MIN_SMOKE_TAG_LENGTH
    ) {
      throw new Error('Manifest smokeTag không hợp lệ.');
    }
    await deleteSmokeRowsByTag(databaseUrl, manifest.smokeTag);
    removeManifest();
    console.log(`Đã xoá dữ liệu smoke (manifest) ${manifest.smokeTag}.`);
    return;
  }
  const tag = process.env.SMOKE_TAG;
  if (!tag) {
    console.log('chưa kiểm chứng: không có manifest và không có SMOKE_TAG.');
    return;
  }
  await deleteSmokeRowsByTag(databaseUrl, tag);
  console.log(`Đã xoá dữ liệu smoke theo SMOKE_TAG ${tag}.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
