import { afterEach, describe, expect, it, vi } from 'vitest';
import { resolveCsvImportLimits } from './csv-config';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('resolveCsvImportLimits', () => {
  it('cảnh báo tên biến và giá trị mặc định, không ghi giá trị env thô', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const limits = resolveCsvImportLimits({
      CSV_IMPORT_MAX_BYTES: 'secret-bytes-value',
      CSV_IMPORT_MAX_ROWS: 'secret-rows-value',
    });

    expect(limits).toEqual({ maxBytes: 512_000, maxRows: 100 });
    expect(warn).toHaveBeenCalledTimes(2);
    const messages = warn.mock.calls.map((args) => args.join(' ')).join('\n');
    expect(messages).toContain('CSV_IMPORT_MAX_BYTES');
    expect(messages).toContain('512000');
    expect(messages).toContain('CSV_IMPORT_MAX_ROWS');
    expect(messages).toContain('100');
    expect(messages).not.toContain('secret-bytes-value');
    expect(messages).not.toContain('secret-rows-value');
  });
});
