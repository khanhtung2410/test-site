import { expect, test } from '@playwright/test';
import { expireAttempt, hideExam, readAttemptRow, seedAttempt } from './helpers/attempt-fixture';
import { loginAsUsername } from './helpers/auth';
import { readQueuedAnswers } from './helpers/offline-queue';

test('hai tab nộp cùng lúc: một bản ghi điểm và cùng kết quả', async ({ page, context }) => {
  test.setTimeout(90_000);
  const fixture = await seedAttempt({ questionCount: 2, answeredCount: 2 });
  const attemptId = fixture.attemptId;
  if (!attemptId) throw new Error('Thiếu attemptId');
  const second = await context.newPage();
  try {
    await loginAsUsername(page, fixture.studentUsername);
    await page.goto(`/attempts/${attemptId}`);
    await second.goto(`/attempts/${attemptId}`);

    const submitFirst = page.getByRole('button', { name: 'Nộp bài' }).first();
    const submitSecond = second.getByRole('button', { name: 'Nộp bài' }).first();
    await expect(submitFirst).toBeVisible();
    await expect(submitSecond).toBeVisible();

    await submitFirst.click();
    await submitSecond.click();
    const dialogFirst = page.getByRole('dialog');
    const dialogSecond = second.getByRole('dialog');
    await expect(dialogFirst).toBeVisible();
    await expect(dialogSecond).toBeVisible();

    await Promise.all([
      dialogFirst.getByRole('button', { name: 'Nộp bài' }).click(),
      dialogSecond.getByRole('button', { name: 'Nộp bài' }).click(),
    ]);

    const resultUrl = new RegExp(`/attempts/${attemptId}/result$`);
    await expect(page).toHaveURL(resultUrl, { timeout: 20_000 });
    await expect(second).toHaveURL(resultUrl, { timeout: 20_000 });
    await expect(page.getByText('10/10')).toBeVisible();
    await expect(second.getByText('10/10')).toBeVisible();

    const row = await readAttemptRow(attemptId);
    expect(row).toMatchObject({
      status: 'SUBMITTED',
      score: 10,
      attemptCount: 1,
      answerCount: 2,
    });
    expect(row?.submittedAt).not.toBeNull();
  } finally {
    await second.close();
    await fixture.cleanup();
  }
});

test('đề bị ẩn giữa lượt: vào thẳng URL lượt đang làm nhận 404', async ({ page }) => {
  test.setTimeout(60_000);
  const fixture = await seedAttempt({ questionCount: 2, hiddenFromStudents: true });
  if (!fixture.attemptId) throw new Error('Thiếu attemptId');
  try {
    await loginAsUsername(page, fixture.studentUsername);
    await page.goto(`/attempts/${fixture.attemptId}`);
    await expect(page.getByRole('heading', { name: 'Không tìm thấy trang' })).toBeVisible();
    const clock = await page.request.get(`/api/attempts/${fixture.attemptId}/clock`);
    expect(clock.status()).toBe(404);
  } finally {
    await fixture.cleanup();
  }
});

test('đề bị ẩn giữa lượt: đồng bộ /clock nhận 404, rời sang /exams và hiện thông báo', async ({
  page,
}) => {
  test.setTimeout(60_000);
  const fixture = await seedAttempt({ questionCount: 2 });
  if (!fixture.attemptId) throw new Error('Thiếu attemptId');
  try {
    await loginAsUsername(page, fixture.studentUsername);
    await page.goto(`/attempts/${fixture.attemptId}`);
    await expect(page.getByRole('radio', { name: /-A$/ })).toBeVisible();

    await hideExam(fixture.examId);
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));

    await expect(page).toHaveURL(/\/exams$/, { timeout: 20_000 });
    await expect(
      page.getByRole('alert').filter({ hasText: 'Lượt làm này không còn khả dụng' }),
    ).toBeVisible();
    await expect(page.getByRole('radio', { name: /-A$/ })).toHaveCount(0);
    const clock = await page.request.get(`/api/attempts/${fixture.attemptId}/clock`);
    expect(clock.status()).toBe(404);
  } finally {
    await fixture.cleanup();
  }
});

