import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { chromium, expect, type Page } from '@playwright/test';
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
    // Ghim đúng bản đã đo khi quyết định ngưỡng; `lighthouse@13` sẽ tự nhảy minor và
    // có thể đổi mô hình mô phỏng LCP mà không có thay đổi code nào.
    'lighthouse@13.7.0',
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

// Ghi lai du lieu chan doan khi mot buoc that bai: URL hien tai, thong bao loi,
// console error va anh chup. Khong ghi password, cookie hay AUTH_SECRET.
// Ham nay khong bao gio nem loi: neu no nem, loi that (timeout, 500) se bi che mat.
async function captureFailure(
  page: Page,
  consoleErrors: string[],
  name: 'login-failure' | 'attempt-failure',
): Promise<void> {
  try {
    const report = {
      url: page.url(),
      alerts: await page
        .locator('[role=alert]')
        .allTextContents()
        .catch(() => [] as string[]),
      consoleErrors,
      bodyExcerpt: (
        await page
          .locator('body')
          .innerText()
          .catch(() => '')
      )
        .replace(/\s+/g, ' ')
        .slice(0, 500),
    };
    writeFileSync(`${REPORT_DIR}/${name}.json`, JSON.stringify(report, null, 2));
    await page.screenshot({ path: `${REPORT_DIR}/${name}.png`, fullPage: false }).catch(() => {});
    console.error('Failure diagnostics:', JSON.stringify(report));
  } catch (diagnosticError) {
    console.error(
      'Không ghi được chẩn đoán:',
      diagnosticError instanceof Error ? diagnosticError.message : String(diagnosticError),
    );
  }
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
    const consoleErrors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text());
    });
    page.on('pageerror', (error) => consoleErrors.push(error.message));

    try {
      await page.goto('/login', { waitUntil: 'domcontentloaded' });
      await page.getByLabel('Tên đăng nhập').fill(fixture.studentUsername);
      await page.getByLabel('Mật khẩu').fill(PASSWORD);
      await page.getByRole('button', { name: 'Đăng nhập' }).click();
      // Giống e2e/helpers/auth.ts: chờ URL thay vì chờ sự kiện 'load'. Smoke trước đây
      // thất bại ở bước này vì login POST trả 500 (Vercel thiếu AUTH_SECRET).
      await expect(page).toHaveURL(/\/exams$/, { timeout: 20_000 });
    } catch (error) {
      await captureFailure(page, consoleErrors, 'login-failure');
      throw error;
    }

    const session = (await context.cookies()).find((cookie) => cookie.name === 'exam_session');
    if (!session) throw new Error('Không lấy được cookie exam_session');

    const attemptPath = `/attempts/${fixture.attemptId}`;
    try {
      await page.goto(attemptPath, { waitUntil: 'domcontentloaded' });
      await expect(page).toHaveURL(new RegExp(`${attemptPath}$`), { timeout: 20_000 });
      await page.getByText(fixture.examTitle).first().waitFor({ timeout: 20_000 });
    } catch (error) {
      await captureFailure(page, consoleErrors, 'attempt-failure');
      throw error;
    }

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
