import { parse as parseCsv } from 'csv-parse/sync';
import { questionSchema } from '@/features/shared/validation';
import { isCsvFormula } from './csv-safety';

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
const DEFAULT_POINTS = 1;
const DELIMITERS = [',', ';'] as const;
type CsvDelimiter = (typeof DELIMITERS)[number];
const MAX_RECORD_SIZE = 65_536;
const MAX_COLUMNS = 20;

function lineError(lineNumber: number, message: string, column?: string): CsvError {
  return { lineNumber, column, message };
}

function fileError(message: string): CsvError {
  return { lineNumber: 0, message };
}

function parseHeaderCells(buf: Buffer, delimiter: CsvDelimiter): string[] | null {
  try {
    const records = parseCsv(buf, {
      delimiter,
      relax_column_count: true,
      skip_empty_lines: false,
      info: true,
      to: 1,
      max_record_size: MAX_RECORD_SIZE,
    }) as unknown as { record: unknown[] }[];
    const record = records[0]?.record;
    return record
      ? record.map((cell) =>
          String(cell ?? '')
            .trim()
            .toLowerCase(),
        )
      : null;
  } catch {
    return null;
  }
}

function detectDelimiter(buf: Buffer): CsvDelimiter {
  let selected: CsvDelimiter = ',';
  let bestScore = -1;
  for (const delimiter of DELIMITERS) {
    const header = parseHeaderCells(buf, delimiter);
    if (!header) continue;
    const score = header.reduce((total, name) => total + (KNOWN_COLUMNS.has(name) ? 1 : 0), 0);
    if (score > bestScore) {
      bestScore = score;
      selected = delimiter;
    }
  }
  return selected;
}

function parseCorrectIndex(part: string): number {
  const trimmed = part.trim();
  return /^\d+$/.test(trimmed) ? Number(trimmed) - 1 : Number.NaN;
}

function issueColumn(path: PropertyKey[]): string | undefined {
  const [root, index] = path;
  if (root === 'text') return 'noi_dung';
  if (root === 'points') return 'diem';
  if (root === 'options') {
    return typeof index === 'number' ? `dap_an_${index + 1}` : 'options';
  }
  if (root === 'correctIndexes' || root === 'type') return 'dap_an_dung';
  if (root === 'tags') return 'the';
  return undefined;
}

function mapQuestionIssue(
  issue: { path: PropertyKey[]; message: string },
  lineNumber: number,
): CsvError {
  return lineError(lineNumber, issue.message, issueColumn(issue.path));
}

export function draftRowToQuestionInput(row: CsvDraftRow) {
  const correctIndexes = row.options.flatMap((option, index) => (option.isCorrect ? [index] : []));
  return {
    text: row.questionText,
    type: correctIndexes.length > 1 ? ('MULTI' as const) : ('SINGLE' as const),
    points: row.points,
    options: row.options.map((option) => option.text),
    correctIndexes,
    tags: row.tags,
  };
}

