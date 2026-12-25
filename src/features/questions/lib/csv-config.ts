export interface CsvImportLimits {
  maxBytes: number;
  maxRows: number;
}

const DEFAULT_MAX_BYTES = 512_000;
const DEFAULT_MAX_ROWS = 100;
const MAX_BYTES_CEILING = 1_048_576; // 1 MB
const MAX_ROWS_CEILING = 5_000;

function parsePositiveInt(value: string | undefined): number | null {
  if (value === undefined || value.trim() === '') return null;
  if (!/^[1-9]\d*$/.test(value.trim())) return null;
  const parsed = Number(value.trim());
  if (!Number.isInteger(parsed) || parsed <= 0) return null;
  return parsed;
}

export function resolveCsvImportLimits(
  env: Record<string, string | undefined> = process.env,
): CsvImportLimits {
  const rawBytes = env.CSV_IMPORT_MAX_BYTES;
  const rawRows = env.CSV_IMPORT_MAX_ROWS;

  let maxBytes = parsePositiveInt(rawBytes);
  let maxRows = parsePositiveInt(rawRows);

  if (
    rawBytes !== undefined &&
    rawBytes.trim() !== '' &&
    (maxBytes === null || maxBytes > MAX_BYTES_CEILING)
  ) {
    console.warn(
      `[csv-import] CSV_IMPORT_MAX_BYTES không hợp lệ (${rawBytes}), dùng mặc định ${DEFAULT_MAX_BYTES}.`,
    );
    maxBytes = null;
  }

  if (
    rawRows !== undefined &&
    rawRows.trim() !== '' &&
    (maxRows === null || maxRows > MAX_ROWS_CEILING)
  ) {
    console.warn(
      `[csv-import] CSV_IMPORT_MAX_ROWS không hợp lệ (${rawRows}), dùng mặc định ${DEFAULT_MAX_ROWS}.`,
    );
    maxRows = null;
  }

  return {
    maxBytes: maxBytes ?? DEFAULT_MAX_BYTES,
    maxRows: maxRows ?? DEFAULT_MAX_ROWS,
  };
}

let cachedLimits: CsvImportLimits | null = null;

export function getCsvImportLimits(): CsvImportLimits {
  if (!cachedLimits) {
    cachedLimits = resolveCsvImportLimits(process.env);
  }
  return cachedLimits;
}

export function resetCsvImportLimitsCacheForTests(): void {
  cachedLimits = null;
}
