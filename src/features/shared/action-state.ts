export type CsvImportReport = {
  importedCount: number;
  skippedDuplicates: {
    lineNumber: number;
    duplicateOfLine?: number;
    existingQuestionId?: string;
  }[];
  errors: { lineNumber: number; column?: string; message: string }[];
  errorCount: number;
  ignoredColumns: string[];
  dryRun: boolean;
};

export type ActionState = {
  ok: boolean;
  message: string;
  fieldErrors: Record<string, string[]>;
  terminal?: boolean;
  stale?: boolean;
  currentOptionIds?: string[];
  code?: 'NOT_OPEN' | 'CLOSED' | 'NO_ATTEMPTS' | 'SESSION_ENDED';
  importReport?: CsvImportReport;
};

export const initialActionState: ActionState = {
  ok: false,
  message: '',
  fieldErrors: {},
};
