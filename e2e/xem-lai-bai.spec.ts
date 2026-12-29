import { expect, test } from '@playwright/test';
import { seedAttempt } from './helpers/attempt-fixture';
import { loginAsUsername } from './helpers/auth';

const startedAt = new Date(Date.now() - 2 * 60 * 60 * 1000); // 2 giờ trước
const expiresAt = new Date(Date.now() - 90 * 60 * 1000); // 1.5 giờ trước (<= closesAt)
const closesAt = new Date(Date.now() - 60_000); // 1 phút trước

test('học viên xem lại bài kèm đáp án đúng khi đề đã đóng và bật allowReview', async ({ page }) => {
  test.setTimeout(90_000);
  const fixture = await seedAttempt({
    questionCount: 2,
    answeredCount: 1,
    allowReview: true,
    status: 'SUBMITTED',
    score: 5,
    startedAt,
    expiresAt,
    closesAt,
  });
  try {
    await loginAsUsername(page, fixture.studentUsername);
    await page.goto(`/attempts/${fixture.attemptId}/result`);

    // Khi allowReview=true và đề đã đóng, hiện cột "Đáp án đúng"
    await expect(page.getByRole('columnheader', { name: 'Đáp án đúng' })).toBeVisible();
    await expect(page.getByText('Đáp án 1-A').first()).toBeVisible();
  } finally {
    await fixture.cleanup();
  }
});

test('học viên không thấy đáp án đúng khi allowReview tắt', async ({ page }) => {
  test.setTimeout(90_000);
  const fixture = await seedAttempt({
    questionCount: 2,
    answeredCount: 1,
    allowReview: false,
    status: 'SUBMITTED',
    score: 5,
    startedAt,
    expiresAt,
    closesAt,
  });
  try {
    await loginAsUsername(page, fixture.studentUsername);
    await page.goto(`/attempts/${fixture.attemptId}/result`);

    // Khi allowReview=false, không hiện cột "Đáp án đúng"
    await expect(page.getByRole('columnheader', { name: 'Đáp án đúng' })).toHaveCount(0);
    // Hiện màn hình "đáp án chờ mở"
    await expect(page.getByRole('heading', { name: 'Điểm có ngay, đáp án chờ mở' })).toBeVisible();
  } finally {
    await fixture.cleanup();
  }
});
