import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(process.cwd());
const css = readFileSync(resolve(root, 'src/app/globals.css'), 'utf8');
const layout = readFileSync(resolve(root, 'src/app/layout.tsx'), 'utf8');

const aliases = [
  '--color-primary',
  '--color-primary-hover',
  '--color-primary-soft',
  '--color-secondary',
  '--color-accent',
  '--color-success',
  '--color-error',
  '--color-warning',
  '--color-background',
  '--color-surface',
  '--color-border',
  '--color-neutral-0',
  '--color-neutral-50',
  '--color-neutral-200',
  '--color-neutral-600',
  '--color-neutral-900',
] as const;

const expectedValues: Record<string, string> = {
  '--color-primary': '#7c3aed',
  '--color-primary-hover': '#6d28d9',
  '--color-primary-soft': '#f5f3ff',
  '--color-secondary': '#8b5cf6',
  '--color-accent': '#059669',
  '--color-success': '#047857',
  '--color-error': '#dc2626',
  '--color-warning': '#b45309',
  '--color-background': '#faf5ff',
  '--color-surface': '#ffffff',
  '--color-border': '#efe7fc',
  '--color-neutral-0': '#ffffff',
  '--color-neutral-50': '#faf5ff',
  '--color-neutral-200': '#efe7fc',
  '--color-neutral-600': '#475569',
  '--color-neutral-900': '#0f172a',
};

function declarationValue(name: string): string | undefined {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`(?:^|[\\s;{])${escaped}\\s*:\\s*([^;]+);`).exec(css);
  return match?.[1]?.replace(/\s+/g, ' ').trim();
}

function resolvedValue(name: string): string | undefined {
  const seen = new Set<string>();
  let current = name;
  while (!seen.has(current)) {
    seen.add(current);
    const value = declarationValue(current);
    if (value === undefined) return undefined;
    const reference = /^var\(\s*(--[a-z0-9-]+)\s*\)$/.exec(value);
    if (reference === null) return value;
    current = reference[1];
  }
  return undefined;
}

describe('token font dùng chung', () => {
  it('khai báo font heading/body với fallback hệ thống', () => {
    expect(css).toContain('--font-heading:');
    expect(css).toContain('--font-body:');
    expect(declarationValue('--font-heading')).toBe(
      "var(--font-lexend), 'Lexend', system-ui, -apple-system, 'Segoe UI', sans-serif",
    );
    expect(declarationValue('--font-body')).toBe(
      "var(--font-source-sans), 'Source Sans 3', system-ui, -apple-system, 'Segoe UI', sans-serif",
    );
  });

  it('self-host font qua next/font/google, không còn Google Fonts @import', () => {
    expect(css).not.toContain('fonts.googleapis.com');
    expect(layout).toContain("from 'next/font/google'");
    expect(layout).toContain('Lexend(');
    expect(layout).toContain('Source_Sans_3(');
    expect(layout).toContain("variable: '--font-lexend'");
    expect(layout).toContain("variable: '--font-source-sans'");
    expect(layout).toContain("display: 'optional'");
  });

  it('body dùng font body, heading/nav/button dùng font heading', () => {
    expect(css).toMatch(/body\s*\{[^}]*font-family:\s*var\(--font-body\)/);
    expect(css).toMatch(
      /h1,\s*h2,\s*h3,\s*h4,\s*h5,\s*h6,\s*nav,\s*button\s*\{[^}]*font-family:\s*var\(--font-heading\)/,
    );
  });

  it('quy tắc font toàn cục nằm trong @layer base để utility có thể ghi đè', () => {
    const start = css.indexOf('@layer base');
    expect(start).toBeGreaterThanOrEqual(0);
    const block = css.slice(start);
    expect(block).toContain('font-family: var(--font-body);');
    expect(block).toContain('font-family: var(--font-heading);');
  });

  it('component admin dùng token heading thay vì font-mono', () => {
    for (const file of ['AppShell.tsx', 'PageHeader.tsx', 'SectionCard.tsx']) {
      const content = readFileSync(resolve(root, 'src/features/shared/components', file), 'utf8');
      expect(content, file).not.toContain('font-mono');
      expect(content, file).toContain('var(--font-heading)');
    }
  });
});

describe('token CSS dùng chung', () => {
  it('giữ lại mọi alias --color-* hiện có', () => {
    for (const alias of aliases) {
      expect(css).toContain(`${alias}:`);
    }
  });

  it('ánh xạ alias tới đúng giá trị palette mới', () => {
    for (const [alias, expected] of Object.entries(expectedValues)) {
      expect(resolvedValue(alias), alias).toBe(expected);
    }
  });

  it('chỉ khai báo hex trong lớp --raw-*', () => {
    const offenders = css
      .split(/\r?\n/)
      .filter((line) => /#[0-9a-fA-F]{3,8}/.test(line))
      .filter((line) => !/--raw-[a-z0-9-]+\s*:\s*#[0-9a-fA-F]{3,8}/.test(line));
    expect(offenders).toEqual([]);
  });

  it('không chứa màu hex trong file .tsx', () => {
    const src = resolve(root, 'src');
    const tsxFiles = readdirSync(src, { recursive: true, encoding: 'utf8' })
      .filter((entry) => entry.endsWith('.tsx'))
      .map((entry) => resolve(src, entry));
    const withHex = tsxFiles.filter((file) => /#[0-9a-fA-F]{3,8}/.test(readFileSync(file, 'utf8')));
    expect(withHex).toEqual([]);
  });
});
