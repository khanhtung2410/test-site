import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { seedAttempt } from './helpers/attempt-fixture';
import { loginAsTeacherUsername } from './helpers/auth';

async function expectNoHorizontalScroll(page: Page) {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
}

async function expectStat(card: Locator, label: string, value: string) {
  await expect(card.getByText(label, { exact: true }).locator('..').locator('dd')).toHaveText(
    value,
  );
}

test('giáo viên xem thống kê từng câu với số liệu thật', async ({ page }) => {
  test.setTimeout(120_000);
  const fixtureA = await seedAttempt({
    questionCount: 2,
    answeredCount: 1,
    status: 'SUBMITTED',
    score: 5,
    title: 'Đề thống kê A',
    // 17:30 UTC = 00:30 ngày hôm sau theo Asia/Ho_Chi_Minh (D-10).
    submittedAt: new Date('2026-12-30T17:30:00.000Z'),
  });
  const fixtureB = await seedAttempt({
    questionCount: 2,
    answeredCount: 2,
    answerOptionIndexes: [0, 1],
    status: 'SUBMITTED',
    score: 5,
    title: 'Đề thống kê B',
  });
  try {
    await loginAsTeacherUsername(page, fixtureA.teacherUsername);
    await page.goto('/teacher/exams');
    await page
      .locator(`a[href="/teacher/exams/${fixtureA.examId}/results"]:visible`)
      .first()
      .click();

    const stats = page.getByRole('region', { name: 'Thống kê từng câu' });
    await expect(
      page.getByRole('heading', { name: 'Kết quả làm bài: Đề thống kê A' }),
    ).toBeVisible();
    await expect(stats.getByText('1 lượt đã kết thúc')).toBeVisible();
    await expect(stats.getByText('1 đã nộp')).toBeVisible();

    // Cột "Nộp lúc" hiển thị giờ Việt Nam đã định dạng, không phải chuỗi ISO UTC.
    const resultRow = page.locator('tbody tr').filter({ hasText: 'Học viên E2E' });
    await expect(resultRow).toHaveCount(1);
    await expect(resultRow.locator('td').nth(3)).toHaveText(/^00:30 31\/12\/(?:20)?26$/);
    await expect(resultRow.locator('td').nth(3)).not.toContainText('2026-12-30T17:30');

    const q1 = stats.getByRole('article', { name: 'Thống kê câu 1' });
    await expect(q1.getByRole('heading', { name: /Câu 1: Câu hỏi E2E 1/ })).toBeVisible();
    await expectStat(q1, 'Đúng', '1/1');
    await expectStat(q1, 'Sai', '0');
    await expectStat(q1, 'Bỏ trống', '0');
    await expectStat(q1, 'Tỉ lệ đúng', '100%');

    const q2 = stats.getByRole('article', { name: 'Thống kê câu 2' });
    await expect(q2.getByRole('heading', { name: /Câu 2: Câu hỏi E2E 2/ })).toBeVisible();
    await expectStat(q2, 'Đúng', '0/1');
    await expectStat(q2, 'Sai', '0');
    await expectStat(q2, 'Bỏ trống', '1');
    await expectStat(q2, 'Tỉ lệ đúng', '0%');
    await expect(q2.getByText('Phương án sai nổi bật:').locator('..')).toHaveText(
      'Phương án sai nổi bật: Không có',
    );

    // Next.js 16 streams metadata sau nội dung trang động; chờ title được gắn
    // trước khi chạy axe để rule document-title không flake theo timing.
    await expect(page).toHaveTitle('Trắc nghiệm');
    const axe = await new AxeBuilder({ page }).analyze();
    expect(axe.violations).toEqual([]);

    await page.setViewportSize({ width: 360, height: 740 });
    await expectNoHorizontalScroll(page);

    // Đề khác có số liệu khác nhau (câu 2 sai thay vì bỏ trống)
    await loginAsTeacherUsername(page, fixtureB.teacherUsername);
    await page.goto(`/teacher/exams/${fixtureB.examId}/results`);
    const statsB = page.getByRole('region', { name: 'Thống kê từng câu' });
    await expect(
      page.getByRole('heading', { name: 'Kết quả làm bài: Đề thống kê B' }),
    ).toBeVisible();
    const q2b = statsB.getByRole('article', { name: 'Thống kê câu 2' });
    await expectStat(q2b, 'Đúng', '0/1');
    await expectStat(q2b, 'Sai', '1');
    await expectStat(q2b, 'Bỏ trống', '0');
    await expectStat(q2b, 'Tỉ lệ đúng', '0%');
    await expect(q2b.getByText('Phương án sai nổi bật:').locator('..')).toHaveText(
      'Phương án sai nổi bật: Đáp án 2-B (1 lượt, 100%)',
    );

    // Giáo viên khác không xem được kết quả đề của người khác
    await loginAsTeacherUsername(page, fixtureA.teacherUsername);
    await page.goto(`/teacher/exams/${fixtureB.examId}/results`);
    await expect(page.getByRole('heading', { name: 'Không tìm thấy trang' })).toBeVisible();
  } finally {
    await fixtureA.cleanup();
    await fixtureB.cleanup();
  }
});

test('giáo viên xem đề chưa có lượt kết thúc thấy trạng thái rỗng', async ({ page }) => {
  test.setTimeout(90_000);
  const fixture = await seedAttempt({
    questionCount: 1,
    withAttempt: false,
    title: 'Đề chưa có lượt',
  });
  try {
    await loginAsTeacherUsername(page, fixture.teacherUsername);
    await page.goto(`/teacher/exams/${fixture.examId}/results`);
    const stats = page.getByRole('region', { name: 'Thống kê từng câu' });
    await expect(
      page.getByRole('heading', { name: 'Kết quả làm bài: Đề chưa có lượt' }),
    ).toBeVisible();
    await expect(stats.getByText('Chưa có lượt làm đã kết thúc để thống kê.')).toBeVisible();
    await expect(page.locator('body')).not.toContainText('Câu hỏi E2E 1');
  } finally {
    await fixture.cleanup();
  }
});
