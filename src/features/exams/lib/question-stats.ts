import type { QuestionType } from '@/constants/statuses';

export interface QuestionGroupRow {
  sourceQuestionId: string | null;
  fingerprint: string;
  text: string;
  type: QuestionType;
  points: number;
  examOrder: number | null;
  attempts: number;
  correct: number;
  blank: number;
  /**
   * Thời điểm bắt đầu lượt làm bài gần nhất dùng snapshot này (`Attempt.startedAt`),
   * dạng ISO-8601 UTC. Không dùng `Attempt.submittedAt` vì lượt bắt đầu trên bản cũ
   * có thể nộp sau lượt bắt đầu trên bản mới.
   */
  latestAt: string;
}

export interface OptionGroupRow {
  sourceQuestionId: string | null;
  fingerprint: string;
  sourceOptionId: string | null;
  text: string;
  isCorrect: boolean;
  picks: number;
}

export interface AttemptSummary {
  terminal: number;
  submitted: number;
  expired: number;
  students: number;
}

export interface QuestionOptionStat {
  text: string;
  isCorrect: boolean;
  picks: number;
  rate: number;
}

export interface TopWrongStat {
  texts: string[];
  picks: number;
  rate: number;
}

export interface QuestionStat {
  key: string;
  questionNumber: number;
  text: string;
  type: QuestionType;
  points: number;
  versionIndex: number;
  versionCount: number;
  sourceDeleted: boolean;
  attempts: number;
  correct: number;
  wrong: number;
  blank: number;
  correctRate: number;
  options: QuestionOptionStat[];
  topWrong: TopWrongStat | null;
}

export interface ExamQuestionStats {
  summary: AttemptSummary;
  questions: QuestionStat[];
}

export interface QuestionStatsInput {
  summary: AttemptSummary;
  questions: QuestionGroupRow[];
  options: OptionGroupRow[];
}

type OptionAccumulator = {
  text: string;
  isCorrect: boolean;
  picks: number;
};

type VersionAccumulator = {
  row: QuestionGroupRow;
  options: Map<string, OptionAccumulator>;
};

type EntityAccumulator = {
  entityKey: string;
  examOrder: number | null;
  versions: VersionAccumulator[];
};

function compareText(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function versionKey(sourceQuestionId: string | null, fingerprint: string): string {
  return sourceQuestionId === null
    ? `deleted:${fingerprint}`
    : `question:${sourceQuestionId}:${fingerprint}`;
}

function parseTimestamp(value: string): number {
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) {
    throw new RangeError(`latestAt không hợp lệ: ${value}`);
  }
  return timestamp;
}

function compareVersions(a: VersionAccumulator, b: VersionAccumulator): number {
  const timeDiff = parseTimestamp(b.row.latestAt) - parseTimestamp(a.row.latestAt);
  if (timeDiff !== 0) return timeDiff;

  const fingerprintDiff = compareText(a.row.fingerprint, b.row.fingerprint);
  if (fingerprintDiff !== 0) return fingerprintDiff;
  return compareText(a.row.text, b.row.text);
}

function mergeQuestionRow(
  existing: QuestionGroupRow,
  incoming: QuestionGroupRow,
): QuestionGroupRow {
  const examOrder =
    existing.examOrder === null
      ? incoming.examOrder
      : incoming.examOrder === null
        ? existing.examOrder
        : Math.min(existing.examOrder, incoming.examOrder);
  const latestAt =
    parseTimestamp(incoming.latestAt) > parseTimestamp(existing.latestAt)
      ? incoming.latestAt
      : existing.latestAt;

  return {
    ...existing,
    examOrder,
    attempts: existing.attempts + incoming.attempts,
    correct: existing.correct + incoming.correct,
    blank: existing.blank + incoming.blank,
    latestAt,
  };
}

