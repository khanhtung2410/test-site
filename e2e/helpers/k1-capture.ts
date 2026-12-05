import { type Page } from '@playwright/test';

type CapturedResponse = {
  url: string;
  status: number;
  contentType: string;
  body: string;
};

export type ScanOptions = {
  /** Chỉ quét các phản hồi được ghi từ vị trí này (dùng sau khi rời màn làm bài). */
  since?: number;
  /** Bỏ qua DOM hiện tại khi chỉ muốn quét phản hồi mạng. */
  includeDocument?: boolean;
};

const captured: CapturedResponse[] = [];
const pending = new Set<Promise<void>>();

/**
 * Ghi lại mọi phản hồi mạng của trang (kể cả luồng RSC text/x-component) để quét rò rỉ đáp án (K1).
 * Gọi một lần trước khi bắt đầu luồng làm bài; collector không lọc theo content-type.
 */
export function installCapture(page: Page): void {
  captured.length = 0;
  pending.clear();
  page.on('response', (response) => {
    const task = (async () => {
      try {
        captured.push({
          url: response.url(),
          status: response.status(),
          contentType: response.headers()['content-type'] ?? '',
          body: await response.text(),
        });
      } catch {
        return;
      }
    })();
    pending.add(task);
    void task.finally(() => pending.delete(task));
  });
}

/**
 * Ghi lại phản hồi từ trang khác (ví dụ APIRequestContext) cùng định dạng.
 */
export function recordResponse(
  url: string,
  status: number,
  contentType: string,
  body: string,
): void {
  captured.push({ url, status, contentType, body });
}

export function capturedResponses(): CapturedResponse[] {
  return [...captured];
}

/** Số phản hồi đã ghi; dùng làm mốc `since` cho giai đoạn sau. */
export function capturedCount(): number {
  return captured.length;
}

/** Chờ mọi body đang đọc xong để `scan` không bỏ sót phản hồi đến muộn. */
export async function settleCapture(): Promise<void> {
  while (pending.size > 0) {
    await Promise.allSettled([...pending]);
  }
}

/**
 * Quét nội dung trang và các phản hồi đã ghi lại: không được chứa bất kỳ marker nào.
 * Mỗi khẳng định kèm tên giai đoạn, URL và mã trạng thái để lỗi đọc được ngay.
 */
export async function scan(
  page: Page,
  label: string,
  forbidden: string[],
  options: ScanOptions = {},
): Promise<void> {
  await settleCapture();
  const surfaces = [
    ...(options.includeDocument === false
      ? []
      : [{ url: 'document', status: 200, contentType: 'text/html', body: await page.content() }]),
    ...capturedResponses().slice(options.since ?? 0),
  ];
  for (const item of surfaces) {
    for (const marker of forbidden) {
      if (item.body.includes(marker)) {
        throw new Error(
          `${label} :: ${item.url} :: ${item.status} :: chứa marker cấm ${JSON.stringify(marker)}\n${item.body.slice(0, 300)}`,
        );
      }
    }
  }
}
