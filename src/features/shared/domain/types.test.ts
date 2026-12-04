import { describe, expectTypeOf, it } from 'vitest';
import type {
  Attempt,
  AttemptQuestion,
  Exam,
  Result,
  StudentExam,
  User,
} from '@/features/shared/domain/types';

describe('DTO của học viên giữ nguyên tên field', () => {
  it('User giữ nguyên id, name, role', () => {
    expectTypeOf<User>().toEqualTypeOf<{
      id: string;
      name: string;
      role: 'STUDENT';
    }>();
  });

  it('Exam giữ nguyên questionCount, maxScore, maxAttempts', () => {
    expectTypeOf<Exam>().toEqualTypeOf<{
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
    }>();
  });

  it('Attempt giữ nguyên expiresAt, serverNow, answers, savedAt', () => {
    expectTypeOf<Attempt>().toEqualTypeOf<{
      id: string;
      examId: string;
      examTitle: string;
      status: 'IN_PROGRESS' | 'SUBMITTED' | 'EXPIRED';
      expiresAt: string;
      serverNow: string;
      currentQuestionIndex: number;
      lastClientSeq: number;
      answers: Record<string, string[]>;
      savedAt: Record<string, string>;
    }>();
  });

  it('AttemptQuestion giữ nguyên index, type, prompt, points, options', () => {
    expectTypeOf<AttemptQuestion>().toEqualTypeOf<{
      id: string;
      index: number;
      type: 'single' | 'multiple';
      prompt: string;
      points: number;
      options: { id: string; label: string }[];
    }>();
  });

  it('Result giữ nguyên score, breakdown, canReviewAnswers', () => {
    expectTypeOf<Result>().toEqualTypeOf<{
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
    }>();
  });

  it('StudentExam mang đủ dữ liệu cho danh sách đề và cảnh báo cửa sổ', () => {
    expectTypeOf<StudentExam>().toEqualTypeOf<{
      id: string;
      title: string;
      durationMinutes: number;
      questionCount: number;
      maxScore: number;
      maxAttempts: number;
      attemptsUsed: number;
      activeAttemptId: string | null;
      latestAttemptId: string | null;
      latestAttemptStatus: 'IN_PROGRESS' | 'SUBMITTED' | 'EXPIRED' | null;
      openAt: string;
      closeAt: string;
      status: 'upcoming' | 'open' | 'closed';
      windowClosesAt: string;
      serverNow: string;
      allowReview: boolean;
    }>();
  });
});
