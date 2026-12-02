import type { StatusConfig } from '@/constants/statuses';
import { getQuestionStatusConfig } from '@/constants/statuses';
import type { Question } from '@/features/shared/domain/types';

export function collectTags(questions: readonly Question[]): string[] {
  return [...new Set(questions.flatMap((question) => question.tags))].sort();
}

export function filterQuestions(
  questions: readonly Question[],
  query: string,
  tag: string,
): Question[] {
  const normalizedQuery = query.trim();
  return questions.filter(
    (question) =>
      (tag === 'all' || question.tags.includes(tag)) && question.prompt.includes(normalizedQuery),
  );
}

export function questionStatus(
  question: Question,
  hiddenIds: readonly string[],
): StatusConfig {
  return getQuestionStatusConfig(hiddenIds.includes(question.id) || question.archived);
}
