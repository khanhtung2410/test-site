import { describe, expect, it } from 'vitest';
import { shuffle } from './shuffle';

describe('shuffle', () => {
  const values = Array.from({ length: 12 }, (_, index) => `value-${index}`);

  it('returns a stable order for the same seed and salt', () => {
    expect(shuffle(values, '0123456789abcdef0123456789abcdef', 'questions')).toEqual(
      shuffle(values, '0123456789abcdef0123456789abcdef', 'questions'),
    );
  });

  it('changes the order for different attempt seeds without losing values', () => {
    const first = shuffle(values, '0123456789abcdef0123456789abcdef', 'questions');
    const second = shuffle(values, 'fedcba9876543210fedcba9876543210', 'questions');

    expect(first).not.toEqual(second);
    expect(first).toHaveLength(values.length);
    expect([...first].sort()).toEqual([...values].sort());
    expect([...second].sort()).toEqual([...values].sort());
  });

  it('does not mutate the input array', () => {
    const original = [...values];

    shuffle(values, '0123456789abcdef0123456789abcdef', 'options:question-1');

    expect(values).toEqual(original);
  });

  it('đổi salt thì đổi thứ tự', () => {
    expect(shuffle(values, '0123456789abcdef0123456789abcdef', 'questions')).not.toEqual(
      shuffle(values, '0123456789abcdef0123456789abcdef', 'options:q-1'),
    );
  });

  it('giữ nguyên mảng rỗng và một phần tử', () => {
    expect(shuffle([], 'seed', 'salt')).toEqual([]);
    expect(shuffle(['only'], 'seed', 'salt')).toEqual(['only']);
  });

  it('giữ nguyên thứ tự đã chốt cho seed và salt cố định (K6)', () => {
    // Golden value: đổi mảng này là đổi thứ tự của các attempt đang làm dở.
    expect(
      shuffle(['a', 'b', 'c', 'd', 'e'], '0123456789abcdef0123456789abcdef', 'questions'),
    ).toEqual(['c', 'e', 'd', 'b', 'a']);
  });
});
