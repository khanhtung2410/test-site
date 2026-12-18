'use client';

import Link from 'next/link';
import { useActionState, useRef, useState } from 'react';
import { isQuestionType, type QuestionType } from '@/constants/statuses';
import type { Question } from '@/features/shared/domain/types';
import { initialActionState } from '@/features/shared/action-state';
import { saveQuestionAction } from '@/features/questions/actions';
import { control, field, primaryButton, secondaryButton } from '@/features/shared/components/ui';

type OptionState = { id: string; label: string; isCorrect: boolean };

function normalizeSingle(options: OptionState[]) {
  let lastCorrect = -1;
  for (let index = options.length - 1; index >= 0; index -= 1) {
    if (options[index]?.isCorrect) {
      lastCorrect = index;
      break;
    }
  }
  return options.map((option, index) => ({ ...option, isCorrect: index === lastCorrect }));
}

export function QuestionEditor({ question }: { question?: Question }) {
  const [state, formAction, pending] = useActionState(saveQuestionAction, initialActionState);
  const [options, setOptions] = useState<OptionState[]>(
    question?.options.length
      ? question.options.map((option) => ({
          id: option.id,
          label: option.label,
          isCorrect: option.isCorrect,
        }))
      : [
          { id: 'new-0', label: '', isCorrect: false },
          { id: 'new-1', label: '', isCorrect: false },
        ],
  );
  const nextOptionId = useRef(options.length);
  const [type, setType] = useState<QuestionType>(question?.type ?? 'SINGLE');

  function changeType(nextType: QuestionType) {
    setType(nextType);
    if (nextType === 'SINGLE') setOptions((current) => normalizeSingle(current));
  }

  function toggleCorrect(index: number, checked: boolean) {
    setOptions((current) =>
      current.map((option, optionIndex) => {
        if (optionIndex !== index) {
          if (type === 'SINGLE' && checked) return { ...option, isCorrect: false };
          return option;
        }
        return { ...option, isCorrect: checked };
      }),
    );
  }

  function changeLabel(index: number, label: string) {
    setOptions((current) =>
      current.map((option, optionIndex) => (optionIndex === index ? { ...option, label } : option)),
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      {question && <input type="hidden" name="questionId" value={question.id} />}
      <label className={field}>
        Nội dung câu hỏi
        <textarea
          name="text"
          defaultValue={question?.prompt}
          required
          maxLength={2000}
          rows={4}
          className={`${control} w-full`}
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={field}>
          Loại câu hỏi
          <select
            name="type"
            value={type}
            onChange={(event) => {
              if (isQuestionType(event.target.value)) changeType(event.target.value);
            }}
            className={control}
          >
            <option value="SINGLE">Một đáp án</option>
            <option value="MULTI">Nhiều đáp án</option>
          </select>
        </label>
        <label className={field}>
          Điểm
          <input
            name="points"
            type="number"
            min={1}
            max={100}
            step={1}
            defaultValue={question?.points ?? 1}
            required
            className={control}
          />
        </label>
      </div>
      <fieldset className="space-y-2">
        <legend className="font-semibold">Đáp án, đánh dấu đáp án đúng</legend>
        {options.map((option, index) => (
          <div key={option.id} className="flex items-center gap-2">
            <input
              type={type === 'SINGLE' ? 'radio' : 'checkbox'}
              name="correctIndexes"
              value={index}
              checked={option.isCorrect}
              onChange={(event) => toggleCorrect(index, event.target.checked)}
              aria-label={`Đáp án ${index + 1} đúng`}
              className="h-5 w-5 accent-[var(--color-primary)]"
            />
            <input
              name="options"
              type="text"
              value={option.label}
              onChange={(event) => changeLabel(index, event.target.value)}
              minLength={1}
              maxLength={500}
              required
              aria-label={`Nội dung đáp án ${index + 1}`}
              className={`${control} flex-1`}
            />
            {options.length > 2 && (
              <button
                type="button"
                aria-label={`Xóa đáp án ${index + 1}`}
                onClick={() =>
                  setOptions((current) => current.filter((item) => item.id !== option.id))
                }
                className={control}
              >
                Xóa
              </button>
            )}
          </div>
        ))}
        {options.length < 6 && (
          <button
            type="button"
            onClick={() =>
              setOptions((current) => [
                ...current,
                { id: `new-${nextOptionId.current++}`, label: '', isCorrect: false },
              ])
            }
            className={control}
          >
            Thêm đáp án
          </button>
        )}
      </fieldset>
      <label className={field}>
        Tag, cách nhau bằng dấu phẩy
        <input
          name="tags"
          defaultValue={question?.tags.join(', ')}
          maxLength={160}
          className={`${control} w-full`}
        />
      </label>
      {state.message && (
        <p role={state.ok ? 'status' : 'alert'} className="text-sm">
          {state.message}
        </p>
      )}
      {Object.entries(state.fieldErrors).map(([name, errors]) => (
        <p key={name} role="alert" className="text-sm text-[var(--color-error)]">
          {errors.join(' ')}
        </p>
      ))}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? 'Đang lưu...' : 'Lưu câu hỏi'}
        </button>
        <Link href="/teacher/questions" className={secondaryButton}>
          Hủy
        </Link>
      </div>
    </form>
  );
}
