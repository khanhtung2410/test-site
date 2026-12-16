'use client';

import { useActionState, useState, type FormEvent } from 'react';
import { saveExamAction } from '@/features/exams/actions';
import { initialActionState } from '@/features/shared/action-state';
import { PageHeader } from '@/features/shared/components/PageHeader';
import { SectionCard } from '@/features/shared/components/SectionCard';
import { control, field, hint } from '@/features/shared/components/ui';
import type { Question } from '@/features/shared/domain/types';

type ExamFormExam = {
  id?: string;
  title?: string;
  durationMinutes?: number;
  maxAttempts?: number;
  allowReview?: boolean;
  opensAt?: string;
  closesAt?: string;
  questionIds?: string[];
  classIds?: string[];
};

type Errors = {
  title?: string;
  durationMinutes?: string;
  maxAttempts?: string;
  time?: string;
  questionIds?: string;
};

const button = 'min-h-[44px] rounded-2xl px-4 text-sm';
const errorText = 'text-sm text-[var(--color-error)]';

function toDateTimeLocal(value?: string) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value.slice(0, 16);
  const offsetMs = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

export function ExamCreateForm({
  questions,
  classes,
  exam,
}: {
  questions: Question[];
  classes: { id: string; name: string }[];
  exam?: ExamFormExam;
}) {
  const [state, action, pending] = useActionState(saveExamAction, initialActionState);
  const [chosen, setChosen] = useState<string[]>(exam?.questionIds ?? []);
  const [errors, setErrors] = useState<Errors>({});
  const points = questions.reduce((sum, q) => sum + (chosen.includes(q.id) ? q.points : 0), 0);
  const toggle = (id: string) =>
    setChosen((list) => (list.includes(id) ? list.filter((item) => item !== id) : [...list, id]));

  const submit = (event: FormEvent<HTMLFormElement>) => {
    const data = new FormData(event.currentTarget);
    const next: Errors = {};
    const title = String(data.get('title') ?? '').trim();
    const duration = Number(data.get('durationMinutes'));
    const maxAttempts = Number(data.get('maxAttempts'));
    const opensAt = String(data.get('opensAt') ?? '');
    const closesAt = String(data.get('closesAt') ?? '');
    if (!title) next.title = 'Tên đề thi là bắt buộc.';
    if (!Number.isInteger(duration) || duration < 1 || duration > 480) {
      next.durationMinutes = 'Thời lượng phải là số nguyên từ 1 đến 480 phút.';
    }
    if (!Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 10) {
      next.maxAttempts = 'Số lượt tối đa phải là số nguyên từ 1 đến 10.';
    }
    if (!opensAt || !closesAt) next.time = 'Cần nhập cả thời gian mở và đóng.';
    else if (closesAt <= opensAt) next.time = 'Thời gian đóng phải sau thời gian mở.';
    if (chosen.length === 0) next.questionIds = 'Cần chọn ít nhất 1 câu hỏi.';
    setErrors(next);
    if (Object.keys(next).length > 0) event.preventDefault();
  };

  const merged = {
    ...state.fieldErrors,
    ...Object.fromEntries(
      Object.entries(errors)
        .filter(([, v]) => v)
        .map(([k, v]) => [k, [v as string]]),
    ),
  };

  return (
    <div className="space-y-4">
      <PageHeader title={exam?.id ? 'Sửa đề thi' : 'Tạo đề thi'} />
      <form action={action} noValidate onSubmit={submit} className="grid gap-4 md:grid-cols-2">
        {exam?.id && <input type="hidden" name="examId" value={exam.id} />}
        <SectionCard title="Thông tin đề thi">
          <div className="space-y-3">
            <div>
              <label className={field}>
                Tên đề thi
                <input
                  name="title"
                  required
                  defaultValue={exam?.title}
                  aria-invalid={Boolean(merged.title)}
                  aria-describedby={merged.title ? 'title-error' : undefined}
                  className={`${control} w-full`}
                />
              </label>
              {merged.title && (
                <p id="title-error" role="alert" className={errorText}>
                  {merged.title.join(' ')}
                </p>
              )}
            </div>
            <div>
              <label className={field}>
                Thời lượng (phút)
                <input
                  name="durationMinutes"
                  type="number"
                  min={1}
                  max={480}
                  step={1}
                  defaultValue={exam?.durationMinutes ?? 45}
                  aria-invalid={Boolean(merged.durationMinutes)}
                  aria-describedby={merged.durationMinutes ? 'duration-error' : undefined}
                  className={`${control} w-full`}
                />
              </label>
              {merged.durationMinutes && (
                <p id="duration-error" role="alert" className={errorText}>
                  {merged.durationMinutes.join(' ')}
                </p>
              )}
            </div>
            <div>
              <label className={field}>
                Số lượt tối đa
                <input
                  name="maxAttempts"
                  type="number"
                  min={1}
                  max={10}
                  step={1}
                  defaultValue={exam?.maxAttempts ?? 1}
                  aria-invalid={Boolean(merged.maxAttempts)}
                  aria-describedby={merged.maxAttempts ? 'attempts-error' : undefined}
                  className={`${control} w-full`}
                />
              </label>
              {merged.maxAttempts && (
                <p id="attempts-error" role="alert" className={errorText}>
                  {merged.maxAttempts.join(' ')}
                </p>
              )}
            </div>
            <label className={field}>
              Mở lúc
              <input
                name="opensAt"
                type="datetime-local"
                defaultValue={toDateTimeLocal(exam?.opensAt)}
                aria-invalid={Boolean(merged.time || merged.opensAt)}
                aria-describedby={merged.time || merged.opensAt ? 'time-error' : undefined}
                className={`${control} w-full`}
              />
            </label>
            <div>
              <label className={field}>
                Đóng lúc
                <input
                  name="closesAt"
                  type="datetime-local"
                  defaultValue={toDateTimeLocal(exam?.closesAt)}
                  aria-invalid={Boolean(merged.time || merged.closesAt)}
                  aria-describedby={merged.time || merged.closesAt ? 'time-error' : undefined}
                  className={`${control} w-full`}
                />
              </label>
              {(merged.time || merged.opensAt || merged.closesAt) && (
                <p id="time-error" role="alert" className={errorText}>
                  {(merged.time ?? merged.opensAt ?? merged.closesAt ?? []).join(' ')}
                </p>
              )}
            </div>
            <label className="flex min-h-[44px] items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="allowReview"
                defaultChecked={exam?.allowReview ?? false}
                className="h-5 w-5 accent-[var(--color-primary)]"
              />
              Cho phép xem lại sau khi nộp
            </label>
            <fieldset className="space-y-2">
              <legend className="font-semibold text-[var(--color-neutral-900)]">
                Lớp được gán
              </legend>
              {classes.length === 0 ? (
                <p className={hint}>Chưa có lớp. Tạo lớp ở mục Lớp học trước khi gán đề.</p>
              ) : (
                classes.map((item) => (
                  <label
                    key={item.id}
                    className="flex min-h-[44px] items-center gap-3 rounded-2xl border p-2 text-sm"
                  >
                    <input
                      type="checkbox"
                      name="classIds"
                      value={item.id}
                      defaultChecked={exam?.classIds?.includes(item.id)}
                      className="ml-0.5 h-5 w-5 shrink-0 accent-[var(--color-primary)]"
                    />
                    <span>{item.name}</span>
                  </label>
                ))
              )}
              <p className={hint}>Để trống nếu muốn mọi học viên thấy đề.</p>
            </fieldset>
            <p className={hint}>
              VR-06: 1-480 phút; VR-07: 1-10 lượt; VR-08: closesAt &gt; opensAt; VR-09: tối đa 100
              câu.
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
                    name="questionIds"
                    value={question.id}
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
            {merged.questionIds && (
              <p id="questions-error" role="alert" className={errorText}>
                {merged.questionIds.join(' ')}
              </p>
            )}
            <p role="status" className="text-sm">
              Đã chọn {chosen.length}/{questions.length} câu · Tổng {points} điểm
            </p>
            <button
              type="submit"
              disabled={pending}
              className={`${button} bg-[var(--color-primary)] text-[var(--color-surface)]`}
            >
              {pending ? 'Đang lưu...' : 'Lưu đề thi'}
            </button>
            {state.message && (
              <p
                role={state.ok ? 'status' : 'alert'}
                className={`text-sm ${state.ok ? 'text-[var(--color-success)]' : errorText}`}
              >
                {state.message}
              </p>
            )}
          </div>
        </SectionCard>
      </form>
    </div>
  );
}
