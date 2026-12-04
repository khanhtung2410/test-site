import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { Prisma } from '@/generated/prisma/client';
import { toActionState } from './errors';

vi.mock('@/generated/prisma/client', () => ({
  Prisma: {
    PrismaClientKnownRequestError: class PrismaClientKnownRequestError extends Error {
      code: string;
      constructor(message: string, { code }: { code: string }) {
        super(message);
        this.code = code;
      }
    },
  },
}));

describe('toActionState', () => {
  it('maps ZodError to fieldErrors', () => {
    const parsed = z.object({ username: z.string().min(3) }).safeParse({ username: 'a' });
    const result = toActionState(parsed.error, { message: 'fallback' });
    expect(result.ok).toBe(false);
    expect(result.fieldErrors.username).toBeDefined();
  });

  it('maps Prisma P2002 to duplicate username message', () => {
    const error = new Prisma.PrismaClientKnownRequestError('dup', {
      code: 'P2002',
      clientVersion: '7.10.1',
    });
    const result = toActionState(error, { message: 'fallback' });
    expect(result.ok).toBe(false);
    expect(result.message).toBe('Tên đăng nhập đã được sử dụng.');
  });

  it('maps Prisma P2034 to concurrency message', () => {
    const error = new Prisma.PrismaClientKnownRequestError('conflict', {
      code: 'P2034',
      clientVersion: '7.10.1',
    });
    const result = toActionState(error, { message: 'fallback' });
    expect(result.ok).toBe(false);
    expect(result.message).toBe('Lỗi đồng thời, vui lòng thử lại.');
  });

  it('falls back for unknown errors', () => {
    const result = toActionState(new Error('boom'), { message: 'fallback' });
    expect(result.ok).toBe(false);
    expect(result.message).toBe('fallback');
  });
});
