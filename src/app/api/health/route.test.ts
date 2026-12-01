import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/server', () => ({ connection: vi.fn().mockResolvedValue(undefined) }));
vi.mock('server-only', () => ({}));
vi.mock('@prisma/adapter-pg', () => ({ PrismaPg: class PrismaPg {} }));
vi.mock('@/generated/prisma/client', () => ({ PrismaClient: class PrismaClient {} }));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('GET /api/health', () => {
  it('returns 503 when DATABASE_URL is missing without failing at import time', async () => {
    vi.stubEnv('DATABASE_URL', '');
    const logError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const { GET } = await import('./route');
    const response = await GET();

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toEqual({ status: 'error', db: 'down' });
    expect(logError).toHaveBeenCalledWith('Health check database failure:', 'Error');
  });
});
