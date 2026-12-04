export type ExamCardFacts = {
  status: 'upcoming' | 'open' | 'closed';
  attemptsUsed: number;
  maxAttempts: number;
  activeAttemptId: string | null;
  latestAttemptId: string | null;
  latestAttemptStatus: 'IN_PROGRESS' | 'SUBMITTED' | 'EXPIRED' | null;
};

export type ExamActionInput = {
  status: 'upcoming' | 'open' | 'closed';
  attemptsUsed: number;
  maxAttempts: number;
  activeAttemptId: string | null;
  latestAttemptId: string | null;
  latestAttemptStatus: 'IN_PROGRESS' | 'SUBMITTED' | 'EXPIRED' | null;
};

/** Chỉ cho bắt đầu khi đề đang mở và học viên còn lượt. */
export function canStartExam(exam: ExamCardFacts): boolean {
  return exam.status === 'open' && exam.attemptsUsed < exam.maxAttempts;
}

export function examActions(exam: ExamActionInput) {
  const resumeHref = exam.activeAttemptId ? `/attempts/${exam.activeAttemptId}` : null;
  const canStart = exam.status === 'open' && exam.attemptsUsed < exam.maxAttempts && !resumeHref;
  const resultHref =
    exam.latestAttemptId && exam.latestAttemptStatus && exam.latestAttemptStatus !== 'IN_PROGRESS'
      ? `/attempts/${exam.latestAttemptId}/result`
      : null;
  return { canStart, resumeHref, resultHref };
}

/** Nhãn lượt làm bài: ưu tiên trạng thái đóng, rồi số lượt còn lại, cuối cùng là đã dùng hết. */
export function attemptsBadge(exam: ExamCardFacts): string {
  if (exam.status === 'upcoming') return 'Sắp mở';
  if (exam.status === 'closed') return 'Đề đã đóng';
  if (canStartExam(exam)) {
    return `Còn ${exam.maxAttempts - exam.attemptsUsed}/${exam.maxAttempts} lượt`;
  }
  return `Đã dùng ${exam.attemptsUsed}/${exam.maxAttempts} lượt`;
}

/**
 * Cảnh báo cửa sổ đóng trước khi hết thời gian làm bài (HARD_CLOSE).
 * Trả `null` khi đề không mở hoặc còn đủ thời gian.
 */
export function examWindowNotice(exam: {
  status: 'upcoming' | 'open' | 'closed';
  durationMinutes: number;
  windowClosesAt: string;
  serverNow: string;
}): string | null {
  if (exam.status !== 'open') return null;
  const remainingSeconds = Math.floor(
    (Date.parse(exam.windowClosesAt) - Date.parse(exam.serverNow)) / 1000,
  );
  if (!Number.isFinite(remainingSeconds) || remainingSeconds <= 0) return null;
  if (remainingSeconds >= exam.durationMinutes * 60) return null;
  const minutes = Math.max(1, Math.floor(remainingSeconds / 60));
  return `Đề đóng sau ${minutes} phút, thời gian làm bài ngắn hơn ${exam.durationMinutes} phút.`;
}
