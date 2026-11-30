'use client';

import { useState, type FormEvent } from 'react';
import { PageHeader } from '@/features/shared/components/PageHeader';
import { SectionCard } from '@/features/shared/components/SectionCard';
import { control, field, hint } from '@/features/shared/components/ui';
import type { Question } from '@/features/shared/domain/types';

const button = 'min-h-[44px] rounded-2xl px-4 text-sm';
const errorText = 'text-sm text-[var(--color-error)]';

type FormErrors = {
  title?: string;
  duration?: string;
  attempts?: string;
  time?: string;
};

export function ExamCreateForm({ questions }: { questions: Question[] }) {
  const [chosen, setChosen] = useState<string[]>([]);
  const [errors, setErrors] = useState<FormErrors>({});
  const [message, setMessage] = useState('');
  const points = questions.reduce(
    (sum, question) => sum + (chosen.includes(question.id) ? question.points : 0),
    0,
  );
  const toggle = (id: string) =>
    setChosen((list) =>
      list.includes(id)
        ? list.filter((item) => item !== id)
        : list.length < questions.length
          ? [...list, id]
          : list,
    );

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const duration = Number(data.get('duration'));
    const attempts = Number(data.get('attempts'));
    const opensAt = String(data.get('opensAt') ?? '');
    const closesAt = String(data.get('closesAt') ?? '');
    const nextErrors: FormErrors = {};

    if (!String(data.get('title') ?? '').trim()) {
      nextErrors.title = 'Tên đề thi là bắt buộc.';
    }
    if (!Number.isInteger(duration) || duration < 1 || duration > 480) {
      nextErrors.duration = 'Thời lượng phải là số nguyên từ 1 đến 480 phút.';
    }
    if (!Number.isInteger(attempts) || attempts < 1 || attempts > 10) {
      nextErrors.attempts = 'Số lượt tối đa phải là số nguyên từ 1 đến 10.';
    }
    if (!opensAt || !closesAt) {
      nextErrors.time = 'Cần nhập cả thời gian mở và đóng.';
    } else if (closesAt <= opensAt) {
      nextErrors.time = 'Thời gian đóng phải sau thời gian mở.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setMessage('');
      return;
    }
    setMessage(`Đã tạo đề thi (mô phỏng): ${chosen.length} câu, ${points} điểm.`);
  };

  return (
    <div className="space-y-4">
      <PageHeader title="Tạo đề thi" />
      <form noValidate onSubmit={submit} className="grid gap-4 md:grid-cols-2">
        <SectionCard title="Thông tin đề thi">
          <div className="space-y-3">
            <div>
              <label className={field}>
                Tên đề thi
                <input
                  name="title"
                  required
                  aria-invalid={Boolean(errors.title)}
                  aria-describedby={errors.title ? 'title-error' : undefined}
                  className={`${control} w-full`}
                />
              </label>
              {errors.title && (
                <p id="title-error" role="alert" className={errorText}>
                  {errors.title}
                </p>
              )}
            </div>
            <div>
              <label className={field}>
                Thời lượng (phút)
                <input
                  name="duration"
                  type="number"
                  min={1}
                  max={480}
                  step={1}
                  defaultValue={45}
                  aria-invalid={Boolean(errors.duration)}
                  aria-describedby={errors.duration ? 'duration-error' : undefined}
                  className={`${control} w-full`}
                />
              </label>
              {errors.duration && (
                <p id="duration-error" role="alert" className={errorText}>
                  {errors.duration}
                </p>
              )}
            </div>
            <div>
              <label className={field}>
                Số lượt tối đa
                <input
                  name="attempts"
                  type="number"
                  min={1}
                  max={10}
                  step={1}
                  defaultValue={1}
                  aria-invalid={Boolean(errors.attempts)}
                  aria-describedby={errors.attempts ? 'attempts-error' : undefined}
                  className={`${control} w-full`}
                />
              </label>
              {errors.attempts && (
                <p id="attempts-error" role="alert" className={errorText}>
                  {errors.attempts}
                </p>
              )}
            </div>
            <label className={field}>
              Mở lúc
              <input
                name="opensAt"
                type="datetime-local"
                aria-invalid={Boolean(errors.time)}
                aria-describedby={errors.time ? 'time-error' : undefined}
                className={`${control} w-full`}
              />
            </label>
            <div>
              <label className={field}>
                Đóng lúc
                <input
                  name="closesAt"
                  type="datetime-local"
                  aria-invalid={Boolean(errors.time)}
                  aria-describedby={errors.time ? 'time-error' : undefined}
                  className={`${control} w-full`}
                />
              </label>
              {errors.time && (
                <p id="time-error" role="alert" className={errorText}>
                  {errors.time}
                </p>
              )}
            </div>
            <p className={hint}>
              VR-02: 2-6 đáp án; VR-03: đúng 1 hoặc nhiều; VR-04: 1-100 điểm; VR-05: 0-5 tag; VR-06:
              1-480 phút; VR-07: 1-10 lượt; VR-08: closesAt &gt; opensAt; VR-09: tối đa{' '}
              {questions.length} câu trong ngân hàng.
            </p>
          </div>
        </SectionCard>
        <SectionCard title="Chọn câu hỏi">
          <div className="space-y-3">
            <fieldset className="space-y-2">
              <legend className="font-semibold text-[var(--color-neutral-900)]">
                Chọn câu hỏi
              </legend>
              {questions.map((question) => (
                <label
                  key={question.id}
                  className="flex min-h-[44px] items-center gap-3 rounded-2xl border p-2 text-sm"
                >
                  <input
                    type="checkbox"
                    checked={chosen.includes(question.id)}
                    onChange={() => toggle(question.id)}
                    className="ml-0.5 h-5 w-5 shrink-0 accent-[var(--color-primary)]"
                  />
                  <span>
                    {question.prompt} · {question.points} điểm
                  </span>
                </label>
              ))}
            </fieldset>
            <p role="status" className="text-sm">
              Đã chọn {chosen.length}/{questions.length} câu · Tổng {points} điểm
            </p>
            <button
              type="submit"
              className={`${button} bg-[var(--color-primary)] text-[var(--color-surface)]`}
            >
              Lưu đề thi
            </button>
            {message && (
              <p role="status" className="text-sm text-[var(--color-success)]">
                {message}
              </p>
            )}
          </div>
        </SectionCard>
      </form>
    </div>
  );
}
