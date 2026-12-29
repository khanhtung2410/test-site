import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { seedAttempt } from './helpers/attempt-fixture';
import { loginAsTeacherUsername } from './helpers/auth';

test('giáo viên xem thống kê từng câu sau khi học viên nộp bài', async ({ page }) => {
  test.setTimeout(90_000);
  const fixture = await seedAttempt({
    questionCount: 2,
    answeredCount: 1,
    status: 'SUBMITTED',
    score: 5,
  });
  try {
    await loginAsTeacherUsername(page, fixture.teacherUsername);
    await page.goto('/teacher/exams');
    await page
      .locator(`a[href="/teacher/exams/${fixture.examId}/results"]:visible`)
      .first()
      .click();

    await expect(
      page.getByRole('heading', { name: 'Kết quả làm bài: ' + fixture.examTitle }),
    ).toBeVisible();
    // Row đầu tiên là header, row thứ 2 chứa dữ liệu học viên
    await expect(page.getByRole('row').nth(1)).toBeVisible({ timeout: 5000 });

    const axe = await new AxeBuilder({ page }).analyze();
    expect(axe.violations).toEqual([]);

    await page.setViewportSize({ width: 360, height: 740 });
    // Kiểm tra không cuộn ngang trên viewport 360px
    const { scrollWidth, clientWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
  } finally {
    await fixture.cleanup();
  }
});
