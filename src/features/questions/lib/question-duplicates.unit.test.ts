import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { questionSchema } from '@/features/shared/validation';
import { parseQuestionCsv } from './csv-import';
import { duplicateKey, findDuplicateGroups } from './question-duplicates';

const defaultLimits = { maxBytes: 1_000_000, maxRows: 1000 };

describe('question-duplicates (PR 2)', () => {
  describe('duplicateKey và findDuplicateGroups', () => {
    it('hoa thường khác nhau là trùng', () => {
      const a = { questionText: 'Thủ đô là gì?', options: [{ text: 'Hà Nội' }, { text: 'Huế' }] };
      const b = { questionText: 'THỦ ĐÔ LÀ GÌ?', options: [{ text: 'hà nội' }, { text: 'HUẾ' }] };
      expect(duplicateKey(a)).toBe(duplicateKey(b));
    });

    it('khoảng trắng thừa là trùng', () => {
      const a = {
        questionText: 'Thủ  đô   là  gì?  ',
        options: [{ text: 'Hà   Nội' }, { text: 'Huế' }],
      };
      const b = { questionText: 'Thủ đô là gì?', options: [{ text: 'Hà Nội' }, { text: 'Huế' }] };
      expect(duplicateKey(a)).toBe(duplicateKey(b));
    });

    it('chữ có dấu dựng sẵn so với tổ hợp là trùng', () => {
      const pre = 'Câu hỏi về Hà Nội ệ';
      const decomposed = pre.normalize('NFD');
      const a = { questionText: pre, options: [{ text: 'đáp án Á' }, { text: 'B' }] };
      const b = {
        questionText: decomposed,
        options: [{ text: 'đáp án Á'.normalize('NFD') }, { text: 'B' }],
      };
      expect(pre).not.toBe(decomposed);
      expect(duplicateKey(a)).toBe(duplicateKey(b));
    });

    it('cùng nội dung nhưng khác một đáp án thì không trùng', () => {
      const a = { questionText: 'Câu hỏi', options: [{ text: 'A' }, { text: 'B' }] };
      const b = { questionText: 'Câu hỏi', options: [{ text: 'A' }, { text: 'C' }] };
      expect(duplicateKey(a)).not.toBe(duplicateKey(b));
    });

    it('cùng nội dung và đáp án nhưng khác đáp án đúng vẫn trùng', () => {
      const a = {
        questionText: 'Câu hỏi',
        options: [
          { text: 'A', isCorrect: true },
          { text: 'B', isCorrect: false },
        ],
      };
      const b = {
        questionText: 'Câu hỏi',
        options: [
          { text: 'A', isCorrect: false },
          { text: 'B', isCorrect: true },
        ],
      };
      expect(duplicateKey(a)).toBe(duplicateKey(b));
    });

    it('cùng đáp án khác thứ tự là trùng', () => {
      const a = { questionText: 'Câu hỏi', options: [{ text: 'A' }, { text: 'B' }, { text: 'C' }] };
      const b = { questionText: 'Câu hỏi', options: [{ text: 'C' }, { text: 'A' }, { text: 'B' }] };
      expect(duplicateKey(a)).toBe(duplicateKey(b));
    });

    it('findDuplicateGroups tìm nhóm trùng trong cùng file (dòng sau trùng dòng trước)', () => {
      const rows = [
        { lineNumber: 2, questionText: 'Câu một', options: [{ text: 'A' }, { text: 'B' }] },
        { lineNumber: 3, questionText: 'Câu hai', options: [{ text: 'X' }, { text: 'Y' }] },
        { lineNumber: 4, questionText: 'CÂU  MỘT', options: [{ text: 'b' }, { text: 'a' }] },
        { lineNumber: 5, questionText: 'Câu một', options: [{ text: 'A' }, { text: 'B' }] },
      ];
      const groups = findDuplicateGroups(rows);
      expect(groups).toHaveLength(1);
      expect(groups[0].rows.map((r) => r.lineNumber)).toEqual([2, 4, 5]);
    });
  });

  describe('property test trùng', () => {
    const safeChar = fc.constantFrom(
      ...'abcdefghijklmnopqrstuvwxyz0123456789 àáảãạăắằẳẵặâấầẩẫậđéèẻẽẹêếềểễệíìỉĩịóòỏõọôốồổỗộơớờởỡợúùủũụưứừửữựýỳỷỹỵ'.split(
        '',
      ),
    );
    const safeText = fc
      .array(safeChar, { minLength: 1, maxLength: 30 })
      .map((chars) => chars.join('').replace(/\s+/g, ' ').trim())
      .filter((s) => s.length > 0);

    const arbDraft = fc
      .record({
        questionText: safeText,
        options: fc.array(safeText, { minLength: 2, maxLength: 6 }),
      })
      .filter(
        (d) =>
          new Set(
            d.options.map((o) => o.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim()),
          ).size === d.options.length,
      )
      .map((d) => ({ questionText: d.questionText, options: d.options.map((text) => ({ text })) }));

    it('chuẩn hóa là lũy đẳng', async () => {
      await fc.assert(
        fc.property(arbDraft, (draft) => {
          const once = duplicateKey(draft);
          const normalizedDraft = {
            questionText: draft.questionText
              .normalize('NFC')
              .replace(/\s+/g, ' ')
              .trim()
              .toLowerCase(),
            options: draft.options.map((o) => ({
              text: o.text.normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase(),
            })),
          };
          const twice = duplicateKey(normalizedDraft);
          expect(twice).toBe(once);
        }),
        { seed: 20251225, numRuns: 200 },
      );
    });

    it('khóa không đổi khi hoán vị đáp án, đổi hoa thường, thêm khoảng trắng hoặc đổi dạng Unicode', async () => {
      await fc.assert(
        fc.property(
          arbDraft,
          fc.array(fc.constantFrom('upper', 'lower', 'space', 'nfd', 'nfc'), {
            minLength: 1,
            maxLength: 5,
          }),
          fc.boolean(),
          (draft, transforms, shuffle) => {
            const mutate = (value: string) => {
              let out = value;
              for (const t of transforms) {
                if (t === 'upper') out = out.toUpperCase();
                if (t === 'lower') out = out.toLowerCase();
                if (t === 'space') out = `  ${out.replace(/\s+/g, '   ')}  `;
                if (t === 'nfd') out = out.normalize('NFD');
                if (t === 'nfc') out = out.normalize('NFC');
              }
              return out;
            };

            const options = draft.options.map((o) => ({ text: mutate(o.text) }));
            const permuted = shuffle ? [...options].reverse() : options;
            const variant = { questionText: mutate(draft.questionText), options: permuted };

            expect(duplicateKey(variant)).toBe(duplicateKey(draft));
          },
        ),
        { seed: 20251225, numRuns: 200 },
      );
    });
  });
});

