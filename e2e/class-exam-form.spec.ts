import { expect, test } from '@playwright/test';
import { loginAsTeacherUsername } from './helpers/auth';
import { seedClassFixture } from './helpers/class-fixture';

test('form de cho phep gan lop va giu lua chon khi sua', async ({ page }) => {
  test.setTimeout(120_000);
  const fixture = await seedClassFixture();
  try {
    await loginAsTeacherUsername(page, fixture.teacherUsername);

    await page.goto('/teacher/classes');
    await page.getByRole('textbox', { name: 'Tên lớp' }).fill(fixture.className);
    await page.getByRole('button', { name: 'Tạo lớp' }).click();
    await page.getByRole('link', { name: fixture.className }).click();
    await expect(page.getByRole('heading', { name: fixture.className })).toBeVisible();

    await page.goto('/teacher/exams?mode=create');
    await expect(page.getByText('Lớp được gán')).toBeVisible();
    await page.getByLabel('Tên đề thi').fill(fixture.className);
    await page.getByLabel('Mở lúc').fill('2026-01-01T00:00');
    await page.getByLabel('Đóng lúc').fill('2099-01-01T00:00');
    await page
      .getByRole('checkbox', {
        name: new RegExp(fixture.questionText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
      })
      .check();
    const classCheckbox = page.getByRole('checkbox', { name: fixture.className, exact: true });
    await classCheckbox.check();
    await expect(classCheckbox).toBeChecked();
    await page.getByRole('button', { name: 'Lưu đề thi' }).click();
    await expect(page.getByText('Đã lưu đề thi.')).toBeVisible();

    await page.goto('/teacher/exams');
    await page.getByRole('link', { name: fixture.className }).first().click();
    await expect(page.getByText(`Lớp: ${fixture.className}`)).toBeVisible();
    await page.getByRole('link', { name: 'Sửa' }).click();

    const checked = page.getByRole('checkbox', { name: fixture.className, exact: true });
    await expect(checked).toBeChecked();
    await checked.uncheck();
    await page.getByRole('button', { name: 'Lưu đề thi' }).click();
    await expect(page.getByText('Đã lưu đề thi.')).toBeVisible();

    await page.goto('/teacher/exams');
    await page.getByRole('link', { name: fixture.className }).first().click();
    await expect(page.getByText('Công khai')).toBeVisible();
  } finally {
    await fixture.cleanup();
  }
});
