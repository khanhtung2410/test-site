import { type Page, type Request } from '@playwright/test';

type CapturedResponse = {
  url: string;
  status: number;
  contentType: string;
  headers: Record<string, string>;
  body: string;
};

export type ScanOptions = {
  /** Chỉ quét các phản hồi được ghi từ vị trí này. */
  since?: number;
  /** Bỏ qua DOM hiện tại khi chỉ muốn quét phản hồi mạng. */
  includeDocument?: boolean;
  /** Pattern cấm trên body, dùng cho trường hợp chỉ cấm một giá trị (ví dụ `correctCount` khác null). */
  forbiddenPatterns?: RegExp[];
};

export type Capture = {
  scan(page: Page, label: string, forbidden: string[], options?: ScanOptions): Promise<void>;
  settle(): Promise<void>;
  count(): number;
  skippedPrefetchUrls(): string[];
  expectCaptured(label: string, pattern: RegExp, since?: number): Promise<void>;
  expectCapturedBody(label: string, text: string, since?: number): Promise<void>;
};

/**
 * Asset nhị phân (font, ảnh, media) không thể chứa marker dạng text và body của chúng
 * thường không đọc được sau khi điều hướng, nên chỉ ghi URL + header để quét.
 * Mọi surface text (HTML, RSC `text/x-component`, JSON, JS, CSS) vẫn đọc body đầy đủ.
 */
const BINARY_CONTENT_TYPE =
  /^(?:font\/|image\/(?!svg)|audio\/|video\/|application\/(?:octet-stream|wasm|zip|pdf|vnd\.))/;

/** Asset build bất biến, tải lại cùng URL cho đúng bytes đã phục vụ. */
function isImmutableStaticAsset(url: string, method: string): boolean {
  if (method !== 'GET') return false;
  try {
    return new URL(url).pathname.startsWith('/_next/static/');
  } catch {
    return false;
  }
}

/**
 * Header của request gốc (RSC, Next-Router-*) để tải lại đúng loại phản hồi
 * (payload RSC text/x-component) thay vì HTML của document.
 */
async function originalRequestHeaders(request: Request): Promise<Record<string, string>> {
  try {
    return await request.allHeaders();
  } catch {
    return {};
  }
}

/**
 * Ghi lại mọi phản hồi mạng của trang (kể cả luồng RSC text/x-component) để quét rò rỉ đáp án (K1).
 * Trả về handle riêng cho từng trang để không lẫn trạng thái giữa các test.
 */
