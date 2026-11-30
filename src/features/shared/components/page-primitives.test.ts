import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PageHeader } from '@/features/shared/components/PageHeader';
import { SectionCard } from '@/features/shared/components/SectionCard';
import { StatusBadge } from '@/features/shared/components/StatusBadge';

const headingClass = ['font-[family-name:var(--font-heading)]', 'uppercase', 'tracking-[0.08em]'];

describe('component dùng chung cho trang admin và giáo viên', () => {
  it('PageHeader xuất h1 có tiêu đề, mô tả và vùng actions', () => {
    const html = renderToStaticMarkup(
      createElement(PageHeader, {
        title: 'Quản lý người dùng',
        description: 'Tìm kiếm và phân quyền',
        actions: createElement('button', { type: 'button' }, 'Thêm người dùng'),
      }),
    );

    expect(html).toMatch(/<h1[^>]*>Quản lý người dùng<\/h1>/);
    for (const name of [...headingClass, 'text-2xl']) expect(html).toContain(name);
    expect(html).toContain('Tìm kiếm và phân quyền');
    expect(html).toContain('text-[var(--color-neutral-600)]');
    expect(html).toContain('Thêm người dùng');
  });

  it('PageHeader không bắt buộc description và actions', () => {
    const html = renderToStaticMarkup(createElement(PageHeader, { title: 'Đề thi' }));
    expect(html).toContain('Đề thi');
    expect(html).not.toContain('undefined');
  });

  it('SectionCard xuất section bo góc, h2 có tiêu đề, meta và nội dung', () => {
    const html = renderToStaticMarkup(
      // eslint-disable-next-line react/no-children-prop
      createElement(SectionCard, {
        title: 'Danh sách đề thi',
        meta: createElement('span', null, '12 đề'),
        children: createElement('p', null, 'Nội dung bảng'),
      }),
    );

    expect(html).toContain('<section');
    expect(html).toContain('rounded-lg');
    expect(html).toContain('border-[var(--color-border)]');
    expect(html).toMatch(/<h2[^>]*>Danh sách đề thi<\/h2>/);
    for (const name of [...headingClass, 'text-sm']) expect(html).toContain(name);
    expect(html).toContain('12 đề');
    expect(html).toContain('Nội dung bảng');
  });

  it('SectionCard không bắt buộc meta', () => {
    const html = renderToStaticMarkup(
      // eslint-disable-next-line react/no-children-prop
      createElement(SectionCard, {
        title: 'Ngân hàng câu hỏi',
        children: 'Nội dung',
      }),
    );
    expect(html).toContain('Ngân hàng câu hỏi');
    expect(html).not.toContain('undefined');
  });

  it('StatusBadge render pill có chữ và tone riêng cho từng trạng thái', () => {
    const tones = {
      success: 'var(--color-success)',
      warning: 'var(--color-warning)',
      danger: 'var(--color-error)',
      neutral: 'var(--color-neutral-900)',
    } as const;
    type Tone = keyof typeof tones;

    const htmlByTone = (Object.keys(tones) as Tone[]).map((tone) => {
      const html = renderToStaticMarkup(
        // eslint-disable-next-line react/no-children-prop
        createElement(StatusBadge, {
          tone,
          children: 'Đạt',
        }),
      );
      expect(html).toContain('rounded-full');
      expect(html).toContain('px-2');
      expect(html).toContain('py-1');
      expect(html).toContain('text-xs');
      expect(html).toContain(tones[tone]);
      expect(html).toMatch(/>Đạt<\/span>/);
      expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);
      return html;
    });

    expect(new Set(htmlByTone).size).toBe(4);
  });
});
