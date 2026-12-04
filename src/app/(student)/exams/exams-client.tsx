'use client';

import { useActionState } from 'react';
import { startAttemptAction } from '@/features/attempts/actions';
import { ExamCard } from '@/features/shared/components/ExamCard';
import { StudentHeader } from '@/features/shared/components/StudentHeader';
import { initialActionState } from '@/features/shared/action-state';
import type { Session } from '@/features/auth/session';
import type { StudentExam } from '@/features/shared/domain/types';

function ExamGrid({
  exams,
  action,
  pending,
}: {
  exams: StudentExam[];
  action: (formData: FormData) => void;
  pending: boolean;
}) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {exams.map((exam) => (
        <ExamCard key={exam.id} exam={exam} action={action} pending={pending} />
      ))}
    </div>
  );
}

export function ExamsClient({ session, exams }: { session: Session; exams: StudentExam[] }) {
  const [state, formAction, pending] = useActionState(startAttemptAction, initialActionState);

  const openExams = exams.filter((exam) => exam.status === 'open');
  const upcomingExams = exams.filter((exam) => exam.status === 'upcoming');
  const closedExams = exams.filter((exam) => exam.status === 'closed');

  return (
    <main className="min-h-screen bg-[var(--color-neutral-50)] pb-10">
      <StudentHeader title={`Xin chào, ${session.name}`} userName={session.name} />
      <div className="mx-auto max-w-5xl space-y-8 px-4 py-6">
        {!state.ok && state.message && (
          <p
            role="alert"
            className="rounded-2xl border border-[var(--color-error)] bg-[var(--color-surface)] px-4 py-3 text-sm font-medium text-[var(--color-error)]"
          >
            {state.message}
          </p>
        )}

        {exams.length === 0 ? (
          <section className="rounded-2xl border border-[var(--color-neutral-200)] bg-[var(--color-surface)] px-4 py-10 text-center">
            <p role="status" className="text-base font-medium text-[var(--color-neutral-900)]">
              Chưa có đề nào
            </p>
            <p className="mt-1 text-sm text-[var(--color-neutral-600)]">
              Khi giáo viên giao đề, đề sẽ xuất hiện ở đây.
            </p>
          </section>
        ) : (
          <>
            {openExams.length > 0 && (
              <section>
                <h2 className="mb-3 text-lg font-semibold text-[var(--color-neutral-900)]">
                  Đề đang mở
                </h2>
                <ExamGrid exams={openExams} action={formAction} pending={pending} />
              </section>
            )}
            {upcomingExams.length > 0 && (
              <section>
                <h2 className="mb-3 text-lg font-semibold text-[var(--color-neutral-900)]">
                  Sắp mở
                </h2>
                <ExamGrid exams={upcomingExams} action={formAction} pending={pending} />
              </section>
            )}
            {closedExams.length > 0 && (
              <section>
                <h2 className="mb-3 text-lg font-semibold text-[var(--color-neutral-900)]">
                  Đã kết thúc
                </h2>
                <ExamGrid exams={closedExams} action={formAction} pending={pending} />
              </section>
            )}
          </>
        )}
      </div>
    </main>
  );
}
