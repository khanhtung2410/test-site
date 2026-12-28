import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

const defaultLimits = { maxBytes: 1_000_000, maxRows: 1000 };

afterEach(() => {
  vi.doUnmock('@/features/shared/validation');
  vi.resetModules();
});

describe('parseQuestionCsv dùng chung questionSchema', () => {
  it('mọi dòng được kiểm tra bằng questionSchema và giới hạn đổi theo schema', async () => {
    const safeParse = vi.fn();
    vi.resetModules();
    vi.doMock('@/features/shared/validation', async () => {
      const actual = await vi.importActual<typeof import('@/features/shared/validation')>(
        '@/features/shared/validation',
      );
      const mutated = actual.questionSchema.safeExtend({
        text: z.string().trim().min(1).max(5),
      });
      safeParse.mockImplementation((input: unknown) => mutated.safeParse(input));
      return { ...actual, questionSchema: { safeParse } };
    });

    const { parseQuestionCsv } = await import('./csv-import');
    const csv = Buffer.from(
      'noi_dung,dap_an_1,dap_an_2,dap_an_dung,diem,the\n' +
        '12345,A,B,1,2,toan|ly\n' +
        '123456,C,D,1,2,toan|ly\n',
      'utf8',
    );
    const result = parseQuestionCsv(csv, defaultLimits);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0].questionText).toBe('12345');
    expect(result.rowErrors.some((e) => e.lineNumber === 3 && e.column === 'noi_dung')).toBe(true);
    expect(safeParse).toHaveBeenCalledTimes(2);
    expect(safeParse.mock.calls[0]?.[0]).toMatchObject({
      text: '12345',
      type: 'SINGLE',
      points: '2',
      options: ['A', 'B'],
      correctIndexes: [0],
      tags: ['toan', 'ly'],
    });
  });
});