export function buildQuestionStats(input: QuestionStatsInput): ExamQuestionStats {
  const versions = new Map<string, VersionAccumulator>();

  for (const row of input.questions) {
    parseTimestamp(row.latestAt);
    const key = versionKey(row.sourceQuestionId, row.fingerprint);
    const existing = versions.get(key);
    if (existing) {
      // Cùng khóa (sourceQuestionId, fingerprint) đến từ nhiều hàng thì cộng dồn số đếm.
      existing.row = mergeQuestionRow(existing.row, row);
    } else {
      versions.set(key, { row: { ...row }, options: new Map() });
    }
  }

  for (const option of input.options) {
    const version = versions.get(versionKey(option.sourceQuestionId, option.fingerprint));
    // Hai truy vấn đọc độc lập có thể lệch nhau khi một lượt vừa chốt; bỏ phương án mồ côi.
    if (!version) continue;
    // Khóa theo nội dung + đúng/sai vì sourceOptionId bị đổi mỗi lần sửa câu hỏi.
    const optionKey = `${option.text}\u0000${option.isCorrect ? '1' : '0'}`;
    const existing = version.options.get(optionKey);
    if (existing) {
      existing.picks += option.picks;
    } else {
      version.options.set(optionKey, {
        text: option.text,
        isCorrect: option.isCorrect,
        picks: option.picks,
      });
    }
  }

  const entities = new Map<string, EntityAccumulator>();
  for (const [key, version] of versions) {
    const row = version.row;
    const entityKey = row.sourceQuestionId === null ? key : `question:${row.sourceQuestionId}`;
    let entity = entities.get(entityKey);
    if (!entity) {
      entity = { entityKey, examOrder: row.examOrder, versions: [] };
      entities.set(entityKey, entity);
    }
    if (row.examOrder !== null) {
      entity.examOrder =
        entity.examOrder === null ? row.examOrder : Math.min(entity.examOrder, row.examOrder);
    }
    entity.versions.push(version);
  }

  const sortedEntities = Array.from(entities.values());
  for (const entity of sortedEntities) {
    entity.versions.sort(compareVersions);
  }
  sortedEntities.sort((a, b) => {
    if (a.examOrder !== null || b.examOrder !== null) {
      if (a.examOrder === null) return 1;
      if (b.examOrder === null) return -1;
      if (a.examOrder !== b.examOrder) return a.examOrder - b.examOrder;
    }

    const textDiff = compareText(a.versions[0].row.text, b.versions[0].row.text);
    if (textDiff !== 0) return textDiff;
    return compareText(a.entityKey, b.entityKey);
  });

  const questions: QuestionStat[] = [];
  let questionNumber = 0;
  for (const entity of sortedEntities) {
    questionNumber += 1;
    const versionCount = entity.versions.length;
    entity.versions.forEach((version, index) => {
      const row = version.row;
      const attempts = row.attempts;
      const correct = row.correct;
      const blank = row.blank;
      const wrong = attempts - correct - blank;

      const options: QuestionOptionStat[] = Array.from(version.options.values())
        .map((option) => ({
          text: option.text,
          isCorrect: option.isCorrect,
          picks: option.picks,
          rate: attempts > 0 ? option.picks / attempts : 0,
        }))
        .sort((a, b) => compareText(a.text, b.text) || Number(a.isCorrect) - Number(b.isCorrect));

      const wrongOptions = options.filter((option) => !option.isCorrect);
      const maxWrongPicks = wrongOptions.reduce((max, option) => Math.max(max, option.picks), 0);
      const topWrong: TopWrongStat | null =
        maxWrongPicks > 0
          ? {
              texts: wrongOptions
                .filter((option) => option.picks === maxWrongPicks)
                .map((option) => option.text)
                .sort(compareText),
              picks: maxWrongPicks,
              rate: attempts > 0 ? maxWrongPicks / attempts : 0,
            }
          : null;

      questions.push({
        key: versionKey(row.sourceQuestionId, row.fingerprint),
        questionNumber,
        text: row.text,
        type: row.type,
        points: row.points,
        versionIndex: index + 1,
        versionCount,
        sourceDeleted: row.sourceQuestionId === null,
        attempts,
        correct,
        wrong,
        blank,
        correctRate: attempts > 0 ? correct / attempts : 0,
        options,
        topWrong,
      });
    });
  }

  return { summary: { ...input.summary }, questions };
}
