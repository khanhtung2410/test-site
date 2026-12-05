import { expect, test, type Page } from '@playwright/test';
import { seedAttempt } from './helpers/attempt-fixture';
import { loginAsUsername } from './helpers/auth';
import {
  capturedCount,
  installCapture,
  recordResponse,
  scan,
  settleCapture,
} from './helpers/k1-capture';

const correctOption = (page: Page) => page.getByRole('radio', { name: /-A$/ });
const wrongOption = (page: Page) => page.getByRole('radio', { name: /-B$/ });

type ProbeResult = { status: number; body: string };

async function probe(page: Page, path: string, init: RequestInit): Promise<ProbeResult> {
  const result = await page.evaluate(
    async ([url, initJson]) => {
      const response = await fetch(url, JSON.parse(initJson) as RequestInit);
      return { status: response.status, body: await response.text() };
    },
    [path, JSON.stringify(init)] as [string, string],
  );
  recordResponse(path, result.status, 'application/json', result.body);
  return result;
}

/**
 * Đọc id và nhãn của các đáp án đúng đang hiển thị. Màn làm bài phải render mọi
 * option (kể cả đáp án đúng) để học viên chọn, nên các id này chỉ bị cấm ở các
 * surface ngoài màn làm bài.
 */
async function readCorrectMarkers(page: Page): Promise<{ ids: string[]; labels: string[] }> {
  const radios = correctOption(page);
  const count = await radios.count();
  const ids: string[] = [];
  const labels: string[] = [];
  for (let index = 0; index < count; index++) {
    const id = await radios.nth(index).getAttribute('value');
    const label = (
      await radios.nth(index).evaluate((element) => element.parentElement?.textContent ?? '')
    ).trim();
    if (id === null || label === '') throw new Error('Không đọc được radio đáp án đúng');
    ids.push(id);
    labels.push(label);
  }
  return { ids, labels };
}

function baseMarkers(optionIds: string[]): string[] {
  return [
    'isCorrect',
    'correctOptionIds',
    'correctAnswer',
    'awardedPoints',
    'sourceOptionId',
    ...optionIds,
  ];
}

test('đề còn mở: không marker đáp án trong HTML, RSC và mọi phản hồi', async ({ page }) => {
  const fixture = await seedAttempt({ questionCount: 2, withAttempt: false });
  installCapture(page);

  try {
    await loginAsUsername(page, fixture.studentUsername);
    const card = page.getByRole('article').filter({ hasText: fixture.examTitle });
    await card.getByRole('button', { name: 'Làm bài' }).click();
    await expect(page).toHaveURL(/\/attempts\/[^/]+$/, { timeout: 20_000 });

    const attemptId = page.url().match(/\/attempts\/([^/]+)$/)?.[1];
    if (!attemptId) throw new Error('Không đọc được attemptId từ URL');

    const correct = await readCorrectMarkers(page);
    const everywhere = baseMarkers(fixture.optionIdsByQuestion.flat());
    const outsideAttempt = [...correct.ids, ...correct.labels];

    // Chọn đáp án sai ("-B") cho mọi câu đang hiển thị: đáp án của học viên trong
    // DTO không chứa id đáp án đúng nên mọi lần xuất hiện phía đúng là rò rỉ thật.
    const wrongRadios = wrongOption(page);
    const wrongCount = await wrongRadios.count();
    for (let index = 0; index < wrongCount; index++) {
      await wrongRadios.nth(index).click();
      await expect(page.getByRole('status', { name: 'Trạng thái lưu' })).toContainText('Đã lưu');
    }
    await scan(page, 'attempt-open', everywhere);

    async function probeSurface(
      label: string,
      path: string,
      init: RequestInit,
      expectedStatus: number,
    ): Promise<ProbeResult> {
      await settleCapture();
      const since = capturedCount();
      const result = await probe(page, path, init);
      expect(result.status).toBe(expectedStatus);
      await scan(page, label, [...everywhere, ...outsideAttempt], {
        includeDocument: false,
        since,
      });
      return result;
    }

    const clock = await probeSurface(
      'clock-open',
      `/api/attempts/${attemptId}/clock`,
      { method: 'GET' },
      200,
    );
    expect(JSON.parse(clock.body).status).toBe('IN_PROGRESS');

    await probeSurface(
      'answers-malformed',
      `/api/attempts/${attemptId}/answers`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{',
      },
      400,
    );

    await probeSurface(
      'clock-unknown',
      '/api/attempts/unknown-attempt/clock',
      { method: 'GET' },
      404,
    );

    await probeSurface(
      'answers-unknown',
      '/api/attempts/unknown-attempt/answers',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          questionId: 'unknown-question',
          optionIds: ['unknown-option'],
          clientSeq: 1,
        }),
      },
      404,
    );

    // Nộp bài khi đề vẫn còn mở (allowReview = false, closesAt ở tương lai):
    // kết quả phải bị khóa, không có đáp án đúng.
    await settleCapture();
    const beforeSubmit = capturedCount();
    await page.getByRole('button', { name: 'Nộp bài' }).first().click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Nộp bài' }).click();
    await expect(page).toHaveURL(/\/attempts\/[^/]+\/result$/, { timeout: 20_000 });
    await expect(page.getByRole('heading', { name: 'Điểm có ngay, đáp án chờ mở' })).toBeVisible();
    // Điều hướng sang result là client-side: DOM còn giữ RSC của màn làm bài (hợp lệ
    // trong lúc làm), nên chỉ quét các phản hồi mới phát sinh sau khi nộp.
    await scan(page, 'result-locked', [...everywhere, ...outsideAttempt], {
      includeDocument: false,
      since: beforeSubmit,
    });

    await page.goto('/results');
    await scan(page, 'results-list', [...everywhere, ...outsideAttempt], { since: beforeSubmit });
  } finally {
    await fixture.cleanup();
  }
});

