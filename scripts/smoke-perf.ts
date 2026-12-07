import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { closeAttemptFixtureClient, seedAttempt } from '../e2e/helpers/attempt-fixture';
import {
  SMOKE_THRESHOLDS,
  assertSmokeSchema,
  deleteSmokeRows,
  removeManifest,
  summarizeReports,
  thresholdViolations,
  writeManifest,
  type SmokeManifest,
} from './smoke-lib';

const PASSWORD = 'Demo@12345';
const REPORT_DIR = '.smoke';

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Thiếu env ${name}`);
  return value;
}

function sanitizedEnv(): NodeJS.ProcessEnv {
  const secretKeys = new Set([
    'VERCEL_TOKEN',
    'VERCEL_ORG_ID',
    'VERCEL_PROJECT_ID',
    'AUTH_SECRET',
    'DATABASE_URL',
  ]);
  const env: NodeJS.ProcessEnv = { ...process.env };
  for (const key of secretKeys) delete env[key];
  return env;
}

function runLighthouse(url: string, cookie: string, run: number): unknown {
  const outputPath = `${REPORT_DIR}/report-${run}.json`;
  const headersPath = `${REPORT_DIR}/headers-${run}.json`;
  writeFileSync(headersPath, JSON.stringify({ Cookie: `exam_session=${cookie}` }));
  const args = [
    '--yes',
    'lighthouse@12',
    url,
    '--output=json',
    `--output-path=${outputPath}`,
    '--only-categories=performance,accessibility',
    '--form-factor=mobile',
    '--throttling-method=simulate',
    '--quiet',
    '--chrome-flags=--headless=new --no-sandbox',
    `--extra-headers=${headersPath}`,
  ];
  const command = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  const result = spawnSync(command, args, {
    stdio: 'inherit',
    env: sanitizedEnv(),
    shell: process.platform === 'win32',
  });
  rmSync(headersPath, { force: true });
  if (result.error) {
    throw new Error(`Lighthouse lần ${run} không chạy được: ${result.error.message}`);
  }
  if (result.status !== 0) {
    throw new Error(`Lighthouse lần ${run} thất bại với exit ${result.status ?? 'null'}`);
  }
  return JSON.parse(readFileSync(outputPath, 'utf8')) as unknown;
}

async function main(): Promise<void> {
  const siteUrl = requiredEnv('SITE_URL').replace(/\/+$/, '');
  const databaseUrl = requiredEnv('DATABASE_URL');
  const smokeTag = process.env.SMOKE_TAG ?? `local-${Date.now()}`;

  mkdirSync(REPORT_DIR, { recursive: true });

  let manifest: SmokeManifest | undefined;
  let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
  try {
    await assertSmokeSchema(databaseUrl);
    const fixture = await seedAttempt({
      questionCount: 5,
      answeredCount: 2,
      title: `Đề smoke ${smokeTag}`,
    });
    if (!fixture.attemptId) throw new Error('Fixture không tạo attempt');

    manifest = {
      smokeTag,
      studentUsername: fixture.studentUsername,
      examId: fixture.examId,
      attemptId: fixture.attemptId,
      questionIds: fixture.questionIds,
    };
    writeManifest(manifest);

    browser = await chromium.launch({ channel: 'chrome', headless: true, env: sanitizedEnv() });
    const context = await browser.newContext({ baseURL: siteUrl });
    const page = await context.newPage();

    await page.goto('/login', { waitUntil: 'domcontentloaded' });
    await page.getByLabel('Tên đăng nhập').fill(fixture.studentUsername);
    await page.getByLabel('Mật khẩu').fill(PASSWORD);
    await page.getByRole('button', { name: 'Đăng nhập' }).click();
    await page.waitForURL('**/exams', { timeout: 20_000 });

    const session = (await context.cookies()).find((cookie) => cookie.name === 'exam_session');
    if (!session) throw new Error('Không lấy được cookie exam_session');

    const attemptPath = `/attempts/${fixture.attemptId}`;
    await page.goto(attemptPath, { waitUntil: 'domcontentloaded' });
    await page.waitForURL(`**${attemptPath}`, { timeout: 20_000 });
    await page.getByText(fixture.examTitle).first().waitFor({ timeout: 20_000 });

    const reports = [1, 2, 3].map((run) =>
      runLighthouse(`${siteUrl}${attemptPath}`, session.value, run),
    );
    const scores = summarizeReports(reports);
    console.log(
      `performance=${scores.performance.toFixed(2)} accessibility=${scores.accessibility.toFixed(2)} cls=${scores.cls.toFixed(2)}`,
    );

    const violations = thresholdViolations(scores, SMOKE_THRESHOLDS);
    if (violations.length > 0) throw new Error(violations.join('; '));
    console.log(`Smoke đạt cho attempt ${fixture.attemptId}.`);
  } finally {
    await browser?.close();
    try {
      if (manifest) {
        await deleteSmokeRows(databaseUrl, manifest);
        removeManifest();
      }
    } finally {
      await closeAttemptFixtureClient();
    }
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