export function validateCsvDraftRow(row: CsvDraftRow): CsvError[] {
  const parsed = questionSchema.safeParse(draftRowToQuestionInput(row));
  if (parsed.success) return [];
  return parsed.error.issues.map((issue) => mapQuestionIssue(issue, row.lineNumber));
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

  // dòng tiêu đề: nhận dấu phân cách bằng dữ liệu tiêu đề đã phân tích
  const delimiter = detectDelimiter(buf);

  // 5. phân tích (không bỏ dòng trống để giữ đúng số dòng thực)
  let parsed: unknown[];
  try {
    parsed = parseCsv(buf, {
      delimiter,
      relax_column_count: true,
      info: true,
      skip_empty_lines: false,
      max_record_size: MAX_RECORD_SIZE,
    }) as unknown as unknown[];
  } catch (error) {
    const message =
      error instanceof Error && /max_record_size|record exceed/i.test(error.message)
        ? 'Một dòng dữ liệu vượt giới hạn kích thước cho phép.'
        : error instanceof Error && /quote|unterminated/i.test(error.message)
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

  if (headerLength > MAX_COLUMNS) {
    return {
      ok: false,
      errors: [fileError(`Số cột vượt giới hạn ${MAX_COLUMNS} cột.`)],
    };
  }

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
  let scanOffset = 0;
  let newlinesSeen = 0;
  for (let i = 1; i < records.length; i += 1) {
    const startOffset = i === 1 ? records[0].info.bytes : records[i - 1].info.bytes;
    while (scanOffset < startOffset) {
      if (buf[scanOffset] === 0x0a) newlinesSeen += 1;
      scanOffset += 1;
    }
    const lineNumber = newlinesSeen + 1;
    const fields = records[i].record.map((c) => String(c ?? ''));
    if (fields.length === 0) continue;
    if (fields.every((f) => f === '')) continue;
    dataRows.push({ fields, lineNumber });
    if (dataRows.length > limits.maxRows) {
      return {
        ok: false,
        errors: [fileError(`Số dòng dữ liệu vượt giới hạn ${limits.maxRows} dòng.`)],
      };
    }
  }

  // 6. kiểm tra từng dòng
  const rows: CsvDraftRow[] = [];
  const rowErrors: CsvError[] = [];

  for (const { fields, lineNumber } of dataRows) {
    const errors: CsvError[] = [];
    const addError = (error: CsvError) => {
      if (
        !errors.some(
          (existing) =>
            existing.lineNumber === error.lineNumber &&
            existing.column === error.column &&
            existing.message === error.message,
        )
      ) {
        errors.push(error);
      }
    };

    if (fields.length !== headerLength) {
      addError(lineError(lineNumber, 'Số ô không bằng số cột tiêu đề.'));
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
      if (isCsvFormula(fields[i] ?? '')) {
        addError(
          lineError(
            lineNumber,
            'Giá trị ô không được bắt đầu bằng =, +, - hoặc @.',
            headerCells[i],
          ),
        );
      }
    }

    // đáp án: liên tiếp, không nhãn
    const optionTexts: string[] = [];
    let seenEmpty = false;
    for (const col of OPTION_COLUMNS) {
      const value = get(col);
      if (value === '') {
        seenEmpty = true;
      } else if (seenEmpty) {
        addError(
          lineError(lineNumber, 'Đáp án phải điền liên tiếp, không được bỏ trống ở giữa.', col),
        );
      } else {
        if (LABEL_REGEX.test(value)) {
          addError(
            lineError(
              lineNumber,
              'Đáp án không được bắt đầu bằng nhãn chữ cái (ví dụ A., B), C:). Vui lòng bỏ nhãn.',
              col,
            ),
          );
        }
        optionTexts.push(value);
      }
    }

    // tag được tách bằng dấu gạch đứng; kiểm tra injection trên từng tag
    const tags =
      theRaw === ''
        ? []
        : theRaw
            .split('|')
            .map((tag) => tag.trim().toLowerCase())
            .filter((tag) => tag !== '');
    for (const tag of tags) {
      if (isCsvFormula(tag)) {
        addError(lineError(lineNumber, 'Giá trị ô không được bắt đầu bằng =, +, - hoặc @.', 'the'));
      }
    }

    // dap_an_dung: số thứ tự 1-based trong file, tách bằng dấu gạch đứng
    const correctIndexes = dungRaw === '' ? [] : dungRaw.split('|').map(parseCorrectIndex);

    const schemaInput = {
      text: questionText,
      type: correctIndexes.length > 1 ? ('MULTI' as const) : ('SINGLE' as const),
      points: diemRaw === '' ? DEFAULT_POINTS : diemRaw,
      options: optionTexts,
      correctIndexes,
      tags,
    };
    const parsedRow = questionSchema.safeParse(schemaInput);
    if (!parsedRow.success) {
      for (const issue of parsedRow.error.issues) {
        addError(mapQuestionIssue(issue, lineNumber));
      }
    }

    if (errors.length > 0) {
      rowErrors.push(...errors);
    } else if (parsedRow.success) {
      rows.push({
        lineNumber,
        questionText: parsedRow.data.text,
        options: parsedRow.data.options.map((optionText, index) => ({
          text: optionText,
          isCorrect: parsedRow.data.correctIndexes.includes(index),
        })),
        points: parsedRow.data.points,
        tags: parsedRow.data.tags,
      });
    }
  }

  return { ok: true, rows, ignoredColumns, rowErrors };
}
