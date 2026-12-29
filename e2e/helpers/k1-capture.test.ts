/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it } from 'vitest';
import { installCapture } from './k1-capture';

type TextLike = () => Promise<string>;

interface FakeRequestLike {
  method: () => string;
  failure: () => unknown;
  allHeaders: () => Promise<Record<string, string>>;
}

interface FakeResponseLike {
  url: () => string;
  status: () => number;
  headers: () => Record<string, string>;
  request: () => FakeRequestLike;
  text: TextLike;
}

interface FakeRouteLike {
  request: () => { method: () => string };
  fetch: () => Promise<FakeResponseLike>;
  fulfill: (options: { response: FakeResponseLike; body: string }) => Promise<void>;
}

function createFakeResponse(params: {
  url: string;
  method?: string;
  failed?: boolean;
  allHeaders?: Record<string, string>;
  status?: number;
  contentType?: string;
  text: TextLike;
}): FakeResponseLike {
  return {
    url: () => params.url,
    status: () => params.status ?? 200,
    headers: () => ({ 'content-type': params.contentType ?? 'text/x-component' }),
    request: () => ({
      method: () => params.method ?? 'GET',
      failure: () => (params.failed ? new Error('net::ERR_FAILED') : null),
      allHeaders: async () => params.allHeaders ?? {},
    }),
    text: params.text,
  };
}

function createFakeRoute(url: string, body: string): FakeRouteLike {
  const response = createFakeResponse({ url, text: async () => body });
  return {
    request: () => ({ method: () => 'GET' }),
    fetch: async () => response,
    fulfill: async () => {},
  };
}

function createFakePage() {
  const responseListeners: Array<(response: FakeResponseLike) => void> = [];
  const routeHandlers: Array<(route: FakeRouteLike) => Promise<void> | void> = [];
  const requestGetCalls: Array<{ url: string; options?: { headers?: Record<string, string> } }> =
    [];
  let requestGetResult: { ok: () => boolean; status: () => number; text: () => Promise<string> } = {
    ok: () => true,
    status: () => 200,
    text: async () => 'retried-body',
  };

  const page: any = {
    route: (_pattern: unknown, handler: (route: FakeRouteLike) => Promise<void> | void) => {
      routeHandlers.push(handler);
    },
    on: (event: string, listener: (response: FakeResponseLike) => void) => {
      if (event === 'response') responseListeners.push(listener);
    },
    request: {
      get: (url: string, options?: { headers?: Record<string, string> }) => {
        requestGetCalls.push({ url, options });
        return Promise.resolve(requestGetResult);
      },
    },
  };
  return {
    page,
    responseListeners,
    routeHandlers,
    requestGetCalls,
    setRequestGetResult(result: typeof requestGetResult) {
      requestGetResult = result;
    },
  };
}

describe('k1-capture', () => {
  it('tải lại bằng header của request gốc (RSC, Next-Router-*)', async () => {
    const fake = createFakePage();
    const capture = installCapture(fake.page);
    const originalHeaders = { RSC: '1', 'Next-Router-State-Tree': 'x' };
    const response = createFakeResponse({
      url: 'http://localhost/exams?foo=1',
      method: 'GET',
      allHeaders: originalHeaders,
      text: () => Promise.reject(new Error('Target closed')),
    });
    fake.responseListeners[0](response);
    await capture.settle();
    expect(fake.requestGetCalls).toHaveLength(1);
    expect(fake.requestGetCalls[0].options?.headers).toEqual(originalHeaders);
    await capture.expectCapturedBody('test', 'retried-body');
  });

  it('nếu tải lại thất bại thì ghi vào failures', async () => {
    const fake = createFakePage();
    fake.setRequestGetResult({ ok: () => false, status: () => 500, text: async () => '' });
    const capture = installCapture(fake.page);
    const response = createFakeResponse({
      url: 'http://localhost/exams?foo=1',
      method: 'GET',
      text: () => Promise.reject(new Error('Target closed')),
    });
    fake.responseListeners[0](response);
    await capture.settle();
    await expect(
      capture.scan(fake.page as any, 'test', [], { includeDocument: false }),
    ).rejects.toThrow(/không đọc được body của 1 phản hồi/);
  });

  it('surface GET không thuộc danh mục tải lại → ghi vào failures', async () => {
    const fake = createFakePage();
    const capture = installCapture(fake.page);
    const response = createFakeResponse({
      url: 'http://localhost/exams?foo=1',
      method: 'GET',
      text: () => Promise.reject(new Error('boom')),
    });
    fake.responseListeners[0](response);
    await capture.settle();
    await expect(
      capture.scan(fake.page as any, 'test', [], { includeDocument: false }),
    ).rejects.toThrow(/không đọc được body của 1 phản hồi/);
  });

  it('báo số lượng prefetch bị bỏ qua', async () => {
    const fake = createFakePage();
    const capture = installCapture(fake.page);
    await fake.routeHandlers[0](createFakeRoute('http://localhost/page?_rsc=1', 'RSC-PAYLOAD'));
    const response = createFakeResponse({
      url: 'http://localhost/page?_rsc=1',
      text: async () => 'IGNORED',
    });
    fake.responseListeners[0](response);
    await capture.settle();
    expect(capture.skippedPrefetchUrls()).toContain('http://localhost/page?_rsc=1');
    expect(capture.count()).toBe(1);
  });
});