test('đề bị ẩn giữa lượt: nộp ngay về /exams kèm thông báo trước chu kỳ clock 30 giây', async ({
  page,
}) => {
  test.setTimeout(60_000);
  const fixture = await seedAttempt({ questionCount: 2 });
  if (!fixture.attemptId) throw new Error('Thiếu attemptId');
  try {
    await loginAsUsername(page, fixture.studentUsername);
    const initialClock = page.waitForResponse((response) =>
      response.url().includes(`/api/attempts/${fixture.attemptId}/clock`),
    );
    await page.goto(`/attempts/${fixture.attemptId}`);
    await expect(page.getByRole('radio', { name: /-A$/ })).toBeVisible();
    expect((await initialClock).status()).toBe(200);

    await hideExam(fixture.examId);
    const clockRequests: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes(`/api/attempts/${fixture.attemptId}/clock`)) {
        clockRequests.push(request.url());
      }
    });

    await page.getByRole('button', { name: 'Nộp bài' }).first().click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Nộp bài' }).click();

    // Chu kỳ clock là 30 giây; timeout 15 giây và không có request /clock nào
    // sau khi ẩn đề chứng minh chuyển trang đến từ lỗi Server Action thật.
    await expect(page).toHaveURL(/\/exams$/, { timeout: 15_000 });
    expect(clockRequests).toEqual([]);
    await expect(
      page.getByRole('alert').filter({ hasText: 'Lượt làm này không còn khả dụng' }),
    ).toHaveText(
      'Lượt làm này không còn khả dụng hoặc phiên đăng nhập đã kết thúc. Vui lòng đăng nhập lại để tiếp tục.',
    );
    const row = await readAttemptRow(fixture.attemptId);
    expect(row).toMatchObject({ status: 'IN_PROGRESS', score: null, submittedAt: null });
  } finally {
    await fixture.cleanup();
  }
});

test('đáp án ngoại tuyến sau hết giờ không được tính và UI báo rõ', async ({ page }) => {
  test.setTimeout(90_000);
  const fixture = await seedAttempt({ questionCount: 2 });
  const attemptId = fixture.attemptId;
  if (!attemptId) throw new Error('Thiếu attemptId');
  const context = page.context();
  try {
    await loginAsUsername(page, fixture.studentUsername);
    await page.goto(`/attempts/${attemptId}`);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await expect
      .poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)))
      .toBe(true);

    await context.setOffline(true);
    await page.getByRole('radio', { name: /-A$/ }).click();
    const alert = page.getByRole('alert').filter({ hasText: 'Không có kết nối.' });
    await expect(alert).toContainText('1 câu chưa lưu trước khi hết giờ sẽ không được tính.');
    await expect(page.getByRole('button', { name: 'Nộp bài' }).first()).toBeDisabled();

    // Banner "mất kết nối" hiện ngay, trước khi giao dịch IndexedDB hoàn tất.
    // Chờ hàng đợi ghi xong rồi mới đẩy giờ về quá khứ và bật mạng lại; nếu
    // không, lần đẩy hàng đợi lúc online có thể thấy hàng đợi rỗng và bỏ qua
    // thông báo "chưa lưu" (đua đã fail CI).
    const pendingOptionId = await page.getByRole('radio', { name: /-A$/ }).getAttribute('value');
    if (!pendingOptionId) throw new Error('Không đọc được id đáp án đang chờ');
    await expect
      .poll(async () =>
        (await readQueuedAnswers(page, attemptId)).some((answer) =>
          answer.optionIds.includes(pendingOptionId),
        ),
      )
      .toBe(true);

    await expireAttempt(attemptId);
    await context.setOffline(false);

    const terminal = page.getByRole('alertdialog');
    await expect(terminal).toContainText('1 câu chưa lưu trước khi hết giờ không được tính.', {
      timeout: 20_000,
    });
    const row = await readAttemptRow(attemptId);
    expect(row).toMatchObject({ status: 'EXPIRED', score: 0, answerCount: 0 });

    await page.getByRole('button', { name: 'Xem kết quả' }).click();
    await expect(page).toHaveURL(new RegExp(`/attempts/${attemptId}/result$`));
    await expect(page.getByText('Quá hạn · Điểm đã có')).toBeVisible();
    await expect(page.getByText('0/10')).toBeVisible();
  } finally {
    await context.setOffline(false).catch(() => undefined);
    await fixture.cleanup();
  }
});

