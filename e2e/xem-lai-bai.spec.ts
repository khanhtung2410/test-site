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

    await expect(page.getByRole('columnheader', { name: 'Đáp án đúng' })).toBeVisible();

    const rows = page.getByRole('row');
    const row1 = rows.filter({ hasText: 'Câu hỏi E2E 1' });
    await expect(row1).toContainText('Đáp án 1-A');
    await expect(row1).toContainText('Đúng');
    // Câu 1: đã chọn A (đúng) và đáp án đúng cũng là A.
    await expect(row1.getByRole('cell').nth(1)).toHaveText('Đáp án 1-A');
    await expect(row1.getByRole('cell').nth(2)).toHaveText('Đáp án 1-A');

    const row2 = rows.filter({ hasText: 'Câu hỏi E2E 2' });
    await expect(row2).toContainText('Chưa trả lời');
    await expect(row2.getByRole('cell').nth(1)).toHaveText('Chưa trả lời');
    await expect(row2.getByRole('cell').nth(2)).toHaveText('Đáp án 2-A');
    await expect(row2).toContainText('Sai');

    // K1: trang result không lộ cờ isCorrect trong HTML.
    const html = await page.content();
    expect(html).not.toContain('isCorrect');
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

    await expect(page.getByRole('columnheader', { name: 'Đáp án đúng' })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Điểm có ngay, đáp án chờ mở' })).toBeVisible();
    await expect(page.getByText('Đáp án 1-A')).toHaveCount(0);
    await expect(page.getByText('Đáp án 2-A')).toHaveCount(0);
    // Màn khóa không hiển thị bảng chi tiết đáp án.
    await expect(page.getByRole('region', { name: 'Chi tiết kết quả từng câu' })).toHaveCount(0);
  } finally {
    await fixture.cleanup();
  }
});

test('học viên không thấy đáp án đúng khi allowReview bật nhưng đề chưa đóng', async ({ page }) => {
  test.setTimeout(90_000);
  const futureClosesAt = new Date(Date.now() + 60 * 60 * 1000); // 1 giờ nữa
  const fixture = await seedAttempt({
    questionCount: 2,
    answeredCount: 1,
    allowReview: true,
    status: 'SUBMITTED',
    score: 5,
    startedAt,
    expiresAt: new Date(Date.now() - 30 * 60 * 1000), // đã hết giờ làm
    closesAt: futureClosesAt, // nhưng đề chưa đóng
  });
  try {
    await loginAsUsername(page, fixture.studentUsername);
    await page.goto(`/attempts/${fixture.attemptId}/result`);

    await expect(page.getByRole('heading', { name: 'Điểm có ngay, đáp án chờ mở' })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: 'Đáp án đúng' })).toHaveCount(0);
    await expect(page.getByText('Đáp án 1-A')).toHaveCount(0);
    // Màn khóa không hiển thị bảng chi tiết đáp án.
    await expect(page.getByRole('region', { name: 'Chi tiết kết quả từng câu' })).toHaveCount(0);
  } finally {
    await fixture.cleanup();
  }
});