test('hết giờ: không marker đáp án trong phản hồi hết hạn', async ({ page }) => {
  test.setTimeout(60_000);
  const fixture = await seedAttempt({ questionCount: 2, expiresInSeconds: 6 });
  installCapture(page);

  try {
    if (!fixture.attemptId) throw new Error('Fixture không có attemptId');
    const attemptId = fixture.attemptId;

    await loginAsUsername(page, fixture.studentUsername);
    await settleCapture();
    const beforeAttempt = capturedCount();
    await page.goto(`/attempts/${attemptId}`);
    await settleCapture();
    const beforeExpiry = capturedCount();

    const everywhere = baseMarkers(fixture.optionIdsByQuestion.flat());
    const outsideAttempt = [
      ...fixture.correctAttemptOptionIds,
      ...fixture.questionIds.map((_, index) => `Đáp án ${index + 1}-A`),
    ];

    // Màn làm bài phải render mọi option; chỉ quét phần payload của chính màn này
    // với marker "mọi nơi", không áp marker "ngoài màn làm bài" cho nó.
    await scan(page, 'attempt-document', everywhere, {
      includeDocument: false,
      since: beforeAttempt,
    });

    await expect(page).toHaveURL(/\/result$/, { timeout: 40_000 });
    await expect(page.getByRole('heading', { name: 'Điểm có ngay, đáp án chờ mở' })).toBeVisible();

    async function probeSurface(
      label: string,
      path: string,
      init: RequestInit,
      expectedStatus: number,
    ): Promise<ProbeResult> {
      await settleCapture();
      const since = capturedCount();
      const result = await probe(page, path, init);
      expect(result.status).toBe(expectedStatus);
      await scan(page, label, [...everywhere, ...outsideAttempt], {
        includeDocument: false,
        since,
      });
      return result;
    }

    const clock = await probeSurface(
      'clock-expired',
      `/api/attempts/${attemptId}/clock`,
      { method: 'GET' },
      200,
    );
    expect(JSON.parse(clock.body).status).toBe('EXPIRED');

    const answers = await probeSurface(
      'answers-expired',
      `/api/attempts/${attemptId}/answers`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          questionId: fixture.attemptQuestionIds[0],
          optionIds: [fixture.attemptOptionIdsByQuestion[0]?.[1]],
          clientSeq: 99,
        }),
      },
      200,
    );
    expect(JSON.parse(answers.body).status).toBe('terminal');

    // Điều hướng sang result là client-side: DOM còn giữ RSC của màn làm bài (hợp lệ
    // trong lúc làm), nên chỉ quét các phản hồi mới phát sinh sau khi hết giờ.
    await scan(page, 'result-expired', [...everywhere, ...outsideAttempt], {
      includeDocument: false,
      since: beforeExpiry,
    });

    await page.goto('/results');
    await scan(page, 'results-expired', [...everywhere, ...outsideAttempt], {
      since: beforeExpiry,
    });
  } finally {
    await fixture.cleanup();
  }
});
