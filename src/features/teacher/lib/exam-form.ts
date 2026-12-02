import type { Question } from '@/features/shared/domain/types';

export type ExamDraft = {
  title: string;
  duration: string;
  attempts: string;
  opensAt: string;
  closesAt: string;
  questionIds: readonly string[];
};

export type ExamFormErrors = {
  title?: string;
  duration?: string;
  attempts?: string;
  time?: string;
  questions?: string;
};

export function validateExamDraft(draft: ExamDraft, bankSize: number): ExamFormErrors {
  const errors: ExamFormErrors = {};
  const duration = Number(draft.duration);
  const attempts = Number(draft.attempts);

  if (!draft.title.trim()) {
    errors.title = 'Tên đề thi là bắt buộc.';
  }
  if (!Number.isInteger(duration) || duration < 1 || duration > 480) {
    errors.duration = 'Thời lượng phải là số nguyên từ 1 đến 480 phút.';
  }
  if (!Number.isInteger(attempts) || attempts < 1 || attempts > 10) {
    errors.attempts = 'Số lượt tối đa phải là số nguyên từ 1 đến 10.';
  }
  if (!draft.opensAt || !draft.closesAt) {
    errors.time = 'Cần nhập cả thời gian mở và đóng.';
  } else if (draft.closesAt <= draft.opensAt) {
    errors.time = 'Thời gian đóng phải sau thời gian mở.';
  }

  if (draft.questionIds.length === 0) {
    errors.questions = 'Cần chọn ít nhất 1 câu hỏi.';
  } else if (new Set(draft.questionIds).size !== draft.questionIds.length) {
    errors.questions = 'Không được chọn trùng câu hỏi.';
  } else if (draft.questionIds.length > 100) {
    errors.questions = 'Số câu chọn không được vượt quá 100.';
  } else if (draft.questionIds.length > bankSize) {
    errors.questions = 'Số câu chọn không được vượt quá ngân hàng câu hỏi.';
  }

  return errors;
}

export function sumPoints(
  questions: readonly Pick<Question, 'id' | 'points'>[],
  chosenIds: readonly string[],
): number {
  return questions.reduce(
    (sum, question) => sum + (chosenIds.includes(question.id) ? question.points : 0),
    0,
  );
}
