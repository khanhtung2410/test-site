import { expect, type Page } from '@playwright/test';

export async function loginAsStudent(page: Page): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('Tên đăng nhập').fill('student');
  await page.getByLabel('Mật khẩu').fill('Demo@12345');
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page).toHaveURL(/\/exams$/, { timeout: 15_000 });
}
