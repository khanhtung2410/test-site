import { parse as parseCsv } from 'csv-parse/sync';

export interface CsvDraftRow {
  lineNumber: number;
  questionText: string;
  options: { text: string; isCorrect: boolean }[];
  points: number;
  tags: string[];
}

export interface CsvError {
  lineNumber: number;
  column?: string;
  message: string;
}

export interface CsvImportLimits {
  maxBytes: number;
  maxRows: number;
}

export type CsvImportResult =
  | {
      ok: true;
      rows: CsvDraftRow[];
      ignoredColumns: string[];
      rowErrors: CsvError[];
    }
  | { ok: false; errors: CsvError[] };

const REQUIRED_COLUMNS = ['noi_dung', 'dap_an_1', 'dap_an_2', 'dap_an_dung'];
const OPTION_COLUMNS = [
  'dap_an_1',
  'dap_an_2',
  'dap_an_3',
  'dap_an_4',
  'dap_an_5',
  'dap_an_6',
] as const;
const KNOWN_COLUMNS = new Set([...REQUIRED_COLUMNS, ...OPTION_COLUMNS, 'diem', 'the']);
const LABEL_REGEX = /^[a-z]\s*[.)\:]/i;
const INT_REGEX = /^\d+$/;

const MAX_CONTENT = 2000;
const MAX_OPTION = 500;
const MAX_TAG = 30;
const MAX_TAGS = 5;
const DEFAULT_POINTS = 1;
const MIN_POINTS = 1;
const MAX_POINTS = 100;

function lineError(lineNumber: number, message: string, column?: string): CsvError {
  return { lineNumber, column, message };
}

function fileError(message: string): CsvError {
  return { lineNumber: 0, message };
}

function countNewlines(buf: Buffer, end: number): number {
  let n = 0;
  for (let i = 0; i < end; i += 1) {
    if (buf[i] === 0x0a) n += 1;
  }
  return n;
}

function detectDelimiter(headerLine: string): ',' | ';' {
  let commas = 0;
  let semicolons = 0;
  let inQuotes = false;
  for (let i = 0; i < headerLine.length; i += 1) {
    const ch = headerLine[i];
    if (ch === '"') inQuotes = !inQuotes;
    else if (!inQuotes) {
      if (ch === ',') commas += 1;
      else if (ch === ';') semicolons += 1;
    }
  }
  return semicolons > commas ? ';' : ',';
}

function isCsvInjection(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length > 0 && '=+-@'.includes(trimmed[0]);
}

