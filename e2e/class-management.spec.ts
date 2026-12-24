import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { loginAsTeacherUsername } from './helpers/auth';
import { seedClassFixture } from './helpers/class-fixture';

async function hasHorizontalOverflow(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const root = document.documentElement;
    return root.scrollWidth - root.clientWidth > 2;
  });
}

test('giao vien quan ly lop va thay chan xoa khi lop co de', async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  const fixture = await seedClassFixture();
  try {
    await loginAsTeacherUsername(page, fixture.teacherUsername);

    await page.goto('/teacher/classes');
    await expect(page.getByRole('heading', { name: 'Lớp học', exact: true })).toBeVisible();

    if (testInfo.project.name === 'pixel7') {
      expect(await hasHorizontalOverflow(page)).toBe(false);
    }

    const listAxe = await new AxeBuilder({ page }).analyze();
    expect(listAxe.violations).toEqual([]);

    // Tao lop moi
    const className = `Lop E2E ${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    await page.getByLabel('Tên lớp').fill(className);
    await page.getByRole('button', { name: 'Tạo lớp' }).click();
    await expect(page.getByRole('link', { name: className })).toBeVisible();

    // Mo lop vua tao
    await page.getByRole('link', { name: className }).click();
    await expect(page.getByRole('heading', { name: className })).toBeVisible();
    if (testInfo.project.name === 'pixel7') {
      expect(await hasHorizontalOverflow(page)).toBe(false);
    }

    // Link active doi nen/chu; khong transition mau de contrast khong tut duoi 4.5:1 khi axe chay ngay sau dieu huong.
    await expect(page.locator('#app-sidebar nav a').first()).toHaveCSS(
      'transition-property',
      'none',
    );

    const detailAxe = await new AxeBuilder({ page }).analyze();
    expect(detailAxe.violations).toEqual([]);

    // Them hoc vien bang ban phim (Tab toi o "Ten dang nhap hoc vien", go, Enter)
    const usernameInput = page.getByLabel('Tên đăng nhập học viên');
    await usernameInput.click();
    await usernameInput.fill(fixture.studentInUsername);
    await usernameInput.press('Enter');
    await expect(page.getByText(fixture.studentInUsername)).toBeVisible();

    // Bot hoc vien
    const memberRow = page.getByRole('listitem').filter({ hasText: fixture.studentInUsername });
    await expect(memberRow).toBeVisible();
    await memberRow.getByRole('button').click();
    await expect(
      page.getByRole('listitem').filter({ hasText: fixture.studentInUsername }),
    ).toHaveCount(0);

    // Doi ten lop
    const renameSection = page.getByRole('region', { name: 'Đổi tên lớp' });
    await renameSection.getByLabel('Tên lớp').fill(`${className} moi`);
    await renameSection.getByRole('button', { name: 'Đổi tên' }).click();
    await expect(page.getByText('Đã đổi tên lớp.')).toBeVisible();

    // Xoa lop rong
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: 'Xóa lớp' }).click();
    await page.waitForTimeout(500);
    await page.goto('/teacher/classes');
    await expect(page.getByRole('link', { name: `${className} moi` })).toHaveCount(0);

    // Mo lop co de duoc gan (seed fixture) -> nut xoa bi disabled
    await page.goto('/teacher/classes');
    const seededClassLink = page.getByRole('link', { name: /Lop chan xoa/ });
    await expect(seededClassLink).toBeVisible();
    await seededClassLink.click();
    await expect(
      page.getByText('Lớp đang được gán đề. Gỡ đề khỏi lớp trước khi xóa.'),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: fixture.classedExamTitle, exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Xóa lớp' })).toBeDisabled();
  } finally {
    await fixture.cleanup();
  }
});
