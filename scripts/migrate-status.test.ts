import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const fixture = (name: string) =>
  readFileSync(`scripts/__fixtures__/migrate-status/prisma-7.10.1/${name}`, 'utf8');

const upToDate = fixture('uptodate.txt');
const pending = fixture('pending.txt');
const unreachable = fixture('unreachable.txt');
const driftMismatch = fixture('drift-mismatch.txt');

describe('classifyMigrateStatus', () => {
  it('reports up-to-date only for clean output and exit code 0', async () => {
    const { classifyMigrateStatus } = await import('./migrate-status');
    expect(classifyMigrateStatus(upToDate, 0)).toBe('up-to-date');
  });

  it('reports pending for real Prisma pending output', async () => {
    const { classifyMigrateStatus } = await import('./migrate-status');
    expect(classifyMigrateStatus(pending, 1)).toBe('pending');
  });

  it('fails closed for unreachable database', async () => {
    const { classifyMigrateStatus } = await import('./migrate-status');
    expect(() => classifyMigrateStatus(unreachable, 1)).toThrow(/migration status unknown/i);
  });

  it('fails closed for drift/mismatch output', async () => {
    const { classifyMigrateStatus } = await import('./migrate-status');
    expect(() => classifyMigrateStatus(driftMismatch, 1)).toThrow(/migration status unknown/i);
  });

  it('fails closed for empty output', async () => {
    const { classifyMigrateStatus } = await import('./migrate-status');
    expect(() => classifyMigrateStatus('', 0)).toThrow(/migration status unknown/i);
  });

  it('fails closed when exit code conflicts with output', async () => {
    const { classifyMigrateStatus } = await import('./migrate-status');
    expect(() => classifyMigrateStatus(upToDate, 1)).toThrow(/migration status unknown/i);
    expect(() => classifyMigrateStatus(pending, 0)).toThrow(/migration status unknown/i);
  });

  it('fails closed for unknown "Following migration" output', async () => {
    const { classifyMigrateStatus } = await import('./migrate-status');
    expect(() => classifyMigrateStatus('Following migration have exploded\n2026_x\n', 1)).toThrow(
      /migration status unknown/i,
    );
  });

  it('fails closed for failed-migration wording', async () => {
    const { classifyMigrateStatus } = await import('./migrate-status');
    expect(() =>
      classifyMigrateStatus('Following migration have failed:\n20261299999999_broken\n', 1),
    ).toThrow(/migration status unknown/i);
  });

  it('fails closed when failed and pending markers both appear', async () => {
    const { classifyMigrateStatus } = await import('./migrate-status');
    expect(() =>
      classifyMigrateStatus(
        'Following migration have failed:\n2026_a\nFollowing migrations have not yet been applied:\n2026_b\n',
        1,
      ),
    ).toThrow(/migration status unknown/i);
  });
});
