import { expect, test } from '@playwright/test';
import { loginAsAdmin, loginAsStudent, loginAsTeacher } from './helpers/auth';

const routes = [
  { path: '/exams', text: 'Đề đang mở', requiresStudentSession: true },
  { path: '/login', text: 'Đăng nhập' },
  { path: '/teacher/questions', text: 'Ngân hàng câu hỏi' },
  { path: '/admin/users', text: 'Người dùng' },
];

for (const { path, text, requiresStudentSession } of routes) {
  test(`${path} returns 200 and shows Vietnamese content`, async ({ page }) => {
    if (requiresStudentSession) await loginAsStudent(page);
    if (path === '/teacher/questions') await loginAsTeacher(page);
    if (path === '/admin/users') await loginAsAdmin(page);
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.locator('main').getByText(text, { exact: false }).first()).toBeVisible();
  });
}

test('/attempts/unknown shows the generic 404 page', async ({ page }) => {
  await loginAsStudent(page);
  await page.goto('/attempts/unknown');
  await expect(page.getByRole('heading', { name: 'Không tìm thấy trang' })).toBeVisible();
});
