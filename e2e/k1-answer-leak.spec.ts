import { expect, test, type Page } from '@playwright/test';
import { expireAttempt, seedAttempt } from './helpers/attempt-fixture';
import { loginAsUsername } from './helpers/auth';
import { installCapture } from './helpers/k1-capture';

const correctOption = (page: Page) => page.getByRole('radio', { name: /-A$/ });
const wrongOption = (page: Page) => page.getByRole('radio', { name: /-B$/ });

// Trường chỉ được phép xuất hiện khi kết quả đã mở; `correctCount: null` là hợp lệ
// trên trang kết quả bị khóa nên chỉ cấm giá trị khác null.
const LOCKED_RESULT_PATTERNS = [/"correctCount":\s*(?!null)/];

type ProbeResult = { status: number; body: string };

async function probe(page: Page, path: string, init: RequestInit): Promise<ProbeResult> {
  return page.evaluate(
    async ([url, initJson]) => {
      const response = await fetch(url, JSON.parse(initJson) as RequestInit);
      return { status: response.status, body: await response.text() };
    },
    [path, JSON.stringify(init)] as [string, string],
  );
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
      await radios.nth(index).evaluate((element) => {
        const span = element.parentElement?.querySelector('span');
        return span?.textContent ?? '';
      })
    ).trim();
    if (id === null || label === '') throw new Error('Không đọc được radio đáp án đúng');
    ids.push(id);
    labels.push(label);
  }
  return { ids, labels };
}

/** Đi qua từng câu để lấy đủ marker của mọi câu, không chỉ câu đang hiển thị. */
async function readAllCorrectMarkers(page: Page): Promise<{ ids: string[]; labels: string[] }> {
  const ids: string[] = [];
  const labels: string[] = [];
  for (;;) {
    const markers = await readCorrectMarkers(page);
    ids.push(...markers.ids);
    labels.push(...markers.labels);
    const next = page.getByRole('button', { name: 'Câu sau' });
    if (await next.isDisabled()) break;
    await next.click();
  }
  return { ids, labels };
}

function baseMarkers(optionIds: string[]): string[] {
  return [
    'isCorrect',
    'correctOptionId',
    'correctAnswer',
    'awardedPoints',
    'sourceOptionId',
    '"correct":',
    '"awarded":',
    ...optionIds,
  ];
}

