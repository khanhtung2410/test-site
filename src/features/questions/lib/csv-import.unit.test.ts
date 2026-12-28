import { describe, expect, it } from 'vitest';
import { parseQuestionCsv } from './csv-import';

function csv(text: string): Buffer {
  return Buffer.from(text, 'utf-8');
}

const defaultLimits = { maxBytes: 1_000_000, maxRows: 1000 };

function run(text: string, limits = defaultLimits) {
  return parseQuestionCsv(csv(text), limits);
}

describe('parseQuestionCsv (PR 1)', () => {
  describe('mức file', () => {
    it.each([
      ['không BOM, LF, phẩy', 'noi_dung,dap_an_1,dap_an_2,dap_an_dung\nCâu,A,B,1\n'],
      ['có BOM, LF', '\uFEFFnoi_dung,dap_an_1,dap_an_2,dap_an_dung\nCâu,A,B,1\n'],
      ['không BOM, CRLF', 'noi_dung,dap_an_1,dap_an_2,dap_an_dung\r\nCâu,A,B,1\r\n'],
      ['có BOM, CRLF', '\uFEFFnoi_dung,dap_an_1,dap_an_2,dap_an_dung\r\nCâu,A,B,1\r\n'],
      ['dấu chấm phẩy', 'noi_dung;dap_an_1;dap_an_2;dap_an_dung\nCâu;A;B;1\n'],
    ])('chấp nhận %s', (_name, text) => {
      const result = run(text);
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.rows).toHaveLength(1);
        expect(result.rows[0].questionText).toBe('Câu');
        expect(result.ignoredColumns).toEqual([]);
      }
    });

    it('có BOM, dấu chấm phẩy và tiêu đề trong ngoặc kép vẫn nhận đúng dấu phân cách', () => {
      const text =
        '\uFEFF"noi_dung";"dap_an_1";"dap_an_2";"dap_an_dung"\r\n' +
        '"Thủ đô của Việt Nam là gì?";"Hà Nội";"Huế";"1"\r\n';
      const result = run(text);
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.rowErrors).toEqual([]);
        expect(result.rows).toHaveLength(1);
        expect(result.rows[0].questionText).toBe('Thủ đô của Việt Nam là gì?');
        expect(result.rows[0].options).toEqual([
          { text: 'Hà Nội', isCorrect: true },
          { text: 'Huế', isCorrect: false },
        ]);
      }
    });

    it('thứ tự cột khác', () => {
      const result = run('dap_an_dung,noi_dung,dap_an_1,dap_an_2\n1,Câu,A,B\n');
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.rows[0].questionText).toBe('Câu');
        expect(result.rows[0].options).toEqual([
          { text: 'A', isCorrect: true },
          { text: 'B', isCorrect: false },
        ]);
      }
    });

    it('tên cột hoa thường', () => {
      const result = run('NOI_DUNG,Dap_An_1,DAP_AN_2,DAP_AN_DUNG\nCâu,A,B,1\n');
      expect(result.ok).toBe(true);
      if (result.ok) expect(result.rows).toHaveLength(1);
    });

    it('cột lạ bị bỏ qua và liệt kê trong ignoredColumns', () => {
      const result = run('noi_dung,dap_an_1,dap_an_2,dap_an_dung,ma_xa\nCâu,A,B,1,X\n');
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.ignoredColumns).toEqual(['ma_xa']);
        expect(result.rows).toHaveLength(1);
      }
    });

    it('thiếu cột bắt buộc từ chối cả file', () => {
      const result = run('noi_dung,dap_an_1,dap_an_2\nCâu,A,B\n');
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.errors).toHaveLength(1);
        expect(result.errors[0].lineNumber).toBe(1);
        expect(result.errors[0].column).toBe('dap_an_dung');
        expect(result.errors[0].message).toContain('dap_an_dung');
      }
    });

    it('file rỗng trả về thành công với 0 dòng', () => {
      const result = run('');
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.rows).toEqual([]);
        expect(result.rowErrors).toEqual([]);
        expect(result.ignoredColumns).toEqual([]);
      }
    });

    it('file chỉ có BOM trả về thành công với 0 dòng', () => {
      const result = run('\uFEFF');
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.rows).toEqual([]);
        expect(result.rowErrors).toEqual([]);
        expect(result.ignoredColumns).toEqual([]);
      }
    });

    it('file chỉ có tiêu đề không có dòng dữ liệu trả về thành công với 0 dòng', () => {
      const result = run('noi_dung,dap_an_1,dap_an_2,dap_an_dung\n');
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.rows).toEqual([]);
        expect(result.rowErrors).toEqual([]);
      }
    });

    it('tiêu đề trùng từ chối cả file', () => {
      const result = run('noi_dung,noi_dung,dap_an_1,dap_an_2,dap_an_dung\nCâu,Câu,A,B,1\n');
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.errors[0].lineNumber).toBe(1);
        expect(result.errors[0].message).toContain('trùng');
      }
    });

    it('byte Windows-1258 không phải UTF-8 từ chối cả file', () => {
      const result = parseQuestionCsv(Buffer.from([0xc3, 0x28]), defaultLimits);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.errors[0].lineNumber).toBe(0);
        expect(result.errors[0].message).toContain('UTF-8');
      }
    });

    it('ngoặc kép không đóng từ chối cả file', () => {
      const result = run('noi_dung,dap_an_1,dap_an_2,dap_an_dung\n"Câu,A,B,1\n');
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.errors[0].lineNumber).toBe(0);
        expect(result.errors[0].message).toContain('Ngoặc kép');
      }
    });

    it('một dòng dữ liệu vượt giới hạn kích thước bản ghi bị từ chối', () => {
      const big = 'A'.repeat(70_000);
      const result = run(`noi_dung,dap_an_1,dap_an_2,dap_an_dung\n${big},B,C,1\n`);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.errors[0].lineNumber).toBe(0);
        expect(result.errors[0].message).toContain('vượt giới hạn kích thước');
      }
    });

    it('cột lạ trong giới hạn vẫn bị bỏ qua và được liệt kê', () => {
      const known = [
        'noi_dung',
        'dap_an_1',
        'dap_an_2',
        'dap_an_3',
        'dap_an_4',
        'dap_an_5',
        'dap_an_6',
        'dap_an_dung',
        'diem',
        'the',
      ];
      const extra = Array.from({ length: 11 }, (_, i) => `ghi_chu_${i + 1}`);
      const cols = [...known, ...extra];
      const vals = ['Q', 'A', 'B', 'C', '', '', '', '1', '1', '', ...extra.map(() => 'x')];
      const result = run(`${cols.join(',')}\n${vals.join(',')}\n`);
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.rows).toHaveLength(1);
        expect(result.rows[0].questionText).toBe('Q');
        expect(result.ignoredColumns).toEqual(extra);
      }
    });

    it('tiêu đề có quá nhiều cột bị từ chối', () => {
      const cols = Array.from({ length: 60 }, (_, i) => `cot_${i + 1}`);
      const vals = Array.from({ length: 60 }, (_, i) => `v${i + 1}`);
      const result = run(`${cols.join(',')}\n${vals.join(',')}\n`);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.errors[0].lineNumber).toBe(0);
        expect(result.errors[0].message).toContain('Số cột vượt giới hạn');
      }
    });

    it('vượt kích thước với giới hạn nhỏ truyền qua tham số', () => {
      const result = run('noi_dung,dap_an_1,dap_an_2,dap_an_dung\nCâu,A,B,1\n', {
        maxBytes: 10,
        maxRows: 1000,
      });
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.errors[0].lineNumber).toBe(0);
        expect(result.errors[0].message).toContain('Kích thước');
      }
    });

    it('vượt số dòng với giới hạn nhỏ truyền qua tham số', () => {
      const text = 'noi_dung,dap_an_1,dap_an_2,dap_an_dung\n' + 'A,B,C,1\nD,E,F,1\nG,H,I,1\n';
      const result = run(text, { maxBytes: 1_000_000, maxRows: 2 });
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.errors[0].lineNumber).toBe(0);
        expect(result.errors[0].message).toContain('dòng');
      }
    });

    it('đúng bằng giới hạn số dòng vẫn hợp lệ', () => {
      const text = 'noi_dung,dap_an_1,dap_an_2,dap_an_dung\n' + 'A,B,C,1\nD,E,F,1\n';
      const result = run(text, { maxBytes: 1_000_000, maxRows: 2 });
      expect(result.ok).toBe(true);
      if (result.ok) expect(result.rows).toHaveLength(2);
    });

    it('vượt số dòng với file nhiều dòng ngắn dừng nhanh và báo đúng lỗi', () => {
      const lines = ['noi_dung,dap_an_1,dap_an_2,dap_an_dung'];
      for (let i = 0; i < 40_000; i += 1) {
        lines.push('A,B,C,1');
      }
      const started = performance.now();
      const result = parseQuestionCsv(Buffer.from(lines.join('\n'), 'utf8'), {
        maxBytes: 1_000_000,
        maxRows: 100,
      });
      const elapsed = performance.now() - started;

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.errors[0]?.lineNumber).toBe(0);
        expect(result.errors[0]?.message).toContain('Số dòng dữ liệu vượt giới hạn 100 dòng.');
      }
      expect(elapsed).toBeLessThan(1_000);
    }, 15_000);

    it('tiêu đề có ngoặc kép viết đôi và xuống dòng trong ô vẫn nhận đúng dấu phân cách', () => {
      const text =
        '"ghi ""chữ""\nnghĩa";"noi_dung";"dap_an_1";"dap_an_2";"dap_an_dung"\r\n' +
        '"ghi";"Thủ đô";"Hà Nội";"Huế";"1"\r\n';
      const result = run(text);
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.rowErrors).toEqual([]);
        expect(result.rows).toHaveLength(1);
        expect(result.rows[0].lineNumber).toBe(3);
        expect(result.rows[0].questionText).toBe('Thủ đô');
        expect(result.ignoredColumns).toEqual(['ghi "chữ"\nnghĩa']);
      }
    });
  });

  describe('ngoặc kép và cấu trúc ô', () => {
    it('dấu phẩy trong ô nằm trong ngoặc kép', () => {
      const result = run('noi_dung,dap_an_1,dap_an_2,dap_an_dung\nCâu,"Hà, Nội",Huế,1\n');
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.rows[0].options[0].text).toBe('Hà, Nội');
      }
    });

    it('ngoặc kép viết đôi', () => {
      const result = run('noi_dung,dap_an_1,dap_an_2,dap_an_dung\nCâu,"""X""",B,1\n');
      expect(result.ok).toBe(true);
      if (result.ok) expect(result.rows[0].options[0].text).toBe('"X"');
    });

    it('xuống dòng trong ô, số dòng các dòng sau vẫn đúng', () => {
      const text = 'noi_dung,dap_an_1,dap_an_2,dap_an_dung\n"dòng\nthứ hai",a,b,1\nc,d,e,2\n';
      const result = run(text);
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.rows).toHaveLength(2);
        expect(result.rows[0].lineNumber).toBe(2);
        expect(result.rows[0].questionText).toBe('dòng\nthứ hai');
        expect(result.rows[1].lineNumber).toBe(4);
      }
    });

    it('dòng trống giữa các bản ghi bị bỏ qua, số dòng sau vẫn đúng', () => {
      const text = 'noi_dung,dap_an_1,dap_an_2,dap_an_dung\n\nA,B,C,1\n';
      const result = run(text);
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.rows).toHaveLength(1);
        expect(result.rows[0].lineNumber).toBe(3);
      }
    });

    it('dòng toàn ô rỗng bị bỏ qua', () => {
      const text = 'noi_dung,dap_an_1,dap_an_2,dap_an_dung\n,,,\nA,B,C,1\n';
      const result = run(text);
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.rows).toHaveLength(1);
        expect(result.rows[0].lineNumber).toBe(3);
      }
    });
  });

  describe('theo dòng', () => {
    it('một đáp án đúng', () => {
      const result = run('noi_dung,dap_an_1,dap_an_2,dap_an_dung\nCâu,A,B,1\n');
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.rows[0].options.filter((o) => o.isCorrect)).toHaveLength(1);
      }
    });

    it('hai đáp án đúng', () => {
      const result = run('noi_dung,dap_an_1,dap_an_2,dap_an_3,dap_an_dung\nCâu,A,B,C,1|3\n');
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.rows[0].options.filter((o) => o.isCorrect)).toHaveLength(2);
      }
    });

    it.each([
      ['1', '1'],
      ['1|3', '1|3'],
    ])('dap_an_dung %s hợp lệ', (_name, dung) => {
      const result = run(`noi_dung,dap_an_1,dap_an_2,dap_an_dung\nCâu,A,B,${dung}\n`);
      expect(result.ok).toBe(true);
    });

    it.each([
      ['0', '0'],
      ['7', '7'],
      ['a', 'a'],
      ['1|1', '1|1'],
      ['0x1', '0x1'],
      ['1e0', '1e0'],
      ['', ''],
    ])('dap_an_dung %s bị lỗi', (_name, dung) => {
      const result = run(`noi_dung,dap_an_1,dap_an_2,dap_an_dung\nCâu,A,B,${dung}\n`);
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.rowErrors.some((e) => e.lineNumber === 2 && e.column === 'dap_an_dung')).toBe(
          true,
        );
      }
    });

    it('dap_an_dung trỏ tới đáp án trống bị lỗi', () => {
      const result = run('noi_dung,dap_an_1,dap_an_2,dap_an_dung\nCâu,A,,3\n');
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.rowErrors.some((e) => e.lineNumber === 2 && e.column === 'dap_an_dung')).toBe(
          true,
        );
        expect(result.rows).toHaveLength(0);
      }
    });

    it('đáp án có khoảng trống ở giữa bị lỗi', () => {
      const result = run('noi_dung,dap_an_1,dap_an_2,dap_an_3,dap_an_dung\nCâu,A,,C,1\n');
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.rowErrors.some((e) => e.lineNumber === 2 && e.column === 'dap_an_3')).toBe(
          true,
        );
        expect(result.rows).toHaveLength(0);
      }
    });

    it.each([
      ['A.', 'A.'],
      ['B)', 'B)'],
      ['C:', 'C:'],
    ])('nhãn %s bị từ chối', (_name, label) => {
      const result = run(`noi_dung,dap_an_1,dap_an_2,dap_an_dung\nCâu,${label},B,1\n`);
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.rowErrors.some((e) => e.lineNumber === 2 && e.column === 'dap_an_1')).toBe(
          true,
        );
        expect(result.rows).toHaveLength(0);
      }
    });

    it.each([
      ['điểm trống', '', 1],
      ['điểm 0', '0', null],
      ['điểm 101', '101', null],
      ['điểm abc', 'abc', null],
      ['điểm 2.5', '2.5', null],
      ['điểm thập lục phân', '0x10', null],
      ['điểm dạng lũy thừa', '1e2', null],
    ])('điểm %s', (_name, diem, expectedPoints) => {
      const result = run(`noi_dung,dap_an_1,dap_an_2,dap_an_dung,diem\nCâu,A,B,1,${diem}\n`);
      expect(result.ok).toBe(true);
      if (result.ok) {
        if (expectedPoints === null) {
          expect(result.rowErrors.some((e) => e.column === 'diem')).toBe(true);
          expect(result.rows).toHaveLength(0);
        } else {
          expect(result.rows[0].points).toBe(expectedPoints);
        }
      }
    });

    it('nội dung 2000 ký tự hợp lệ', () => {
      const result = run(`noi_dung,dap_an_1,dap_an_2,dap_an_dung\n${'a'.repeat(2000)},A,B,1\n`);
      expect(result.ok).toBe(true);
      if (result.ok) expect(result.rows).toHaveLength(1);
    });

    it('nội dung 2001 ký tự bị lỗi', () => {
      const result = run(`noi_dung,dap_an_1,dap_an_2,dap_an_dung\n${'a'.repeat(2001)},A,B,1\n`);
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.rowErrors.some((e) => e.column === 'noi_dung')).toBe(true);
        expect(result.rows).toHaveLength(0);
      }
    });

    it('đáp án 500 ký tự hợp lệ', () => {
      const result = run(`noi_dung,dap_an_1,dap_an_2,dap_an_dung\nCâu,${'a'.repeat(500)},B,1\n`);
      expect(result.ok).toBe(true);
      if (result.ok) expect(result.rows).toHaveLength(1);
    });

    it('đáp án 501 ký tự bị lỗi', () => {
      const result = run(`noi_dung,dap_an_1,dap_an_2,dap_an_dung\nCâu,${'a'.repeat(501)},B,1\n`);
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.rowErrors.some((e) => e.column === 'dap_an_1')).toBe(true);
        expect(result.rows).toHaveLength(0);
      }
    });

    it.each([['5 tag hợp lệ', 't1|t2|t3|t4|t5']])('%s', (_name, the) => {
      const result = run(`noi_dung,dap_an_1,dap_an_2,dap_an_dung,the\nCâu,A,B,1,${the}\n`);
      expect(result.ok).toBe(true);
      if (result.ok) expect(result.rows[0].tags).toEqual(['t1', 't2', 't3', 't4', 't5']);
    });

    it('6 tag bị lỗi', () => {
      const result = run(
        'noi_dung,dap_an_1,dap_an_2,dap_an_dung,the\nCâu,A,B,1,t1|t2|t3|t4|t5|t6\n',
      );
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.rowErrors.some((e) => e.column === 'the')).toBe(true);
        expect(result.rows).toHaveLength(0);
      }
    });

    it('tag trùng bị lỗi', () => {
      const result = run('noi_dung,dap_an_1,dap_an_2,dap_an_dung,the\nCâu,A,B,1,toan|TOAN\n');
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.rowErrors.some((e) => e.column === 'the')).toBe(true);
        expect(result.rows).toHaveLength(0);
      }
    });

    it('tag viết hoa chuyển thành chữ thường', () => {
      const result = run('noi_dung,dap_an_1,dap_an_2,dap_an_dung,the\nCâu,A,B,1,Toan|So-Hoc\n');
      expect(result.ok).toBe(true);
      if (result.ok) expect(result.rows[0].tags).toEqual(['toan', 'so-hoc']);
    });

    it.each(['=CMD()', '+SUM(1)', '-1+1', '@evil'])(
      'tag sau dấu gạch đứng bắt đầu bằng %s bị từ chối',
      (payload) => {
        const result = run(
          `noi_dung,dap_an_1,dap_an_2,dap_an_dung,the\nCâu,A,B,1,toan|${payload}\n`,
        );
        expect(result.ok).toBe(true);
        if (result.ok) {
          expect(result.rows).toHaveLength(0);
          expect(result.rowErrors.some((e) => e.column === 'the')).toBe(true);
          expect(
            result.rowErrors.some((e) =>
              e.message.includes('không được bắt đầu bằng =, +, - hoặc @'),
            ),
          ).toBe(true);
        }
      },
    );

    it('hai đáp án trùng bị lỗi', () => {
      const result = run('noi_dung,dap_an_1,dap_an_2,dap_an_dung\nCâu,A,A,1\n');
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.rowErrors.some((e) => e.lineNumber === 2)).toBe(true);
        expect(result.rows).toHaveLength(0);
      }
    });

    it.each([
      ['dòng thừa ô', 'Câu,A,B,1,extra\n'],
      ['dòng thiếu ô', 'Câu,A,1\n'],
    ])('%s bị lỗi', (_name, row) => {
      const result = run(`noi_dung,dap_an_1,dap_an_2,dap_an_dung\n${row}`);
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.rowErrors.some((e) => e.lineNumber === 2)).toBe(true);
        expect(result.rows).toHaveLength(0);
      }
    });

    it('file 5 dòng, 2 dòng lỗi → 3 dòng hợp lệ và 2 lỗi số dòng đúng', () => {
      const text =
        'noi_dung,dap_an_1,dap_an_2,dap_an_dung,diem\n' +
        'Hợp nhất,A,B,1,2\n' +
        'Lỗi điểm,C,D,1,abc\n' +
        'Hợp hai,E,F,2,1\n' +
        'Lỗi đáp án,G,H,7,1\n' +
        'Hợp ba,H,I,1,1\n';
      const result = run(text);
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.rows).toHaveLength(3);
        expect(result.rows.map((r) => r.lineNumber)).toEqual([2, 4, 6]);
        expect(result.rowErrors).toHaveLength(2);
        expect(result.rowErrors.map((e) => e.lineNumber)).toEqual([3, 5]);
        expect(result.rowErrors[0].column).toBe('diem');
        expect(result.rowErrors[1].column).toBe('dap_an_dung');
      }
    });
  });
});
