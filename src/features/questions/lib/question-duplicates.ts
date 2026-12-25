export interface DuplicateDraft {
  questionText: string;
  options: { text: string }[];
}

export interface DuplicateRow extends DuplicateDraft {
  lineNumber: number;
}

export interface DuplicateGroup<T extends DuplicateRow = DuplicateRow> {
  key: string;
  rows: T[];
}

function normalizeText(value: string): string {
  return value.normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase();
}

export function duplicateKey(draft: DuplicateDraft): string {
  const question = normalizeText(draft.questionText);
  const options = draft.options.map((option) => normalizeText(option.text)).sort();
  return JSON.stringify([question, options]);
}

export function findDuplicateGroups<T extends DuplicateRow>(rows: T[]): DuplicateGroup<T>[] {
  const groups = new Map<string, T[]>();

  for (const row of rows) {
    const key = duplicateKey(row);
    const existing = groups.get(key);
    if (existing) {
      existing.push(row);
    } else {
      groups.set(key, [row]);
    }
  }

  return Array.from(groups.entries())
    .filter(([, groupedRows]) => groupedRows.length > 1)
    .map(([key, groupedRows]) => ({ key, rows: groupedRows }));
}
