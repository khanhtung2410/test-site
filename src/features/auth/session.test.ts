import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { SAMPLE_AUTH_SECRET, getAuthSecretBytes } from './session';

describe('session auth secret', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('rejects missing secret', () => {
    vi.stubEnv('AUTH_SECRET', '');
    vi.stubEnv('NODE_ENV', 'test');
    expect(() => getAuthSecretBytes()).toThrow(/AUTH_SECRET/);
  });

  it('rejects short secret', () => {
    vi.stubEnv('AUTH_SECRET', 'short-secret');
    vi.stubEnv('NODE_ENV', 'test');
    expect(() => getAuthSecretBytes()).toThrow(/AUTH_SECRET/);
  });

  it('rejects sample secret in production', () => {
    vi.stubEnv('AUTH_SECRET', SAMPLE_AUTH_SECRET);
    vi.stubEnv('NODE_ENV', 'production');
    expect(() => getAuthSecretBytes()).toThrow(/AUTH_SECRET/);
  });

  it('allows sample secret outside production', () => {
    vi.stubEnv('AUTH_SECRET', SAMPLE_AUTH_SECRET);
    vi.stubEnv('NODE_ENV', 'development');
    expect(() => getAuthSecretBytes()).not.toThrow();
  });

  it('allows random production secret with enough bytes', () => {
    vi.stubEnv('AUTH_SECRET', 'a'.repeat(32));
    vi.stubEnv('NODE_ENV', 'production');
    expect(() => getAuthSecretBytes()).not.toThrow();
  });
});
