import { expect, test, type Page } from '@playwright/test';
import { readSavedOptions, seedAttempt } from './helpers/attempt-fixture';
import { loginAsUsername } from './helpers/auth';

// Đáp án đúng của fixture luôn có nhãn kết thúc bằng "-A"; thứ tự câu và đáp án
// được xáo theo seed nên test không được giả định vị trí cố định.
const correctOption = (page: Page) => page.getByRole('radio', { name: /-A$/ });

test('học viên bắt đầu, trả lời, nộp bài và thấy kết quả thật', async ({ page }) => {
  const fixture = await seedAttempt({ questionCount: 2, withAttempt: false });
  const responses: string[] = [];
  page.on('response', async (response) => {
    const type = response.headers()['content-type'] ?? '';
    if (!type.includes('html') && !type.includes('json')) return;
    await response
      .text()
      .then((body) => responses.push(body))
      .catch(() => undefined);
  });

  try {
    await loginAsUsername(page, fixture.studentUsername);
    const card = page.getByRole('article').filter({ hasText: fixture.examTitle });
    await card.getByRole('button', { name: 'Làm bài' }).click();
    await expect(page).toHaveURL(/\/attempts\/[^/]+$/, { timeout: 20_000 });

    await correctOption(page).click();
    await expect(page.getByRole('status', { name: 'Trạng thái lưu' })).toContainText('Đã lưu');
    await page.getByRole('button', { name: 'Câu sau' }).click();
    await correctOption(page).click();
    await expect(page.getByRole('status', { name: 'Trạng thái lưu' })).toContainText('Đã lưu');

    await page.getByRole('button', { name: 'Nộp bài' }).first().click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Nộp bài' }).click();

    await expect(page).toHaveURL(/\/attempts\/[^/]+\/result$/, { timeout: 20_000 });
    await expect(page.getByText('10/10')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Điểm có ngay, đáp án chờ mở' })).toBeVisible();

    const html = await page.content();
    expect(html).not.toContain('isCorrect');
    for (const body of responses) {
      expect(body).not.toContain('isCorrect');
    }
  } finally {
    await fixture.cleanup();
  }
});

test('tải lại trang giữ nguyên đáp án đã lưu', async ({ page }) => {
  const fixture = await seedAttempt({ questionCount: 2 });
  try {
    await loginAsUsername(page, fixture.studentUsername);
    await page.goto(`/attempts/${fixture.attemptId}`);

    const option = correctOption(page);
    const label = await option.getAttribute('aria-label');
    await option.click();
    await expect(page.getByRole('status', { name: 'Trạng thái lưu' })).toContainText('Đã lưu');

    await page.reload();

    await expect(page.getByRole('radio', { name: label ?? /-A$/ })).toBeChecked();
  } finally {
    await fixture.cleanup();
  }
});

test('đáp án chọn ngoại tuyến được đẩy lên khi có mạng lại', async ({ page }) => {
  test.setTimeout(90_000);
  const fixture = await seedAttempt({ questionCount: 2 });
  const context = page.context();
  const attemptId = fixture.attemptId;
  const attemptQuestionId = fixture.attemptQuestionIds[0];
  if (!attemptId || !attemptQuestionId) throw new Error('Thiếu dữ liệu fixture');
  try {
    await loginAsUsername(page, fixture.studentUsername);
    await page.goto(`/attempts/${attemptId}`);
    await page.evaluate(() => navigator.serviceWorker.ready);
    // Nạp lại sau khi service worker kích hoạt để tài liệu chắc chắn được kiểm soát.
    await page.reload();
    await expect
      .poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)))
      .toBe(true);

    await context.setOffline(true);
    await correctOption(page).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Không có kết nối' })).toBeVisible();

    await page.reload();
    await expect(
      page.getByRole('heading', { name: 'Đang làm bài khi mất mạng', exact: false }),
    ).toBeVisible();
    await expect(correctOption(page)).toBeChecked();
    const pendingOptionId = await correctOption(page).getAttribute('value');
    if (!pendingOptionId) throw new Error('Không đọc được id đáp án đang chờ');

    // Trang offline tự gọi location.reload() khi nhận sự kiện online, nên không bấm
    // nút để tránh đua giữa click và điều hướng.
    await context.setOffline(false);
    const saveStatus = page.getByRole('status', { name: 'Trạng thái lưu' });
    const appVisible = await saveStatus
      .waitFor({ state: 'visible', timeout: 15_000 })
      .then(() => true)
      .catch(() => false);
    if (!appVisible) {
      await page.evaluate(() => location.reload());
      await expect(saveStatus).toBeVisible({ timeout: 15_000 });
    }
    await expect(saveStatus).toContainText('Đã lưu');
    await expect(correctOption(page)).toBeChecked();

    // K4: đáp án phải thật sự nằm trong PostgreSQL, không chỉ hiện trên màn hình.
    await expect
      .poll(() => readSavedOptions(attemptId, attemptQuestionId), { timeout: 30_000 })
      .toEqual([pendingOptionId]);
  } finally {
    await context.setOffline(false).catch(() => undefined);
    await fixture.cleanup();
  }
});

test('hết giờ thì chuyển sang trang kết quả', async ({ page }) => {
  // Máy E2E chạy song song có thể chậm hơn đồng hồ thật; 40 giây chờ URL bên dưới
  // cần timeout của cả test rộng hơn 30 giây mặc định.
  test.setTimeout(60_000);
  const fixture = await seedAttempt({ questionCount: 2, expiresInSeconds: 6 });
  try {
    await loginAsUsername(page, fixture.studentUsername);
    await page.goto(`/attempts/${fixture.attemptId}`);

    await expect(page).toHaveURL(new RegExp(`/attempts/${fixture.attemptId}/result$`), {
      timeout: 40_000,
    });
    await expect(page.getByText('Quá hạn · Điểm đã có')).toBeVisible();
  } finally {
    await fixture.cleanup();
  }
});