test('luot da nop tren de bi an: mo URL luot cam sang trang ket qua', async ({ page }) => {
  test.setTimeout(60_000);
  const fixture = await seedAttempt({
    questionCount: 2,
    status: 'SUBMITTED',
    answeredCount: 2,
    hiddenFromStudents: true,
  });
  if (!fixture.attemptId) throw new Error('Thiếu attemptId');
  try {
    await loginAsUsername(page, fixture.studentUsername);
    await page.goto(`/attempts/${fixture.attemptId}`);
    await expect(page).toHaveURL(new RegExp(`/attempts/${fixture.attemptId}/result$`));
    await expect(page.getByText('10/10')).toBeVisible();
  } finally {
    await fixture.cleanup();
  }
});

/**
 * E2E test: Nộp bài khi đề vừa bị ẩn trong DB.
 *
 * Mục đích: Chứng minh Server Action trả về lỗi đúng dạng (chưa phải NEXT_HTTP_ERROR_FALLBACK;
 * 404) khi attempt đang IN_PROGRESS và exam bị hiddenFromStudents=true.
 *
 * Quy trình:
 * 1. Mở attempt làm bài (chưa nộp)
 * 2. ẩn đề qua DB (hiddenFromStudents = true)
 * 3. Bấm nút "Nộp bài" ngay
 * 4. Kiểm tra: chuyển về /exams kèm alert thông báo
 * 5. Kiểm tra: chưa có request /clock (xảy ra trước chu kỳ 30s)
 */
test('nộp bài khi đề bị ẩn: chuyển về /exams kèm alert trước chu kỳ clock 30s', async ({
  page,
}) => {
  test.setTimeout(60_000);
  const fixture = await seedAttempt({ questionCount: 2 });
  if (!fixture.attemptId) throw new Error('Thiếu attemptId');
  try {
    await loginAsUsername(page, fixture.studentUsername);

    // Bước 1: Vào attempt page, chờ clock response ban đầu
    const initialClock = page.waitForResponse((response) =>
      response.url().includes(`/api/attempts/${fixture.attemptId}/clock`),
    );
    await page.goto(`/attempts/${fixture.attemptId}`);
    await expect(page.getByRole('radio', { name: /-A$/ })).toBeVisible();
    expect((await initialClock).status()).toBe(200);

    // Bước 2: ẩn đề trong DB
    await hideExam(fixture.examId);

    // Bước 3:Theo dõi các request /clock sau khi ẩn
    const clockRequests: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes(`/api/attempts/${fixture.attemptId}/clock`)) {
        clockRequests.push(request.url());
      }
    });

    // Bước 4: Bấm nút Nộp bài
    await page.getByRole('button', { name: 'Nộp bài' }).first().click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Nộp bài' }).click();

    // Bước 5: Chuyển về /exams trong 15 giây (trước khi clock 30s hết)
    // Và không có request /clock nào (chứng minh lỗi đến từ Server Action)
    await expect(page).toHaveURL(/\/exams$/, { timeout: 15_000 });
    expect(clockRequests).toEqual([]);
    await expect(
      page.getByRole('alert').filter({ hasText: 'Lượt làm này không còn khả dụng' }),
    ).toHaveText(
      'Lượt làm này không còn khả dụng hoặc phiên đăng nhập đã kết thúc. Vui lòng đăng nhập lại để tiếp tục.',
    );

    // Bước 6: Trạng thái attempt vẫn IN_PROGRESS (chưa được submit thành công)
    const row = await readAttemptRow(fixture.attemptId);
    expect(row).toMatchObject({ status: 'IN_PROGRESS', score: null, submittedAt: null });
  } finally {
    await fixture.cleanup();
  }
});
