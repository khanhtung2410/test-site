import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { loginAsAdmin, loginAsTeacher } from './helpers/auth';
import { seedClassFixture } from './helpers/class-fixture';

async function hasHorizontalOverflow(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const root = document.documentElement;
    return root.scrollWidth - root.clientWidth > 2;
  });
}

test('admin tao lop, them hoc vien, gan va go de roi xoa lop', async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  const fixture = await seedClassFixture();
  try {
    await loginAsAdmin(page);
    await page.goto('/admin/classes');
    await expect(page.getByRole('heading', { name: 'Lớp học', exact: true })).toBeVisible();
    if (testInfo.project.name === 'pixel7') {
      expect(await hasHorizontalOverflow(page)).toBe(false);
    }
    const listAxe = await new AxeBuilder({ page }).analyze();
    expect(listAxe.violations).toEqual([]);

    const className = `Lop admin E2E ${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    await page.getByLabel('Tên lớp').fill(className);
    await page.getByLabel('Giáo viên phụ trách').selectOption(fixture.teacherId);
    await page.getByRole('button', { name: 'Tạo lớp' }).click();
    const classLink = page.getByRole('link', { name: className, exact: true });
    await expect(classLink).toBeVisible();

    await classLink.click();
    await expect(page.getByRole('heading', { name: className, exact: true })).toBeVisible();
    await expect(page.getByText(`Giáo viên phụ trách: ${fixture.teacherName}`)).toBeVisible();
    if (testInfo.project.name === 'pixel7') {
      expect(await hasHorizontalOverflow(page)).toBe(false);
    }
    const detailAxe = await new AxeBuilder({ page }).analyze();
    expect(detailAxe.violations).toEqual([]);

    await page.getByLabel('Tên đăng nhập học viên').fill(fixture.studentInUsername);
    await page.getByRole('button', { name: 'Thêm học viên' }).click();
    await expect(
      page.getByRole('listitem').filter({ hasText: fixture.studentInUsername }),
    ).toBeVisible();

    await page.getByLabel('Chọn đề').selectOption(fixture.examId);
    await page.getByRole('button', { name: 'Gán đề' }).click();
    const examRow = page.getByRole('listitem').filter({ hasText: fixture.classedExamTitle });
    await expect(examRow).toBeVisible();
    await expect(
      page.getByRole('link', { name: fixture.classedExamTitle, exact: true }),
    ).toHaveCount(0);
    await expect(
      page.getByText('Lớp đang được gán đề. Gỡ đề khỏi lớp trước khi xóa.'),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Xóa lớp' })).toBeDisabled();

    await page.getByRole('button', { name: 'Gỡ đề' }).click();
    await expect(examRow).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Xóa lớp' })).toBeEnabled();

    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: 'Xóa lớp' }).click();
    await page.waitForTimeout(500);
    await page.goto('/admin/classes');
    await expect(page.getByRole('link', { name: className, exact: true })).toHaveCount(0);
  } finally {
    await fixture.cleanup();
  }
});

test('giao vien truy cap /admin/classes nhan 404 chung', async ({ page }) => {
  await loginAsTeacher(page);
  await page.goto('/admin/classes');
  await expect(page.getByRole('heading', { name: 'Không tìm thấy trang' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Lớp học' })).toHaveCount(0);
  await expect(page.locator('body')).not.toContainText('Quyền truy cập');
});
