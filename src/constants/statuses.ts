export type StatusTone = 'success' | 'warning' | 'danger' | 'neutral';

export type StatusConfig = { label: string; tone: StatusTone };

export const accountStatus = {
  ACTIVE: 'ACTIVE',
  LOCKED: 'LOCKED',
} as const;

export type AccountStatus = (typeof accountStatus)[keyof typeof accountStatus];

export const ACCOUNT_STATUS_CONFIG: Record<AccountStatus, StatusConfig> = {
  ACTIVE: { label: 'Đang dùng', tone: 'success' },
  LOCKED: { label: 'Đã khóa', tone: 'danger' },
};

export type ExamAvailabilityStatus = 'upcoming' | 'open' | 'closed';

export const examStatus = {
  OPEN: 'OPEN',
  CLOSED: 'CLOSED',
} as const;

export type ExamStatus = (typeof examStatus)[keyof typeof examStatus];

export const EXAM_STATUS_CONFIG: Record<ExamStatus, StatusConfig> = {
  OPEN: { label: 'Đang mở', tone: 'success' },
  CLOSED: { label: 'Đã đóng', tone: 'neutral' },
};

export const EXAM_AVAILABILITY_CONFIG: Record<ExamAvailabilityStatus, StatusConfig> = {
  upcoming: { label: 'Sắp mở', tone: 'warning' },
  open: { label: 'Đang mở', tone: 'success' },
  closed: { label: 'Đã đóng', tone: 'neutral' },
};

export function getExamStatusConfig(status: ExamAvailabilityStatus): StatusConfig {
  return EXAM_AVAILABILITY_CONFIG[status];
}

export const questionStatus = {
  ACTIVE: 'ACTIVE',
  ARCHIVED: 'ARCHIVED',
} as const;

export type QuestionStatus = (typeof questionStatus)[keyof typeof questionStatus];

export const QUESTION_STATUS_CONFIG: Record<QuestionStatus, StatusConfig> = {
  ACTIVE: { label: 'Đang dùng', tone: 'success' },
  ARCHIVED: { label: 'Đã lưu trữ', tone: 'warning' },
};

export const attemptStatus = {
  IN_PROGRESS: 'IN_PROGRESS',
  SUBMITTED: 'SUBMITTED',
  EXPIRED: 'EXPIRED',
} as const;

export type AttemptStatus = (typeof attemptStatus)[keyof typeof attemptStatus];

export const ATTEMPT_STATUS_CONFIG: Record<AttemptStatus, StatusConfig> = {
  IN_PROGRESS: { label: 'Đang làm', tone: 'neutral' },
  SUBMITTED: { label: 'Đã nộp', tone: 'success' },
  EXPIRED: { label: 'Quá hạn', tone: 'warning' },
};

export const questionType = {
  SINGLE: 'SINGLE',
  MULTI: 'MULTI',
} as const;

export type QuestionType = (typeof questionType)[keyof typeof questionType];

export const QUESTION_TYPE_LABEL: Record<QuestionType, string> = {
  SINGLE: 'Một đáp án',
  MULTI: 'Nhiều đáp án',
};

export const UNKNOWN_STATUS_CONFIG: StatusConfig = { label: 'Không rõ', tone: 'neutral' };

function hasValue(values: readonly string[], value: unknown): value is string {
  return typeof value === 'string' && values.includes(value);
}

export function isAccountStatus(value: unknown): value is AccountStatus {
  return hasValue(Object.values(accountStatus), value);
}

export function isExamStatus(value: unknown): value is ExamStatus {
  return hasValue(Object.values(examStatus), value);
}

export function isQuestionStatus(value: unknown): value is QuestionStatus {
  return hasValue(Object.values(questionStatus), value);
}

export function isAttemptStatus(value: unknown): value is AttemptStatus {
  return hasValue(Object.values(attemptStatus), value);
}

export function isQuestionType(value: unknown): value is QuestionType {
  return hasValue(Object.values(questionType), value);
}

export function getAccountStatusConfig(locked: boolean): StatusConfig {
  return ACCOUNT_STATUS_CONFIG[locked ? accountStatus.LOCKED : accountStatus.ACTIVE];
}

export function getQuestionStatusConfig(archived: boolean): StatusConfig {
  return QUESTION_STATUS_CONFIG[archived ? questionStatus.ARCHIVED : questionStatus.ACTIVE];
}

export function getAttemptStatusConfig(status: AttemptStatus): StatusConfig {
  if (!isAttemptStatus(status)) return UNKNOWN_STATUS_CONFIG;
  return ATTEMPT_STATUS_CONFIG[status];
}