function toCsvField(value: string): string {
  if (/[",\n\r]/.test(value) || value.startsWith(' ') || value.endsWith(' ')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function buildCsv(
  rows: {
    questionText: string;
    options: { text: string; isCorrect: boolean }[];
    points: number;
    tags: string[];
  }[],
): string {
  const header =
    'noi_dung,dap_an_1,dap_an_2,dap_an_3,dap_an_4,dap_an_5,dap_an_6,dap_an_dung,diem,the';
  const lines = rows.map((row) => {
    const optionCells = Array.from({ length: 6 }, (_, i) => row.options[i]?.text ?? '');
    const correct = row.options
      .map((o, i) => (o.isCorrect ? String(i + 1) : null))
      .filter((v): v is string => v !== null)
      .join('|');
    const tags = row.tags.join('|');
    const cells = [row.questionText, ...optionCells, correct, String(row.points), tags].map(
      toCsvField,
    );
    return cells.join(',');
  });
  return [header, ...lines].join('\n') + '\n';
}

describe('parser khứ hồi (PR 2 property)', () => {
  const safeChar = fc.constantFrom(
    ...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 ,'.split(''),
    '"',
  );
  const safeText = (min: number, max: number) =>
    fc
      .array(safeChar, { minLength: min, maxLength: max })
      .map((chars) => chars.join('').replace(/\s+/g, ' ').trim())
      .filter((s) => s.length >= min)
      .filter((s) => !/^[=+\-@]/.test(s))
      .filter((s) => !/^[a-z]\s*[.)\:]/i.test(s));

  const arbTags = fc
    .uniqueArray(
      safeText(1, 15).map((s) => s.toLowerCase()),
      { minLength: 0, maxLength: 5 },
    )
    .map((tags) => tags.map((t) => t.slice(0, 30)));

  const arbQuestion = fc
    .record({
      questionText: safeText(1, 40),
      optionCount: fc.integer({ min: 2, max: 6 }),
      points: fc.integer({ min: 1, max: 100 }),
      tags: arbTags,
    })
    .chain((base) =>
      fc
        .uniqueArray(safeText(1, 20), {
          minLength: base.optionCount,
          maxLength: base.optionCount,
          comparator: (a, b) => a.toLowerCase() === b.toLowerCase(),
        })
        .chain((optionTexts) =>
          fc
            .uniqueArray(fc.integer({ min: 0, max: base.optionCount - 1 }), {
              minLength: 1,
              maxLength: base.optionCount,
            })
            .map((correctIndexes) => ({
              questionText: base.questionText,
              options: optionTexts.map((text, index) => ({
                text,
                isCorrect: correctIndexes.includes(index),
              })),
              points: base.points,
              tags: base.tags,
            })),
        ),
    )
    // loại các giá trị có nguy cơ bị parser từ chối vì quy tắc CSV injection hoặc nhãn
    .filter((q) => !/^[=+\-@]/.test(q.questionText.trim()))
    .filter((q) => q.options.every((o) => !/^[=+\-@]/.test(o.text.trim())))
    .filter((q) => q.options.every((o) => !/^[a-z]\s*[.)\:]/i.test(o.text.trim())))
    .filter((q) => q.tags.every((t) => !/^[=+\-@]/.test(t.trim())));

  const arbRows = fc.array(arbQuestion, { minLength: 1, maxLength: 8 });

  it('ghi CSV rồi phân tích lại ra đúng các câu ban đầu', async () => {
    await fc.assert(
      fc.property(arbRows, (rows) => {
        const csv = buildCsv(rows);
        const result = parseQuestionCsv(Buffer.from(csv, 'utf-8'), defaultLimits);
        expect(result.ok).toBe(true);
        if (!result.ok) return;

        expect(result.rowErrors).toEqual([]);
        expect(result.rows).toHaveLength(rows.length);

        for (let i = 0; i < rows.length; i += 1) {
          const expected = rows[i];
          const actual = result.rows[i];
          expect(actual.questionText).toBe(expected.questionText);
          expect(actual.points).toBe(expected.points);
          expect(actual.tags).toEqual(expected.tags);
          expect(actual.options).toEqual(expected.options);
        }

        // mọi dòng hợp lệ qua questionSchema.safeParse
        for (const row of result.rows) {
          const schemaInput = {
            text: row.questionText,
            type: row.options.filter((o) => o.isCorrect).length === 1 ? 'SINGLE' : 'MULTI',
            points: row.points,
            options: row.options.map((o) => o.text),
            correctIndexes: row.options
              .map((o, index) => (o.isCorrect ? index : -1))
              .filter((index) => index >= 0),
            tags: row.tags,
          };
          const parsed = questionSchema.safeParse(schemaInput);
          expect(parsed.success).toBe(true);
        }
      }),
      { seed: 20251225, numRuns: 120 },
    );
  });

  it('mỗi dòng dữ liệu không rỗng cho đúng một kết quả (hợp lệ hoặc lỗi)', async () => {
    await fc.assert(
      fc.property(arbRows, (rows) => {
        const csv = buildCsv(rows);
        const result = parseQuestionCsv(Buffer.from(csv, 'utf-8'), defaultLimits);
        expect(result.ok).toBe(true);
        if (!result.ok) return;

        // tất cả dòng sinh ra đều hợp lệ nên không có rowErrors
        const totalOutcomes = result.rows.length + result.rowErrors.length;
        // số dòng dữ liệu = rows.length (không có dòng trống)
        expect(totalOutcomes).toBe(rows.length);
      }),
      { seed: 20251225, numRuns: 120 },
    );
  });
});
