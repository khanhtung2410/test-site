import 'dotenv/config';
import { Client } from 'pg';

const databaseNames = ['exam_dev', 'exam_test', 'exam_e2e'];
const raw = process.env.DATABASE_URL;

if (!raw) {
  console.error('DATABASE_URL chưa được đặt');
  process.exitCode = 1;
} else {
  const adminUrl = new URL(raw);
  adminUrl.pathname = '/postgres';
  adminUrl.search = '';

  const client = new Client({ connectionString: adminUrl.toString() });

  try {
    await client.connect();
    for (const name of databaseNames) {
      const existing = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [name]);
      if (existing.rowCount) {
        console.log(`exists ${name}`);
        continue;
      }
      await client.query(`CREATE DATABASE "${name}"`);
      console.log(`created ${name}`);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'lỗi không rõ';
    console.error(`Không tạo được database: ${message}`);
    process.exitCode = 1;
  } finally {
    await client.end().catch(() => {});
  }
}
