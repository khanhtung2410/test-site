import { describe, expect, it } from 'vitest';
import { parse as parseCsv } from 'csv-parse/sync';
import { isCsvFormula, serializeCsv, serializeCsvCell } from './csv-safety';

describe('csv safety', () => {
  it.each(['=CMD()', '+SUM(1)', '-1+1', '@evil', '  =CMD()'])(
    'nhận diện ô công thức %s',
    (value) => {
      expect(isCsvFormula(value)).toBe(true);
    },
  );

  it.each(['', 'abc', '123', 'toan', "'=CMD()"])('không coi %s là ô công thức', (value) => {
    expect(isCsvFormula(value)).toBe(false);
  });

  it('vô hiệu hóa ô công thức và quote theo RFC 4180', () => {
    expect(serializeCsvCell('=CMD()')).toBe("'=CMD()");
    expect(serializeCsvCell('=SUM(1,2)')).toBe('"\'=SUM(1,2)"');
    expect(serializeCsvCell('  -1')).toBe("'  -1");
    expect(serializeCsvCell('a,b')).toBe('"a,b"');
    expect(serializeCsvCell('say "hi"')).toBe('"say ""hi"""');
    expect(serializeCsvCell('a\nb')).toBe('"a\nb"');
  });

  it('serialize nhiều dòng và đọc lại được bằng csv-parse', () => {
    const rows = [
      ['=CMD()', 'a,b'],
      ['Cau hoi', 'x"y'],
      ['  -1', 'dong\nhai'],
    ];
    const output = serializeCsv(rows);
    expect(output).toBe('\'=CMD(),"a,b"\r\nCau hoi,"x""y"\r\n\'  -1,"dong\nhai"\r\n');
    expect(parseCsv(output, { skip_empty_lines: false })).toEqual([
      ["'=CMD()", 'a,b'],
      ['Cau hoi', 'x"y'],
      ["'  -1", 'dong\nhai'],
    ]);
  });
});
