import { describe, expect, it } from 'vitest';
import {
  ACCOUNT_STATUS_CONFIG,
  ATTEMPT_STATUS_CONFIG,
  EXAM_AVAILABILITY_CONFIG,
  EXAM_STATUS_CONFIG,
  QUESTION_STATUS_CONFIG,
  QUESTION_TYPE_LABEL,
  UNKNOWN_STATUS_CONFIG,
  accountStatus,
  attemptStatus,
  examStatus,
  getAccountStatusConfig,
  getAttemptStatusConfig,
  getExamStatusConfig,
  getQuestionStatusConfig,
  isAccountStatus,
  isAttemptStatus,
  isExamStatus,
  isQuestionStatus,
  isQuestionType,
  questionStatus,
  questionType,
} from '@/constants/statuses';

describe('giá trị trạng thái', () => {
  it('giữ đúng tập giá trị enum', () => {
    expect(Object.values(accountStatus)).toEqual(['ACTIVE', 'LOCKED']);
    expect(Object.values(examStatus)).toEqual(['OPEN', 'CLOSED']);
    expect(Object.values(questionStatus)).toEqual(['ACTIVE', 'ARCHIVED']);
    expect(Object.values(attemptStatus)).toEqual(['IN_PROGRESS', 'SUBMITTED', 'EXPIRED']);
    expect(Object.values(questionType)).toEqual(['SINGLE', 'MULTI']);
  });

  it('guard chỉ nhận giá trị hợp lệ', () => {
    expect(isAccountStatus('LOCKED')).toBe(true);
    expect(isAccountStatus('BANNED')).toBe(false);
    expect(isAccountStatus(null)).toBe(false);
    expect(isExamStatus('open')).toBe(false);
    expect(isQuestionStatus('ARCHIVED')).toBe(true);
    expect(isAttemptStatus('EXPIRED')).toBe(true);
    expect(isAttemptStatus('DONE')).toBe(false);
    expect(isQuestionType('MULTI')).toBe(true);
    expect(isQuestionType('single')).toBe(false);
  });
});

describe('nhãn tiếng Việt khớp UI hiện tại', () => {
  it('tài khoản', () => {
    expect(getAccountStatusConfig(false)).toEqual({ label: 'Đang dùng', tone: 'success' });
    expect(getAccountStatusConfig(true)).toEqual({ label: 'Đã khóa', tone: 'danger' });
  });

  it('đề thi', () => {
    expect(getExamStatusConfig('upcoming')).toEqual({ label: 'Sắp mở', tone: 'warning' });
    expect(getExamStatusConfig('open')).toEqual({ label: 'Đang mở', tone: 'success' });
    expect(getExamStatusConfig('closed')).toEqual({ label: 'Đã đóng', tone: 'neutral' });
  });

  it('câu hỏi', () => {
    expect(getQuestionStatusConfig(false)).toEqual({ label: 'Đang dùng', tone: 'success' });
    expect(getQuestionStatusConfig(true)).toEqual({ label: 'Đã lưu trữ', tone: 'warning' });
  });

  it('lượt làm', () => {
    expect(getAttemptStatusConfig('IN_PROGRESS')).toEqual({ label: 'Đang làm', tone: 'neutral' });
    expect(getAttemptStatusConfig('SUBMITTED')).toEqual({ label: 'Đã nộp', tone: 'success' });
    expect(getAttemptStatusConfig('EXPIRED')).toEqual({ label: 'Quá hạn', tone: 'warning' });
  });

  it('loại câu', () => {
    expect(QUESTION_TYPE_LABEL.SINGLE).toBe('Một đáp án');
    expect(QUESTION_TYPE_LABEL.MULTI).toBe('Nhiều đáp án');
  });

  it('giá trị lạ rơi về cấu hình không rõ', () => {
    expect(getAttemptStatusConfig('PENDING' as never)).toEqual(UNKNOWN_STATUS_CONFIG);
    expect(UNKNOWN_STATUS_CONFIG).toEqual({ label: 'Không rõ', tone: 'neutral' });
  });

  it('config map có đủ khóa', () => {
    expect(Object.keys(ACCOUNT_STATUS_CONFIG)).toEqual(['ACTIVE', 'LOCKED']);
    expect(Object.keys(EXAM_STATUS_CONFIG)).toEqual(['OPEN', 'CLOSED']);
    expect(Object.keys(EXAM_AVAILABILITY_CONFIG)).toEqual(['upcoming', 'open', 'closed']);
    expect(Object.keys(QUESTION_STATUS_CONFIG)).toEqual(['ACTIVE', 'ARCHIVED']);
    expect(Object.keys(ATTEMPT_STATUS_CONFIG)).toEqual(['IN_PROGRESS', 'SUBMITTED', 'EXPIRED']);
  });
});
