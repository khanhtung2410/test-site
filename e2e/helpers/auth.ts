import { expect, type Page } from '@playwright/test';

const DEMO_PASSWORD = 'Demo@12345';

async function login(page: Page, username: string, homePattern: RegExp): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('Tên đăng nhập').fill(username);
  await page.getByLabel('Mật khẩu').fill(DEMO_PASSWORD);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page).toHaveURL(homePattern, { timeout: 15_000 });
}

export async function loginAsStudent(page: Page): Promise<void> {
  await login(page, 'student', /\/exams$/);
}

export async function loginAsTeacher(page: Page): Promise<void> {
  await login(page, 'teacher', /\/teacher\/questions$/);
}

export async function loginAsTeacherUsername(page: Page, username: string): Promise<void> {
  await login(page, username, /\/teacher\/questions$/);
}

export async function loginAsAdmin(page: Page): Promise<void> {
  await login(page, 'admin', /\/admin\/users$/);
}

export async function loginAsUsername(page: Page, username: string): Promise<void> {
  await login(page, username, /\/exams$/);
}
