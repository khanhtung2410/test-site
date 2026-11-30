import { expect, test } from '@playwright/test';

test('/teacher/questions shows the shared teacher navigation', async ({ page }) => {
  await page.goto('/teacher/questions');

  const navigation = page.getByRole('navigation', { name: 'Điều hướng giáo viên' });
  await expect(navigation.getByRole('link', { name: 'Ngân hàng câu hỏi' })).toBeVisible();
  await expect(navigation.getByRole('link', { name: 'Danh sách đề thi' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Chuyển đổi vai trò' })).toBeVisible();
});

test('/admin/users shows the shared admin navigation', async ({ page }) => {
  await page.goto('/admin/users');

  const navigation = page.getByRole('navigation', { name: 'Điều hướng quản trị' });
  await expect(navigation.getByRole('link', { name: 'Người dùng' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Chuyển đổi vai trò' })).toBeVisible();
});
