import { expect, test } from '@playwright/test';

test('/teacher/questions shows the shared teacher navigation', async ({ page }) => {
  await page.goto('/teacher/questions');

  const navigation = page.getByRole('navigation', { name: 'Điều hướng giáo viên' });
  await expect(navigation.getByRole('link', { name: 'Ngân hàng câu hỏi' })).toBeVisible();
  await expect(navigation.getByRole('link', { name: 'Danh sách đề thi' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Chuyển đổi vai trò' })).toBeVisible();
  await expect(
    page.locator('nav[aria-label="Chuyển đổi vai trò"] button[aria-current="page"]'),
  ).toHaveCount(1);
});

test('/admin/users shows the shared admin navigation', async ({ page }) => {
  await page.goto('/admin/users');

  const navigation = page.getByRole('navigation', { name: 'Điều hướng quản trị' });
  await expect(navigation.getByRole('link', { name: 'Người dùng' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Chuyển đổi vai trò' })).toBeVisible();
  await expect(
    page.locator('nav[aria-label="Chuyển đổi vai trò"] button[aria-current="page"]'),
  ).toHaveCount(1);
});

test('/teacher/exams shows matching desktop and mobile rows', async ({ page }) => {
  await page.goto('/teacher/exams');

  await expect(page.locator('thead th')).toHaveCount(5);

  const desktopRows = await page.locator('tbody tr').count();
  expect(desktopRows).toBeGreaterThan(0);
  await expect(page.locator('section > ul > li')).toHaveCount(desktopRows);
});

test('/admin/users?state=empty shows the empty status', async ({ page }) => {
  await page.goto('/admin/users?state=empty');

  const status = page.getByRole('status').filter({ hasText: 'Chưa có người dùng' });
  await expect(status).toBeVisible();
});

test('/admin/users?state=error shows the error alert', async ({ page }) => {
  await page.goto('/admin/users?state=error');

  const alert = page.getByRole('alert').filter({ hasText: 'Không tải được dữ liệu' });
  await expect(alert).toBeVisible();
});

test('/attempts/a-1 navigator keeps answer status without a visual check mark', async ({
  page,
}) => {
  await page.goto('/attempts/a-1');

  const buttons = page.locator('button[aria-label^="Câu "]');
  await expect(buttons.first()).toBeVisible();

  const labels = await buttons.evaluateAll((nodes) =>
    nodes.map((node) => node.getAttribute('aria-label') ?? ''),
  );
  expect(labels.some((label) => label.includes('đã trả lời'))).toBe(true);

  for (const text of await buttons.allTextContents()) {
    expect(text).not.toContain('✓');
  }
});

test('/attempts/a-1/result?state=locked shows the locked answer screen', async ({ page }) => {
  await page.goto('/attempts/a-1/result?state=locked');

  await expect(page.getByRole('heading', { name: 'Điểm có ngay, đáp án chờ mở' })).toBeVisible();
  await expect(page.getByText('8/10')).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Kết quả' })).toHaveCount(0);

  const tableText = (await page.locator('table').allTextContents()).join(' ');
  expect(tableText).not.toContain('Đúng');
  expect(tableText).not.toContain('Sai');

  await expect(page.getByRole('rowheader', { name: 'Trạng thái' })).toBeVisible();
  await expect(page.getByText('Đã nộp · Điểm đã có')).toBeVisible();
  await expect(page.getByRole('rowheader', { name: 'Mở đáp án lúc' })).toBeVisible();
  await expect(page.getByText('17:00 · 26/11/2026')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Xem lại bài làm' })).toBeDisabled();
  await expect(page.getByRole('link', { name: 'Về danh sách đề' })).toHaveAttribute(
    'href',
    '/exams',
  );
});
