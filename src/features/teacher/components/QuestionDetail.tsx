'use client';

import Link from 'next/link';
import { useState } from 'react';
import { PageHeader } from '@/features/shared/components/PageHeader';
import { SectionCard } from '@/features/shared/components/SectionCard';
import { StatusBadge } from '@/features/shared/components/StatusBadge';
import type { Question } from '@/features/shared/domain/types';
import { QUESTION_TYPE_LABEL, getQuestionStatusConfig } from '@/constants/statuses';

const button =
  'min-h-[44px] rounded-2xl bg-[var(--color-primary)] px-4 text-sm text-[var(--color-surface)]';

export function QuestionDetail({ question }: { question: Question }) {
  const [message, setMessage] = useState('');
  const inputType = question.type === 'MULTI' ? 'checkbox' : 'radio';
  const status = getQuestionStatusConfig(question.archived);

  return (
    <div className="space-y-4">
      <PageHeader title="Chi tiết câu hỏi" />
      <SectionCard title="Nội dung câu hỏi">
        <div className="space-y-4">
          <p className="text-base font-medium">{question.prompt}</p>
          <p className="text-sm text-[var(--color-neutral-600)]">
            Loại: {QUESTION_TYPE_LABEL[question.type]} · Điểm: {question.points} · Tag:{' '}
            {question.tags.join(', ')}
          </p>
          <p className="flex flex-wrap items-center gap-2 text-sm text-[var(--color-neutral-600)]">
            Trạng thái:
            <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
          </p>
          <fieldset className="space-y-2">
            <legend className="font-semibold">Đáp án</legend>
            {question.options.map(({ id, label, isCorrect }) => (
              <label key={id} className="flex min-h-[44px] gap-3 border-b text-sm">
                <input type={inputType} defaultChecked={isCorrect} disabled className="h-5 w-5" />
                <span>{label}</span>
                {isCorrect && (
                  <span className="ml-auto text-xs text-[var(--color-success)]">✓ Đáp án đúng</span>
                )}
              </label>
            ))}
          </fieldset>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setMessage('Sửa: đang mô phỏng')}
              className={button}
            >
              Sửa
            </button>
            <Link
              href="/teacher/questions"
              className="inline-flex min-h-[44px] items-center rounded-2xl border px-4 text-sm"
            >
              Quay lại
            </Link>
          </div>
          {message && (
            <p role="status" className="text-sm text-[var(--color-primary)]">
              {message}
            </p>
          )}
        </div>
      </SectionCard>
    </div>
  );
}
