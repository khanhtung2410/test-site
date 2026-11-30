'use client';

import { useState } from 'react';
import { notFound, useRouter } from 'next/navigation';
import { AttemptHeader } from '@/features/attempts/components/AttemptHeader';
import { QuestionNavigator } from '@/features/attempts/components/QuestionNavigator';
import { ModalDialog } from '@/features/attempts/components/ModalDialog';
import { QuestionOptions } from '@/features/attempts/components/QuestionOptions';
import { SubmitDialog } from '@/features/attempts/components/SubmitDialog';
import { getMockAttempt, getMockQuestions } from '@/features/attempts/mocks/attempts';
import { primaryButton, secondaryButton } from '@/features/shared/components/ui';

type Props = { attemptId: string; view: string };

const shade = 'fixed inset-0 bg-[var(--color-neutral-900)]/50';
const sheet =
  'fixed inset-x-0 bottom-0 z-50 max-h-[75vh] overflow-y-auto rounded-t-2xl border-t border-[var(--color-neutral-200)] bg-[var(--color-surface)] p-4 md:static md:z-auto md:max-h-none md:w-80 md:shrink-0 md:rounded-none md:border-0 md:bg-transparent md:p-0';
const navButton = `${secondaryButton} disabled:opacity-50`;

export function AttemptView({ attemptId, view }: Props) {
  const router = useRouter();
  const attempt = getMockAttempt(attemptId);
  const [index, setIndex] = useState(attempt?.currentQuestionIndex ?? 0);
  const [answers, setAnswers] = useState<Record<string, string[]>>(attempt?.answers ?? {});
  const [flagged, setFlagged] = useState<number[]>([4]);
  const [saved, setSaved] = useState(true);
  const [navOpen, setNavOpen] = useState(false);
  const [submitOpen, setSubmitOpen] = useState(false);
  if (!attempt) notFound();

  const questions = getMockQuestions(attempt);
  const question = questions[index];
  const answered = questions.flatMap((item) =>
    (answers[item.id] ?? []).length ? [item.index - 1] : [],
  );
  const unanswered = questions.flatMap((item) =>
    (answers[item.id] ?? []).length ? [] : [item.index],
  );
  const result = `/attempts/${attempt.id}/result`;

  function toggleFlag() {
    setFlagged((current) =>
      current.includes(index) ? current.filter((value) => value !== index) : [...current, index],
    );
  }

  function toggleOption(optionId: string) {
    setAnswers((current) => {
      const old = current[question.id] ?? [];
      const next =
        question.type === 'single'
          ? [optionId]
          : old.includes(optionId)
            ? old.filter((value) => value !== optionId)
            : [...old, optionId];
      return { ...current, [question.id]: next };
    });
    if (view === 'offline') setSaved(false);
  }

  const navigator = (
    <QuestionNavigator
      questions={questions}
      currentIndex={index}
      flagged={flagged}
      answered={answered}
      onSelect={(value) => {
        setIndex(value);
        setNavOpen(false);
      }}
    />
  );

  return (
    <main className="min-h-screen bg-[var(--color-neutral-50)] pb-10">
      <AttemptHeader
        attempt={attempt}
        label={`Câu ${index + 1}/${questions.length}`}
        saved={saved}
        timerState={view === 'near' ? 'near' : undefined}
        onToggleNav={() => setNavOpen(true)}
        onExit={() => router.push('/exams')}
        onSubmit={() => setSubmitOpen(true)}
      />
      {view === 'offline' && (
        <div
          role="alert"
          className="mx-auto mt-4 flex max-w-6xl flex-wrap items-center gap-2 rounded-2xl border border-[var(--color-warning)] bg-[var(--color-surface)] px-4 py-2 text-sm"
        >
          <span>Không có kết nối. Thay đổi tiếp theo sẽ chưa được lưu.</span>
          <button type="button" onClick={() => setSaved(true)} className={secondaryButton}>
            Thử lại
          </button>
        </div>
      )}
      <div className="mx-auto flex max-w-6xl gap-6 px-4 py-6">
        <section className="min-w-0 flex-1">
          <QuestionOptions
            question={question}
            selected={answers[question.id] ?? []}
            onToggle={toggleOption}
          />
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={index === 0}
              onClick={() => setIndex(index - 1)}
              className={navButton}
            >
              Câu trước
            </button>
            <button
              type="button"
              disabled={index === questions.length - 1}
              onClick={() => setIndex(index + 1)}
              className={navButton}
            >
              Câu sau
            </button>
            <button
              type="button"
              aria-pressed={flagged.includes(index)}
              onClick={toggleFlag}
              className={`${secondaryButton} ${flagged.includes(index) ? 'border-[var(--color-warning)] bg-[var(--color-warning)]/10 text-[var(--color-warning)]' : ''}`}
            >
              <span aria-hidden="true">⚑</span>
              {flagged.includes(index) ? 'Đã đánh dấu' : 'Cần xem lại'}
            </button>
          </div>
        </section>
        {navOpen && <div className={`${shade} z-40 md:hidden`} onClick={() => setNavOpen(false)} />}
        <aside className={`${navOpen ? 'block' : 'hidden md:block'} ${sheet}`}>
          <div className="mb-3 flex items-center justify-between md:hidden">
            <h2 className="font-semibold">Danh sách câu</h2>
            <button
              type="button"
              onClick={() => setNavOpen(false)}
              aria-label="Đóng danh sách câu"
              className={`${secondaryButton} min-w-[44px]`}
            >
              Đóng
            </button>
          </div>
          {navigator}
        </aside>
      </div>
      {submitOpen && (
        <SubmitDialog
          unansweredCount={unanswered.length}
          unansweredNumbers={unanswered}
          onCancel={() => setSubmitOpen(false)}
          onSubmit={() => router.push(result)}
        />
      )}
      {view === 'expired' && (
        <ModalDialog
          role="alertdialog"
          labelledBy="expired-title"
          describedBy="expired-description"
          className="w-full max-w-md rounded-2xl bg-[var(--color-surface)] p-5 text-center shadow-lg"
        >
          <h2 id="expired-title" className="text-lg font-semibold">
            Hết giờ làm bài
          </h2>
          <p id="expired-description" className="mt-2 text-sm text-[var(--color-neutral-600)]">
            Thời gian đã kết thúc. Bài làm đã được ghi nhận.
          </p>
          <button
            type="button"
            onClick={() => router.push(result)}
            className={`${primaryButton} mt-5`}
          >
            Xem kết quả
          </button>
        </ModalDialog>
      )}
    </main>
  );
}
