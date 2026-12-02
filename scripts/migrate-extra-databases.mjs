import 'dotenv/config';
import { spawnSync } from 'node:child_process';

const databaseNames = ['exam_test', 'exam_e2e'];
const raw = process.env.DATABASE_URL;

if (!raw) {
  console.error('DATABASE_URL chưa được đặt');
  process.exit(1);
}

for (const name of databaseNames) {
  const url = new URL(raw);
  url.pathname = `/${name}`;
  url.search = '';

  console.log(`applying migrations to ${name}`);
  const result = spawnSync('npx', ['prisma', 'migrate', 'deploy'], {
    env: { ...process.env, DATABASE_URL: url.toString() },
    encoding: 'utf8',
    shell: true,
  });

  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);

  if (result.status !== 0) {
    console.error(`apply failed for ${name}`);
    process.exit(result.status ?? 1);
  }
}

console.log('extra databases are up to date');