export function installCapture(page: Page): Capture {
  const captured: CapturedResponse[] = [];
  const pending = new Set<Promise<void>>();
  const failures: string[] = [];
  // Theo dõi theo từng request, không theo URL: cùng URL được tải lại (request mới)
  // phải được quét bình thường nếu route.fetch() của request đó thất bại.
  const bufferedPrefetchRequests = new WeakSet<Request>();
  const skippedPrefetchUrls = new Set<string>();

  // Prefetch RSC (`?_rsc=`) thường xuyên bị điều hướng kế tiếp hủy trước khi
  // Playwright kịp đọc body. Chặn riêng các request GET này, đọc body ngay trong
  // route rồi trả lại nguyên response để không mất surface nào.
  void page.route(/[?&]_rsc=/, async (route) => {
    if (route.request().method() !== 'GET') {
      await route.continue();
      return;
    }
    try {
      const response = await route.fetch();
      const headers = response.headers();
      const body = await response.text();
      bufferedPrefetchRequests.add(route.request());
      captured.push({
        url: response.url(),
        status: response.status(),
        contentType: headers['content-type'] ?? '',
        headers,
        body,
      });
      await route.fulfill({ response, body });
    } catch {
      await route.continue().catch(() => {});
    }
  });

  page.on('response', (response) => {
    if (bufferedPrefetchRequests.has(response.request())) {
      // Đúng request prefetch RSC đã được route bắt trước; bỏ qua để không ghi trùng.
      skippedPrefetchUrls.add(response.url());
      return;
    }
    const task = (async () => {
      const status = response.status();
      const headers = response.headers();
      const contentType = headers['content-type'] ?? '';
      if (
        status === 204 ||
        status === 304 ||
        (status >= 300 && status < 400) ||
        BINARY_CONTENT_TYPE.test(contentType.toLowerCase())
      ) {
        captured.push({
          url: response.url(),
          status,
          contentType,
          headers,
          body: '',
        });
        return;
      }
      try {
        captured.push({
          url: response.url(),
          status,
          contentType,
          headers,
          body: await response.text(),
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        const request = response.request();
        // Chỉ GET có thể tải lại bằng request gốc (cần header RSC / Next-Router-*),
        // và chỉ với các danh mục bị mất body do navigation race, request bị hủy,
        // hoặc asset tĩnh `/_next/static/*`. Surface ngoài các danh mục này bắt buộc
        // phải được quét, nên ghi vào failures thay vì bỏ qua.
        const canRetry =
          request.method() === 'GET' &&
          (/No resource with given identifier found|Response body is not available|Target closed/i.test(
            message,
          ) ||
            Boolean(request.failure()) ||
            isImmutableStaticAsset(response.url(), request.method()));
        if (!canRetry) {
          failures.push(`${response.url()}: ${message}`);
          return;
        }
        try {
          // Tải lại bằng header của request gốc (RSC, Next-Router-*) để nhận đúng
          // loại payload (RSC text/x-component) thay vì HTML của document.
          const retry = await page.request.get(response.url(), {
            headers: await originalRequestHeaders(request),
          });
          if (!retry.ok()) {
            throw new Error(`retry failed with status ${retry.status()}`);
          }
          const body = await retry.text();
          captured.push({
            url: response.url(),
            status,
            contentType,
            headers,
            body,
          });
          return;
        } catch {
          // Không đọc được body sau khi tải lại bằng request gốc: phải ghi vào
          // failures để scan() làm test đỏ, không bỏ qua surface.
          failures.push(`${response.url()}: ${message}`);
        }
      }
    })();
    pending.add(task);
    void task.finally(() => pending.delete(task));
  });

  async function settle(): Promise<void> {
    while (pending.size > 0) {
      await Promise.allSettled([...pending]);
    }
  }

  async function expectCaptured(label: string, pattern: RegExp, since = 0): Promise<void> {
    await settle();
    if (!captured.slice(since).some((item) => pattern.test(item.url))) {
      const urls = captured.slice(since).map((item) => `${item.status} ${item.url}`);
      throw new Error(
        `${label} :: không thấy phản hồi khớp ${pattern} sau mốc ${since} (tổng ${captured.length})\n${urls.join('\n')}`,
      );
    }
  }

  /**
   * Positive control: khẳng định đã bắt được payload chứa chuỗi đặc trưng của màn cần kiểm.
   * Dùng khi payload đi kèm response của Server Action (URL không đổi) thay vì một request riêng.
   */
  async function expectCapturedBody(label: string, text: string, since = 0): Promise<void> {
    await settle();
    if (!captured.slice(since).some((item) => item.body.includes(text))) {
      const urls = captured
        .slice(since)
        .map((item) => `${item.status} ${item.url} len=${item.body.length}`);
      throw new Error(
        `${label} :: không phản hồi nào sau mốc ${since} chứa ${JSON.stringify(text)} (tổng ${captured.length})\n${urls.join('\n')}`,
      );
    }
  }

  async function scan(
    target: Page,
    label: string,
    forbidden: string[],
    options: ScanOptions = {},
  ): Promise<void> {
    await settle();
    if (failures.length > 0) {
      throw new Error(
        `${label} :: không đọc được body của ${failures.length} phản hồi: ${failures.join('; ')}`,
      );
    }
    const surfaces = [
      ...(options.includeDocument === false
        ? []
        : [
            {
              url: 'document',
              status: 200,
              contentType: 'text/html',
              headers: {} as Record<string, string>,
              body: await target.content(),
            },
          ]),
      ...captured.slice(options.since ?? 0),
    ];
    for (const item of surfaces) {
      const metadata = `${item.url}\n${JSON.stringify(item.headers)}`;
      for (const marker of forbidden) {
        if (item.body.includes(marker) || metadata.includes(marker)) {
          throw new Error(
            `${label} :: ${item.url} :: ${item.status} :: chứa marker cấm ${JSON.stringify(marker)}\n${item.body.slice(0, 300)}`,
          );
        }
      }
      for (const pattern of options.forbiddenPatterns ?? []) {
        if (pattern.test(item.body)) {
          throw new Error(
            `${label} :: ${item.url} :: ${item.status} :: khớp pattern cấm ${pattern}\n${item.body.slice(0, 300)}`,
          );
        }
      }
    }
  }

  return {
    scan,
    settle,
    count: () => captured.length,
    skippedPrefetchUrls: () => [...skippedPrefetchUrls].sort(),
    expectCaptured,
    expectCapturedBody,
  };
}
