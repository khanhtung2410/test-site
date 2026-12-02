import { describe, expect, it } from 'vitest';
import { getMockUser, getMockUsers } from './users';

describe('user mocks', () => {
  it('trả 4 tài khoản và hỗ trợ trạng thái rỗng', () => {
    expect(getMockUsers()).toHaveLength(4);
    expect(getMockUsers('empty')).toEqual([]);
    expect(getMockUsers('error')).toEqual([]);
  });
  it('trả tài khoản khóa đúng', () => {
    expect(getMockUser('u-4')?.locked).toBe(true);
  });
});
