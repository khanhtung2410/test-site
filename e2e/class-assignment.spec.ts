import { expect, test } from '@playwright/test';
import { loginAsTeacherUsername, loginAsUsername } from './helpers/auth';
import { seedClassFixture } from './helpers/class-fixture';

test('giáo viên gán đề cho lớp, chỉ thành viên thấy và bắt đầu được', async ({ page }) => {
  test.setTimeout(120_000);
  const fixture = await seedClassFixture();
  try {
    await loginAsTeacherUsername(page, fixture.teacherUsername);

    await page.goto('/teacher/classes');
    await page.getByLabel('Tên lớp').fill(fixture.className);
    await page.getByRole('button', { name: 'Tạo lớp' }).click();
    await page.getByRole('link', { name: fixture.className }).click();

    await page.getByLabel('Tên đăng nhập học viên').fill(fixture.studentInUsername);
    await page.getByRole('button', { name: 'Thêm học viên' }).click();
    await expect(page.getByText(fixture.studentInUsername)).toBeVisible();

    await page.goto('/teacher/exams?mode=create');
    await page.getByLabel('Tên đề thi').fill(fixture.className);
    await page.getByLabel('Mở lúc').fill('2026-01-01T00:00');
    await page.getByLabel('Đóng lúc').fill('2099-01-01T00:00');
    await page
      .getByRole('checkbox', {
        name: new RegExp(fixture.questionText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
      })
      .check();
    await page.getByRole('checkbox', { name: fixture.className, exact: true }).check();
    await page.getByRole('button', { name: 'Lưu đề thi' }).click();
    await expect(page.getByText('Đã lưu đề thi.')).toBeVisible();

    await page.getByRole('button', { name: 'Đăng xuất' }).click();
    await expect(page).toHaveURL(/\/login$/, { timeout: 15_000 });

    await loginAsUsername(page, fixture.studentInUsername);
    const memberCard = page.getByRole('article').filter({ hasText: fixture.className });
    await expect(memberCard).toBeVisible();
    await memberCard.getByRole('button', { name: 'Làm bài' }).click();
    await expect(page).toHaveURL(/\/attempts\/[^/]+$/, { timeout: 20_000 });

    await page.goto('/exams');
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: 'Đăng xuất' }).click();
    await expect(page).toHaveURL(/\/login$/, { timeout: 15_000 });

    await loginAsUsername(page, fixture.studentOutUsername);
    await expect(page.getByRole('article').filter({ hasText: fixture.className })).toHaveCount(0);
  } finally {
    await fixture.cleanup();
  }
});
