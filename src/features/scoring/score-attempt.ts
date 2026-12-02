import type { QuestionType } from '@/constants/statuses';

export type ScoreQuestion = {
  id: string;
  type: QuestionType;
  points: number;
  correctOptionIds: string[];
};

export type ScoreResult = {
  score: number;
  maxScore: number;
  perQuestion: Map<string, boolean>;
};

/**
 * So sánh theo tập hợp: id trùng chỉ tính một lần, thứ tự không quan trọng.
 * Câu không có đáp án đúng luôn sai, kể cả khi thí sinh không chọn gì.
 */
function isSelectionCorrect(selected: readonly string[], correct: readonly string[]): boolean {
  const correctSet = new Set(correct);
  if (correctSet.size === 0) return false;

  const selectedSet = new Set(selected);
  if (selectedSet.size !== correctSet.size) return false;

  for (const optionId of selectedSet) {
    if (!correctSet.has(optionId)) return false;
  }

  return true;
}

/**
 * Chấm điểm all-or-nothing: đúng cả tập thì được trọn `points`, thiếu hoặc thừa
 * một đáp án thì 0 điểm. Không trừ điểm.
 */
export function scoreAttempt(
  questions: readonly ScoreQuestion[],
  answers: Readonly<Record<string, readonly string[]>>,
): ScoreResult {
  const perQuestion = new Map<string, boolean>();
  let score = 0;
  let maxScore = 0;

  for (const question of questions) {
    maxScore += question.points;

    const selected = answers[question.id] ?? [];
    const isCorrect = isSelectionCorrect(selected, question.correctOptionIds);
    perQuestion.set(question.id, isCorrect);

    if (isCorrect) score += question.points;
  }

  return { score, maxScore, perQuestion };
}