export function parseQuestionCsv(
  bytes: Buffer | Uint8Array,
  limits: CsvImportLimits,
): CsvImportResult {
  let buf = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes);

  // 1. kích thước file
  if (buf.length > limits.maxBytes) {
    return {
      ok: false,
      errors: [fileError(`Kích thước file vượt giới hạn ${limits.maxBytes} byte.`)],
    };
  }

  // 3. mã hóa UTF-8 nghiêm ngặt
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(buf);
  } catch {
    return {
      ok: false,
      errors: [fileError('Không phải mã hóa UTF-8. Vui lòng lưu file dưới dạng CSV UTF-8.')],
    };
  }

  // BOM: TextDecoder đã bỏ BOM khi giải mã (ignoreBOM mặc định là false)
  // nên chỉ cắt khỏi `text` khi vẫn còn ký tự U+FEFF, tránh làm mất ký tự đầu.
  if (buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) {
    buf = buf.slice(3);
  }
  if (text.charCodeAt(0) === 0xfeff) {
    text = text.slice(1);
  }

  // dòng tiêu đề
  const firstNewline = text.indexOf('\n');
  const headerLine =
    firstNewline === -1 ? text.replace(/\r$/, '') : text.slice(0, firstNewline).replace(/\r$/, '');
  const delimiter = detectDelimiter(headerLine);

  // 5. phân tích (không bỏ dòng trống để giữ đúng số dòng thực)
  let parsed: unknown[];
  try {
    parsed = parseCsv(buf, {
      delimiter,
      relax_column_count: true,
      info: true,
      skip_empty_lines: false,
    }) as unknown as unknown[];
  } catch (error) {
    const message =
      error instanceof Error && /quote|unterminated/i.test(error.message)
        ? 'Ngoặc kép không đóng.'
        : 'File CSV không hợp lệ.';
    return {
      ok: false,
      errors: [fileError(message)],
    };
  }

  const records = parsed.map((r) => r as { record: unknown[]; info: { bytes: number } });
  if (records.length === 0) {
    return { ok: true, rows: [], rowErrors: [], ignoredColumns: [] };
  }

  const headerCells = records[0].record.map((c) => String(c ?? '').trim());
  const headerLength = headerCells.length;

  // chuẩn hóa tiêu đề
  const normalized = headerCells.map((c) => c.toLowerCase());
  const colIndex = new Map<string, number>();
  const duplicateCols: string[] = [];
  for (let i = 0; i < normalized.length; i += 1) {
    const name = normalized[i];
    if (colIndex.has(name)) {
      duplicateCols.push(headerCells[i]);
    } else {
      colIndex.set(name, i);
    }
  }

  if (duplicateCols.length > 0) {
    return {
      ok: false,
      errors: duplicateCols.map((col) => lineError(1, `Tiêu đề cột trùng: ${col}.`, col)),
    };
  }

  const missing = REQUIRED_COLUMNS.filter((name) => !colIndex.has(name));
  if (missing.length > 0) {
    return {
      ok: false,
      errors: missing.map((name) => lineError(1, `Thiếu cột bắt buộc: ${name}.`, name)),
    };
  }

  // cột lạ bị bỏ qua và liệt kê
  const ignoredColumns: string[] = [];
  for (let i = 0; i < headerCells.length; i += 1) {
    const name = headerCells[i];
    const lower = name.toLowerCase();
    if (!KNOWN_COLUMNS.has(lower)) {
      ignoredColumns.push(name);
    }
  }

  // dòng dữ liệu (bỏ qua dòng trống và dòng toàn ô rỗng, giữ số dòng thực)
  const dataRows: { fields: string[]; lineNumber: number }[] = [];
  for (let i = 1; i < records.length; i += 1) {
    const fields = records[i].record.map((c) => String(c ?? ''));
    const startOffset = i === 1 ? records[0].info.bytes : records[i - 1].info.bytes;
    const lineNumber = countNewlines(buf, startOffset) + 1;
    if (fields.length === 0) continue;
    if (fields.every((f) => f === '')) continue;
    dataRows.push({ fields, lineNumber });
  }

  // 5. giới hạn số dòng
  if (dataRows.length > limits.maxRows) {
    return {
      ok: false,
      errors: [fileError(`Số dòng dữ liệu vượt giới hạn ${limits.maxRows} dòng.`)],
    };
  }

  // 6. kiểm tra từng dòng
  const rows: CsvDraftRow[] = [];
  const rowErrors: CsvError[] = [];

  for (const { fields, lineNumber } of dataRows) {
    const errors: CsvError[] = [];

    if (fields.length !== headerLength) {
      errors.push(lineError(lineNumber, 'Số ô không bằng số cột tiêu đề.'));
      rowErrors.push(...errors);
      continue;
    }

    const get = (name: string): string => {
      const idx = colIndex.get(name);
      if (idx === undefined) return '';
      return fields[idx]?.trim() ?? '';
    };

    const questionText = get('noi_dung');
    const diemRaw = get('diem');
    const theRaw = get('the');
    const dungRaw = get('dap_an_dung');

    // CSV injection trên mọi ô
    for (let i = 0; i < headerCells.length; i += 1) {
      if (isCsvInjection(fields[i] ?? '')) {
        errors.push(
          lineError(
            lineNumber,
            'Giá trị ô không được bắt đầu bằng =, +, - hoặc @.',
            headerCells[i],
          ),
        );
      }
    }

    // nội dung
    if (questionText === '') {
      errors.push(lineError(lineNumber, 'Nội dung câu hỏi không được để trống.', 'noi_dung'));
    } else if (questionText.length > MAX_CONTENT) {
      errors.push(lineError(lineNumber, 'Nội dung câu hỏi tối đa 2000 ký tự.', 'noi_dung'));
    }

    // đáp án: liên tiếp, không nhãn, độ dài, không trùng
    const optionValues: { text: string }[] = [];
    let seenEmpty = false;
    let gapError = false;
    for (const col of OPTION_COLUMNS) {
      const value = get(col);
      if (value === '') {
        seenEmpty = true;
      } else if (seenEmpty) {
        errors.push(
          lineError(lineNumber, 'Đáp án phải điền liên tiếp, không được bỏ trống ở giữa.', col),
        );
        gapError = true;
      } else {
        if (LABEL_REGEX.test(value)) {
          errors.push(
            lineError(
              lineNumber,
              'Đáp án không được bắt đầu bằng nhãn chữ cái (ví dụ A., B), C:). Vui lòng bỏ nhãn.',
              col,
            ),
          );
        }
        if (value.length > MAX_OPTION) {
          errors.push(lineError(lineNumber, `Đáp án tối đa ${MAX_OPTION} ký tự.`, col));
        }
        optionValues.push({ text: value });
      }
    }

    if (!gapError) {
      if (optionValues.length < 2) {
        errors.push(lineError(lineNumber, 'Câu hỏi phải có ít nhất hai đáp án.'));
      } else {
        const lowerTexts = optionValues.map((o) => o.text.toLowerCase());
        if (new Set(lowerTexts).size !== lowerTexts.length) {
          errors.push(lineError(lineNumber, 'Đáp án không được trùng.', 'options'));
        }
      }
    }

    // đáp án đúng
    const correctIndexes: number[] = [];
    if (dungRaw === '') {
      errors.push(lineError(lineNumber, 'Đáp án đúng không được để trống.', 'dap_an_dung'));
    } else {
      const parts = dungRaw.split('|').map((p) => p.trim());
      const seen = new Set<number>();
      for (const part of parts) {
        if (!INT_REGEX.test(part)) {
          errors.push(lineError(lineNumber, 'Đáp án đúng không hợp lệ.', 'dap_an_dung'));
          break;
        }
        const v = Number(part);
        if (v < 1 || v > optionValues.length) {
          errors.push(lineError(lineNumber, 'Đáp án đúng không hợp lệ.', 'dap_an_dung'));
          break;
        }
        if (seen.has(v)) {
          errors.push(lineError(lineNumber, 'Đáp án đúng không được chọn trùng.', 'dap_an_dung'));
          break;
        }
        seen.add(v);
        correctIndexes.push(v - 1);
      }
    }

    // điểm
    let points = DEFAULT_POINTS;
    if (diemRaw !== '') {
      if (!INT_REGEX.test(diemRaw)) {
        errors.push(lineError(lineNumber, 'Điểm phải là số nguyên từ 1 đến 100.', 'diem'));
      } else {
        const p = Number(diemRaw);
        if (p < MIN_POINTS || p > MAX_POINTS) {
          errors.push(lineError(lineNumber, 'Điểm phải là số nguyên từ 1 đến 100.', 'diem'));
        } else {
          points = p;
        }
      }
    }

    // tag
    let tags: string[] = [];
    if (theRaw !== '') {
      const rawTags = theRaw
        .split('|')
        .map((t) => t.trim().toLowerCase())
        .filter((t) => t !== '');
      for (const tag of rawTags) {
        if (tag.length > MAX_TAG) {
          errors.push(lineError(lineNumber, `Tag tối đa ${MAX_TAG} ký tự.`, 'the'));
        }
      }
      if (rawTags.length > MAX_TAGS) {
        errors.push(lineError(lineNumber, `Tối đa ${MAX_TAGS} tag.`, 'the'));
      }
      const tagSet = new Set<string>();
      let tagDup = false;
      for (const tag of rawTags) {
        if (tagSet.has(tag)) {
          errors.push(lineError(lineNumber, 'Tag không được trùng.', 'the'));
          tagDup = true;
          break;
        }
        tagSet.add(tag);
      }
      if (!tagDup) tags = rawTags;
    }

    if (errors.length > 0) {
      rowErrors.push(...errors);
    } else {
      rows.push({
        lineNumber,
        questionText,
        options: optionValues.map((o, index) => ({
          text: o.text,
          isCorrect: correctIndexes.includes(index),
        })),
        points,
        tags,
      });
    }
  }

  return { ok: true, rows, ignoredColumns, rowErrors };
}
