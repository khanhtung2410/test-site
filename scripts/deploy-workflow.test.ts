import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Doc workflow duoi dang text de khong phu thuoc goi parse YAML.
const workflow = readFileSync('.github/workflows/deploy.yml', 'utf8').replace(/\r\n/g, '\n');

function jobBlock(name: string): string {
  const marker = `\n  ${name}:\n`;
  const start = workflow.indexOf(marker);
  if (start === -1) throw new Error(`Khong thay job ${name} trong deploy.yml`);
  const after = workflow.slice(start + marker.length);
  const next = after.match(/\n  [A-Za-z][\w-]*:\n/);
  return next?.index === undefined ? after : after.slice(0, next.index);
}

describe('deploy.yml', () => {
  it('job phu thuoc mot job co the bi skip phai dung always()', () => {
    for (const name of ['bootstrap-admin', 'deploy']) {
      expect(jobBlock(name)).toMatch(/always\(\)/);
    }
  });

  it('khong chay bootstrap hoac deploy khi workflow bi huy', () => {
    for (const name of ['bootstrap-admin', 'deploy']) {
      expect(jobBlock(name)).toMatch(/!cancelled\(\)/);
    }
  });

  it('rollback chi chay khi deploy thanh cong va chinh buoc smoke fail', () => {
    const block = jobBlock('deploy');
    expect(block).toContain("steps.vercel.outcome == 'success'");
    expect(block).toContain("steps.smoke.outcome == 'failure'");
  });

  it('artifact smoke co ca chuoi doan buoc mo man lam bai', () => {
    const block = jobBlock('deploy');
    expect(block).toContain('.smoke/attempt-failure.json');
    expect(block).toContain('.smoke/attempt-failure.png');
  });

  it('migrate-check fail-closed va khong dung || true', () => {
    const block = jobBlock('migrate-check');
    expect(block).toContain('npx tsx scripts/migrate-status.ts');
    expect(block).not.toMatch(/migrate status[^\n]*\|\| true/);
  });
});
