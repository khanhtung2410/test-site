import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { Prisma } from '@/generated/prisma/client';
import { runSerializable } from '@/features/attempts/lib/attempt-service';

function conflict(): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError('TransactionWriteConflict', {
    code: 'P2034',
    clientVersion: 'test',
  });
}

function adapterConflict(): Error {
  const error = new Error('TransactionWriteConflict');
  error.name = 'DriverAdapterError';
  (error as Error & { cause?: unknown }).cause = {
    originalCode: '40001',
    kind: 'TransactionWriteConflict',
  };
  return error;
}

function wrappedAdapterConflict(): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError('Invalid `prisma.$queryRaw()` invocation', {
    code: 'P2010',
    clientVersion: 'test',
    meta: {
      driverAdapterError: {
        name: 'DriverAdapterError',
        cause: {
          originalCode: '40001',
          originalMessage: 'could not serialize access due to concurrent update',
          kind: 'TransactionWriteConflict',
        },
      },
    },
  });
}

describe('runSerializable', () => {
  it('thử lại khi PostgreSQL trả P2034 rồi trả kết quả', async () => {
    let calls = 0;

    const result = await runSerializable(async () => {
      calls += 1;
      if (calls < 3) throw conflict();
      return 'ok';
    });

    expect(result).toBe('ok');
    expect(calls).toBe(3);
  });

  it('thử lại khi driver adapter trả 40001 rồi trả kết quả', async () => {
    let calls = 0;

    const result = await runSerializable(async () => {
      calls += 1;
      if (calls < 2) throw adapterConflict();
      return 'ok';
    });

    expect(result).toBe('ok');
    expect(calls).toBe(2);
  });

  it('thử lại khi Prisma bọc driver adapter 40001 trong P2010', async () => {
    let calls = 0;

    const result = await runSerializable(async () => {
      calls += 1;
      if (calls < 2) throw wrappedAdapterConflict();
      return 'ok';
    });

    expect(result).toBe('ok');
    expect(calls).toBe(2);
  });

  it('không thử lại lỗi khác P2034', async () => {
    let calls = 0;

    await expect(
      runSerializable(async () => {
        calls += 1;
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    expect(calls).toBe(1);
  });

  it('dừng sau số lần thử tối đa', async () => {
    let calls = 0;

    await expect(
      runSerializable(async () => {
        calls += 1;
        throw conflict();
      }),
    ).rejects.toMatchObject({ code: 'P2034' });
    expect(calls).toBe(5);
  });
});
