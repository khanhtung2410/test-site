export type SelectionMode = 'single' | 'multiple';

/**
 * Trả về mảng chọn mới, không sửa `current`.
 * `single` thay toàn bộ lựa chọn, `multiple` bật hoặc tắt một id.
 */
export function toggleSelection(
  current: readonly string[],
  optionId: string,
  mode: SelectionMode,
): string[] {
  if (mode === 'single') return [optionId];
  return current.includes(optionId)
    ? current.filter((value) => value !== optionId)
    : [...current, optionId];
}

/**
 * Vị trí 0-based của các câu đã có đáp án, dùng cho navigator.
 */
export function answeredPositions(
  questions: readonly { id: string; index: number }[],
  answers: Readonly<Record<string, readonly string[]>>,
): number[] {
  return questions.flatMap((question) =>
    (answers[question.id] ?? []).length ? [question.index - 1] : [],
  );
}

/**
 * Số câu 1-based chưa có đáp án, dùng cho hộp thoại nộp bài.
 * Một id có mặt nhưng mảng rỗng vẫn tính là chưa trả lời.
 */
export function unansweredNumbers(
  questions: readonly { id: string; index: number }[],
  answers: Readonly<Record<string, readonly string[]>>,
): number[] {
  return questions.flatMap((question) =>
    (answers[question.id] ?? []).length ? [] : [question.index],
  );
}
