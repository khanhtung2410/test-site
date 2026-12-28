const FORMULA_PREFIXES = new Set(['=', '+', '-', '@']);

export function isCsvFormula(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length > 0 && FORMULA_PREFIXES.has(trimmed[0]);
}

export function serializeCsvCell(value: string): string {
  const safe = isCsvFormula(value) ? `'${value}` : value;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

export function serializeCsvRow(values: readonly string[]): string {
  return values.map(serializeCsvCell).join(',');
}

export function serializeCsv(rows: readonly (readonly string[])[]): string {
  return rows
    .map(serializeCsvRow)
    .map((row) => `${row}\r\n`)
    .join('');
}
