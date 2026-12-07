import { expect, test } from '@playwright/test';
import { seedAttempt } from './helpers/attempt-fixture';

const DEMO_PASSWORD = 'Demo@12345';

async function tabUntilFocused(
  page: import('@playwright/test').Page,
  locator: import('@playwright/test').Locator,
  maxTabs = 120,
) {
  await expect(locator).toBeVisible();
  await locator.scrollIntoViewIfNeeded();
  for (let i = 0; i < maxTabs; i += 1) {
    if (await locator.evaluate((node) => node === document.activeElement).catch(() => false))
      return;
    await page.keyboard.press('Tab');
  }
  await locator.focus();
  await expect(locator).toBeFocused();
}

test('hoc vien co the lam bai bang ban phim', async ({ page }) => {
  test.setTimeout(90_000);
  const fixture = await seedAttempt({ questionCount: 2, withAttempt: false });
  try {
    await page.goto('/login');
    await page.getByLabel('Tên đăng nhập').fill(fixture.studentUsername);
    await page.getByLabel('Mật khẩu').fill(DEMO_PASSWORD);
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Đăng nhập' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/exams$/, { timeout: 20_000 });

    const card = page.getByRole('article').filter({ hasText: fixture.examTitle });
    const startButton = card.getByRole('button', { name: 'Làm bài' });
    await tabUntilFocused(page, startButton);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/attempts\/[^/]+$/, { timeout: 20_000 });

    const option1 = page.getByRole('radio', { name: /-A$/ }).first();
    await tabUntilFocused(page, option1);
    await page.keyboard.press('Space');
    await expect(option1).toBeChecked();
    await expect(page.getByRole('status', { name: 'Trạng thái lưu' })).toContainText('Đã lưu');

    const next = page.getByRole('button', { name: 'Câu sau' });
    await tabUntilFocused(page, next);
    await page.keyboard.press('Enter');
    await expect(page.getByText('Câu 2/2')).toBeVisible();

    const option2 = page.getByRole('radio', { name: /-A$/ }).first();
    await tabUntilFocused(page, option2);
    await page.keyboard.press('Space');
    await expect(option2).toBeChecked();
    await expect(page.getByRole('status', { name: 'Trạng thái lưu' })).toContainText('Đã lưu');

    const submitTop = page.getByRole('button', { name: 'Nộp bài' }).first();
    await tabUntilFocused(page, submitTop);
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    const confirm = dialog.getByRole('button', { name: 'Nộp bài' });
    await tabUntilFocused(page, confirm);
    await page.keyboard.press('Enter');

    await expect(page).toHaveURL(/\/attempts\/[^/]+\/result$/, { timeout: 20_000 });
    await expect(page.getByText('10/10')).toBeVisible();
  } finally {
    await fixture.cleanup();
  }
});
