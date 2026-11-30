import { describe, expect, it } from 'vitest';
import * as ui from '@/features/shared/components/ui';

describe('module class dùng chung', () => {
  it('xuất đúng mười hằng, tất cả đều là chuỗi', () => {
    expect(Object.keys(ui)).toHaveLength(10);
    expect(Object.values(ui).every((value) => typeof value === 'string')).toBe(true);
  });

  it('không chứa màu hex', () => {
    expect(Object.values(ui).every((value) => !/#[0-9a-fA-F]{3,8}/.test(value))).toBe(true);
  });

  it('hai nút chính cùng dùng primary nhưng khác px', () => {
    expect(ui.primaryButton).toContain('var(--color-primary)');
    expect(ui.primaryButtonWide).toContain('var(--color-primary)');
    expect(ui.primaryButton.match(/px-\d+/)?.[0]).not.toBe(
      ui.primaryButtonWide.match(/px-\d+/)?.[0],
    );
  });

  it('nút phụ dùng viền neutral và nền primary-soft', () => {
    expect(ui.secondaryButton).toContain('var(--color-neutral-200)');
    expect(ui.secondaryButton).toContain('var(--color-primary-soft)');
  });

  it('ô bảng giữ nguyên p-2 text-sm', () => {
    expect(ui.cell).toBe('p-2 text-sm');
  });
});
