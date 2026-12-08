import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Đọc workflow dưới dạng text để không phụ thuộc gói parse YAML (repo không khai báo
// `yaml` hay `js-yaml` trong package.json). Mục đích: chặn tái phát lỗi job bị skip
// im lặng khi job phía trước bị skip.
const workflow = readFileSync('.github/workflows/deploy.yml', 'utf8').replace(/\r\n/g, '\n');

function jobBlock(name: string): string {
  const marker = `\n  ${name}:\n`;
  const start = workflow.indexOf(marker);
  if (start === -1) throw new Error(`Không thấy job ${name} trong deploy.yml`);
  const after = workflow.slice(start + marker.length);
  const next = after.match(/\n  [A-Za-z][\w-]*:\n/);
  return next?.index === undefined ? after : after.slice(0, next.index);
}

describe('deploy.yml', () => {
  it('job phụ thuộc một job có thể bị skip phải dùng always()', () => {
    // `migrate` bị skip khi không có migration pending, và GitHub skip mọi job
    // `needs` nó dù điều kiện `if` đúng — trừ khi có `always()`.
    for (const name of ['bootstrap-admin', 'deploy']) {
      expect(jobBlock(name)).toMatch(/always\(\)/);
    }
  });

  it('không chạy bootstrap hoặc deploy khi workflow bị huỷ', () => {
    for (const name of ['bootstrap-admin', 'deploy']) {
      expect(jobBlock(name)).toMatch(/!cancelled\(\)/);
    }
  });

  it('rollback chỉ chạy khi deploy thành công và chính bước smoke fail', () => {
    const block = jobBlock('deploy');
    expect(block).toContain("steps.vercel.outcome == 'success'");
    expect(block).toContain("steps.smoke.outcome == 'failure'");
  });

  it('artifact smoke có cả chẩn đoán bước mở màn làm bài', () => {
    const block = jobBlock('deploy');
    expect(block).toContain('.smoke/attempt-failure.json');
    expect(block).toContain('.smoke/attempt-failure.png');
  });
});
