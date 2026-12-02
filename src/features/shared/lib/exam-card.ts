import type { Exam } from '@/features/shared/domain/types';

type ExamCardFacts = Pick<Exam, 'status' | 'attemptsUsed' | 'maxAttempts'>;

/** Chỉ cho bắt đầu khi đề đang mở và học viên còn lượt. */
export function canStartExam(exam: ExamCardFacts): boolean {
  return exam.status === 'open' && exam.attemptsUsed < exam.maxAttempts;
}

/** Nhãn lượt làm bài: ưu tiên trạng thái đóng, rồi số lượt còn lại, cuối cùng là đã dùng hết. */
export function attemptsBadge(exam: ExamCardFacts): string {
  if (exam.status === 'closed') return 'Đề đã đóng';
  if (canStartExam(exam)) {
    return `Còn ${exam.maxAttempts - exam.attemptsUsed}/${exam.maxAttempts} lượt`;
  }
  return `Đã dùng ${exam.attemptsUsed}/${exam.maxAttempts} lượt`;
}
