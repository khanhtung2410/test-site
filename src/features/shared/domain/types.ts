import type { Role } from '@/constants/roles';
import type { AttemptStatus, ExamAvailabilityStatus, QuestionType } from '@/constants/statuses';

export interface User {
  id: string;
  name: string;
  role: 'STUDENT';
}

export interface Exam {
  id: string;
  title: string;
  durationMinutes: number;
  questionCount: number;
  maxScore: number;
  maxAttempts: number;
  attemptsUsed: number;
  openAt: string;
  closeAt: string;
  status: 'open' | 'closed';
}

export interface Attempt {
  id: string;
  examId: string;
  examTitle: string;
  status: AttemptStatus;
  expiresAt: string;
  serverNow: string;
  currentQuestionIndex: number;
  /** Số thứ tự lớn nhất máy chủ đã nhận cho bài làm này, dùng làm mốc cho clientSeq. */
  lastClientSeq: number;
  answers: Record<string, string[]>;
  savedAt: Record<string, string>;
}

export interface AttemptQuestion {
  id: string;
  index: number;
  type: 'single' | 'multiple';
  prompt: string;
  points: number;
  options: { id: string; label: string }[];
}

export interface StudentExam {
  id: string;
  title: string;
  durationMinutes: number;
  questionCount: number;
  maxScore: number;
  maxAttempts: number;
  attemptsUsed: number;
  activeAttemptId: string | null;
  latestAttemptId: string | null;
  latestAttemptStatus: AttemptStatus | null;
  openAt: string;
  closeAt: string;
  status: ExamAvailabilityStatus;
  windowClosesAt: string;
  serverNow: string;
  allowReview: boolean;
}

export interface Result {
  attemptId: string;
  status: 'SUBMITTED' | 'EXPIRED';
  examTitle: string;
  score: number;
  maxScore: number;
  submittedAt: string;
  correctCount: number | null;
  wrongCount: number | null;
  durationSeconds: number;
  revealAt: string;
  breakdown: {
    questionId: string;
    prompt: string;
    chosen: string[];
    correctAnswers: string[];
    correct: boolean;
    awarded: number;
  }[];
  canReviewAnswers: boolean;
}

export interface QuestionOption {
  id: string;
  label: string;
  isCorrect: boolean;
}

export interface Question {
  id: string;
  prompt: string;
  type: QuestionType;
  points: number;
  tags: string[];
  options: QuestionOption[];
  archived: boolean;
}

export interface ExamDetail {
  id: string;
  title: string;
  durationMinutes: number;
  maxScore: number;
  opensAt: string;
  closesAt: string;
  status: ExamAvailabilityStatus;
  questionIds: string[];
  classIds?: string[];
  allowReview?: boolean;
  maxAttempts?: number;
}

export interface ResultRow {
  id: string;
  studentName: string;
  status: 'SUBMITTED' | 'EXPIRED';
  score: number | null;
  submittedAt: string;
}

// Tài khoản quản trị: type riêng, không dùng lại type User của học viên.
export interface UserAccount {
  id: string;
  name: string;
  username: string;
  role: Role;
  locked: boolean;
}
