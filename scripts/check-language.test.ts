import { describe, expect, it } from 'vitest';
import { findDisallowedLetters } from './check-language.mjs';

const han = String.fromCodePoint(0x4e2d);
const cyrillic = String.fromCodePoint(0x416);
const mojibakeOfD = String.fromCodePoint(0xc4);

describe('findDisallowedLetters', () => {
  it('chấp nhận tiếng Việt có dấu và ASCII', () => {
    expect(findDisallowedLetters('Đề thi trắc nghiệm 2026')).toEqual([]);
  });
  it('bắt chữ Hán và chữ Cyrillic', () => {
    expect(findDisallowedLetters(`Đề ${han}`)).toEqual([han]);
    expect(findDisallowedLetters(`Đề ${cyrillic}`)).toEqual([cyrillic]);
  });
  it('bắt mojibake nhưng cho qua chữ có dấu hợp lệ', () => {
    expect(findDisallowedLetters(`Đề ${mojibakeOfD}`)).toEqual([mojibakeOfD]);
    expect(
      findDisallowedLetters(`Đề ${String.fromCodePoint(0xc3)}${String.fromCodePoint(0xa9)}`),
    ).toEqual([]);
  });
  it('trả theo thứ tự xuất hiện và không trùng', () => {
    expect(findDisallowedLetters(`${han} ${cyrillic} ${han}`)).toEqual([han, cyrillic]);
  });
});
