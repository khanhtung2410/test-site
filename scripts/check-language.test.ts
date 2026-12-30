import { describe, expect, it } from 'vitest';
import { findDisallowedLetters, findDisallowedQuestionMarks } from './check-language.mjs';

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

describe('findDisallowedQuestionMarks', () => {
  it('bắt ? thay chữ trong từ (mojibake)', () => {
    const q = '?';
    expect(findDisallowedQuestionMarks('c' + q + 'u')).toEqual([q]);
    expect(findDisallowedQuestionMarks('Ch' + q + 'n')).toEqual([q]);
    expect(findDisallowedQuestionMarks('Ch' + q + 'n c' + q + 'c')).toEqual([q, q]);
    expect(findDisallowedQuestionMarks(q + 'n')).toEqual([q]);
    expect(findDisallowedQuestionMarks(q + q + 'p')).toEqual([q, q]);
    const original = 'Ch' + q + 'n c' + q + 'c ' + q + q + 'p ' + q + 'n ' + q + q + 'ng';
    expect(findDisallowedQuestionMarks(original)).toHaveLength(7);
  });
  it('bắt mojibake dính dấu câu hoặc dấu gạch chéo trong văn xuôi', () => {
    const q = '?';
    expect(findDisallowedQuestionMarks('t' + q + 'o/' + q + q + 'i')).toHaveLength(3);
    expect(findDisallowedQuestionMarks('c' + q + 'nh:')).toEqual([q]);
    expect(findDisallowedQuestionMarks('**L' + q + 'i:**')).toEqual([q]);
  });
  it('bỏ qua ? ở cuối câu, trước dấu cách, trong code', () => {
    const q = '?';
    expect(findDisallowedQuestionMarks('khỏe?')).toEqual([]);
    expect(findDisallowedQuestionMarks('"khỏe?"')).toEqual([]);
    expect(findDisallowedQuestionMarks('khỏe?' + 'Tôi')).toEqual([]);
    expect(findDisallowedQuestionMarks('tr? chosen')).toEqual([]);
    expect(findDisallowedQuestionMarks('a ? b : c')).toEqual([]);
    expect(findDisallowedQuestionMarks('a' + '?' + 'b:c')).toEqual([]);
    expect(findDisallowedQuestionMarks('a ?? b')).toEqual([]);
    expect(findDisallowedQuestionMarks('a?.b')).toEqual([]);
  });
  it('bỏ qua ? trong URL hoặc query string, nhưng vẫn bắt mojibake khác trên cùng dòng', () => {
    const q = '?';
    expect(findDisallowedQuestionMarks('postgresql://host/db' + q + 'schema=public')).toEqual([]);
    expect(findDisallowedQuestionMarks('/teacher/exams' + q + 'mode=create')).toEqual([]);
    expect(findDisallowedQuestionMarks('docs/guide' + q + 'mode=create')).toEqual([]);
    expect(findDisallowedQuestionMarks(q + 'state=empty|error')).toEqual([]);
    expect(findDisallowedQuestionMarks('`' + q + 'state=offline`')).toEqual([]);
    expect(
      findDisallowedQuestionMarks('/teacher/exams' + q + 'mode=create và c' + q + 'u'),
    ).toEqual([q]);
  });
  it('bỏ qua nội dung trong khối code markdown, nhưng vẫn bắt ngoài khối', () => {
    const q = '?';
    const fence = '```';
    const block = fence + 'text\nCh' + q + 'n\n' + fence;
    expect(findDisallowedQuestionMarks(block)).toEqual([]);
    expect(findDisallowedQuestionMarks(block + '\n c' + q + 'u')).toEqual([q]);
    const nested = '````md\n```text\nCh' + q + 'n\n```\n````';
    expect(findDisallowedQuestionMarks(nested)).toEqual([]);
    expect(findDisallowedQuestionMarks('```text\nCh' + q + 'n')).toEqual([q]);
  });
});