test('đề còn mở: không marker đáp án trong HTML, RSC và mọi phản hồi', async ({ page }) => {
  test.setTimeout(120_000);
  const fixture = await seedAttempt({ questionCount: 2, withAttempt: false });
  const capture = installCapture(page);

  try {
    await loginAsUsername(page, fixture.studentUsername);
    const card = page.getByRole('article').filter({ hasText: fixture.examTitle });
    // Payload của màn làm bài đi kèm response Server Action của nút "Làm bài"
    // (URL vẫn là /exams), nên positive control dựa vào nội dung, không dựa vào URL.
    await capture.settle();
    const beforeStart = capture.count();
    await card.getByRole('button', { name: 'Làm bài' }).click();
    await expect(page).toHaveURL(/\/attempts\/[^/]+$/, { timeout: 45_000 });
    // URL đổi trước khi payload RSC của màn làm bài về xong, nên chờ câu hỏi render
    // rồi mới khẳng định positive control: đã bắt được payload chứa id attempt.
    await expect(page.getByRole('radio', { name: /-A$/ }).first()).toBeVisible({ timeout: 30_000 });
    const attemptId = page.url().match(/\/attempts\/([^/]+)$/)?.[1];
    if (!attemptId) throw new Error('Không đọc được attemptId từ URL');
    // Marker ASCII: id attempt chỉ có trong payload của chính lượt làm này.
    await capture.expectCapturedBody('attempt-payload', attemptId, beforeStart);

    const correct = await readAllCorrectMarkers(page);
    expect(correct.ids.length).toBe(fixture.questionIds.length);
    const everywhere = baseMarkers(fixture.optionIdsByQuestion.flat());
    const outsideAttempt = [...correct.ids, ...correct.labels];

    // Chọn đáp án sai ("-B") cho câu đang hiển thị: đáp án của học viên trong DTO
    // không chứa id đáp án đúng nên mọi lần xuất hiện phía đúng là rò rỉ thật.
    const wrongRadios = wrongOption(page);
    const wrongCount = await wrongRadios.count();
    for (let index = 0; index < wrongCount; index++) {
      await wrongRadios.nth(index).click();
      await expect(page.getByRole('status', { name: 'Trạng thái lưu' })).toContainText('Đã lưu');
    }
    await capture.scan(page, 'attempt-open', everywhere);

    async function probeSurface(
      label: string,
      path: string,
      init: RequestInit,
      expectedStatus: number,
    ): Promise<ProbeResult> {
      await capture.settle();
      const since = capture.count();
      const result = await probe(page, path, init);
      expect(result.status).toBe(expectedStatus);
      await capture.expectCaptured(`${label}-response`, new RegExp(path), since);
      await capture.scan(page, label, [...everywhere, ...outsideAttempt], {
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
          clientId: 'e2e-unknown-client',
        }),
      },
      404,
    );

    // Nộp bài khi đề vẫn còn mở (allowReview = false, closesAt ở tương lai):
    // kết quả phải bị khóa, không có đáp án đúng.
    await capture.settle();
    const beforeSubmit = capture.count();
    await page.getByRole('button', { name: 'Nộp bài' }).first().click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Nộp bài' }).click();
    await expect(page).toHaveURL(/\/attempts\/[^/]+\/result$/, { timeout: 20_000 });
    await expect(page.getByRole('heading', { name: 'Điểm có ngay, đáp án chờ mở' })).toBeVisible();
    await capture.expectCaptured(
      'result-document',
      /\/attempts\/[^/?#]+\/result(?:[?#]|$)/,
      beforeSubmit,
    );

    // Điều hướng sang result là client-side nên DOM còn giữ RSC của màn làm bài;
    // reload để có document kết quả sạch và quét chính DOM đó.
    await capture.settle();
    const beforeReload = capture.count();
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Điểm có ngay, đáp án chờ mở' })).toBeVisible();
    await capture.expectCaptured(
      'result-reload',
      /\/attempts\/[^/?#]+\/result(?:[?#]|$)/,
      beforeReload,
    );
    await capture.scan(page, 'result-locked', [...everywhere, ...outsideAttempt], {
      since: beforeReload,
      forbiddenPatterns: LOCKED_RESULT_PATTERNS,
    });

    await capture.settle();
    const beforeResults = capture.count();
    await page.goto('/results');
    await capture.expectCaptured('results-document', /\/results(?:[?#]|$)/, beforeResults);
    await capture.scan(page, 'results-list', [...everywhere, ...outsideAttempt], {
      since: beforeResults,
      forbiddenPatterns: LOCKED_RESULT_PATTERNS,
    });
  } finally {
    await fixture.cleanup();
  }
});

test('hết giờ: không marker đáp án trong phản hồi hết hạn', async ({ page, context }) => {
  test.setTimeout(90_000);
  const fixture = await seedAttempt({ questionCount: 2 });

  // Trang đăng nhập tự prefetch RSC của /exams, /results; điều hướng trang đó đi sẽ
  // làm Playwright mất body đang bay. Mở trang riêng cho lượt làm bài để các prefetch
  // của trang đăng nhập không bị hủy và capture chỉ chứa surface của lượt này.
  await loginAsUsername(page, fixture.studentUsername);
  const attemptPage = await context.newPage();
  const capture = installCapture(attemptPage);

  try {
    if (!fixture.attemptId) throw new Error('Fixture không có attemptId');
    const attemptId = fixture.attemptId;
    const attemptPattern = new RegExp(`/attempts/${attemptId}(?:[?#]|$)`);
    const resultPattern = new RegExp(`/attempts/${attemptId}/result(?:[?#]|$)`);

    await attemptPage.goto(`/attempts/${attemptId}`);
    await expect(attemptPage.getByRole('radio', { name: /-A$/ })).toBeVisible({
      timeout: 20_000,
    });
    await capture.settle();
    await capture.expectCaptured('attempt-document', attemptPattern, 0);

    const everywhere = baseMarkers(fixture.optionIdsByQuestion.flat());
    const outsideAttempt = [
      ...fixture.correctAttemptOptionIds,
      ...fixture.questionIds.map((_, index) => `Đáp án ${index + 1}-A`),
    ];

    // Màn làm bài phải render mọi option; chỉ quét payload của chính màn này với
    // marker "mọi nơi", không áp marker "ngoài màn làm bài" cho nó.
    await capture.scan(attemptPage, 'attempt-document', everywhere, {
      includeDocument: false,
      since: 0,
    });

    // Rút ngắn thời gian ở DB: server vẫn tự chốt EXPIRED khi trang kết quả đọc
    // `expiresAt` đã qua (K2). Cách này bỏ được cửa sổ chờ thật 10 giây vốn flaky
    // khi cả bộ E2E chạy song song, mà vẫn đi qua đúng nhánh hết hạn của server.
    await expireAttempt(attemptId);

    // Mở trang kết quả ở tab riêng: điều hướng trang làm bài đi sẽ hủy body của
    // request clock đang bay. Giữ tab làm bài nguyên vẹn để mọi response của nó
    // vẫn đọc được, tab kết quả có capture riêng.
    const resultPage = await context.newPage();
    const resultCapture = installCapture(resultPage);
    try {
      await resultPage.goto(`/attempts/${attemptId}/result`);
      await expect(
        resultPage.getByRole('heading', { name: 'Điểm có ngay, đáp án chờ mở' }),
      ).toBeVisible();
      await resultCapture.expectCaptured('result-expired-document', resultPattern, 0);
      await resultCapture.scan(resultPage, 'result-expired', [...everywhere, ...outsideAttempt], {
        since: 0,
        forbiddenPatterns: LOCKED_RESULT_PATTERNS,
      });

      async function probeSurface(
        label: string,
        path: string,
        init: RequestInit,
        expectedStatus: number,
      ): Promise<ProbeResult> {
        await capture.settle();
        const since = capture.count();
        const result = await probe(attemptPage, path, init);
        expect(result.status).toBe(expectedStatus);
        await capture.expectCaptured(`${label}-response`, new RegExp(path), since);
        await capture.scan(attemptPage, label, [...everywhere, ...outsideAttempt], {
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
            clientId: 'e2e-leak-client',
          }),
        },
        200,
      );
      expect(JSON.parse(answers.body).status).toBe('terminal');

      // Tải lại trang kết quả đã khóa để chắc rằng reload cũng không trả marker.
      await resultCapture.settle();
      const beforeReload = resultCapture.count();
      await resultPage.reload();
      await expect(
        resultPage.getByRole('heading', { name: 'Điểm có ngay, đáp án chờ mở' }),
      ).toBeVisible();
      await resultCapture.expectCaptured('result-reload', resultPattern, beforeReload);
      await resultCapture.scan(
        resultPage,
        'result-expired-reload',
        [...everywhere, ...outsideAttempt],
        {
          since: beforeReload,
          forbiddenPatterns: LOCKED_RESULT_PATTERNS,
        },
      );

      await resultCapture.settle();
      const beforeResults = resultCapture.count();
      await resultPage.goto('/results');
      await resultCapture.expectCaptured('results-document', /\/results(?:[?#]|$)/, beforeResults);
      await resultCapture.scan(resultPage, 'results-expired', [...everywhere, ...outsideAttempt], {
        since: beforeResults,
        forbiddenPatterns: LOCKED_RESULT_PATTERNS,
      });
    } finally {
      await resultPage.close();
    }
  } finally {
    await attemptPage.close();
    await fixture.cleanup();
  }
});
