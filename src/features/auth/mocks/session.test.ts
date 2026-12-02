import { describe, expect, it } from 'vitest';
import { mockUser } from './session';

describe('mock session', () => {
  it('có shape học viên hợp lệ', () => {
    expect(mockUser).toEqual({ id: 'u-1', name: 'An', role: 'STUDENT' });
  });
});
