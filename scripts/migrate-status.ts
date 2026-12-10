import { appendFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export type MigrateStatus = 'pending' | 'up-to-date';

const UP_TO_DATE = /Database schema is up to date!/i;
const PENDING = /Following migrations? have not yet been applied:/i;
const FAILED = /Following migrations? have failed|Migration `?[^`\n]+`? failed|failed migration/i;
const DRIFT =
  /Your local migration history and the migrations table from your database are different|The migration from the database are not found locally|drift detected|schema drift|migrations? have been modified or deleted|database schema is not empty/i;

function has(text: string, pattern: RegExp): boolean {
  return pattern.test(text);
}

export function classifyMigrateStatus(output: string, exitCode: number): MigrateStatus {
  const text = output ?? '';
  const upToDate = has(text, UP_TO_DATE);
  const pending = has(text, PENDING);
  const failed = has(text, FAILED);
  const drift = has(text, DRIFT);

  if (failed || drift) {
    throw new Error(`migration status unknown: ${summarize(text, exitCode)}`);
  }

  if (upToDate && !pending && exitCode === 0) {
    return 'up-to-date';
  }

  if (pending && !upToDate && exitCode === 1) {
    return 'pending';
  }

  throw new Error(`migration status unknown: ${summarize(text, exitCode)}`);
}

function summarize(output: string, exitCode: number): string {
  const compact = output.trim().replace(/\s+/g, ' ').slice(0, 240);
  return `exit=${exitCode} output=${compact || '<empty>'}`;
}

export function runMigrateStatus(env: NodeJS.ProcessEnv = process.env): {
  output: string;
  exitCode: number;
} {
  const result = spawnSync('npx', ['prisma', 'migrate', 'status'], {
    env,
    encoding: 'utf8',
    shell: process.platform === 'win32',
  });
  const output = `${result.stdout ?? ''}${result.stderr ?? ''}`;
  const exitCode = result.status ?? 1;
  return { output, exitCode };
}

async function main() {
  const { output, exitCode } = runMigrateStatus();
  if (output) process.stdout.write(output.endsWith('\n') ? output : `${output}\n`);
  const status = classifyMigrateStatus(output, exitCode);
  const line = `pending=${status === 'pending'}`;
  console.log(line);
  const githubOutput = process.env.GITHUB_OUTPUT;
  if (githubOutput) {
    appendFileSync(githubOutput, `${line}\n`, 'utf8');
  }
}

const isEntrypoint = (() => {
  const argv = process.argv[1];
  if (!argv) return false;
  return import.meta.url === pathToFileURL(path.resolve(argv)).href;
})();

if (isEntrypoint) {
  main().catch((error) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(message);
    process.exit(1);
  });
}
