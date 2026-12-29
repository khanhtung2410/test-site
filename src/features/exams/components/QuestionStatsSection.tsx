import type { ExamQuestionStats, QuestionStat } from '@/features/exams/lib/question-stats';

function percent(rate: number): string {
  return `${Math.round(rate * 100)}%`;
}

function QuestionStatsCard({ question, index }: { question: QuestionStat; index: number }) {
  const versionLabel =
    question.versionCount > 1
      ? ` (phiên bản ${question.versionIndex}/${question.versionCount})`
      : '';
  const deletedLabel = question.sourceDeleted ? ' (câu đã xóa)' : '';

  return (
    <article className="rounded border p-3 space-y-2" aria-label={`Thống kê câu ${index + 1}`}>
      <h2 className="text-sm font-medium">
        Câu {index + 1}: {question.text}
        <span className="text-[var(--color-neutral-600)]">{versionLabel}</span>
        {question.sourceDeleted ? (
          <span className="ml-2 rounded bg-[var(--color-neutral-100)] px-2 py-0.5 text-xs text-[var(--color-neutral-700)]">
            Câu gốc đã xóa
          </span>
        ) : null}
        <span className="sr-only">{deletedLabel}</span>
      </h2>
      <p className="text-sm text-[var(--color-neutral-600)]">
        {question.type === 'MULTI' ? 'Nhiều đáp án' : 'Một đáp án'} · {question.points} điểm
      </p>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-[var(--color-neutral-600)]">Đúng</dt>
          <dd>
            {question.correct}/{question.attempts}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--color-neutral-600)]">Sai</dt>
          <dd>{question.wrong}</dd>
        </div>
        <div>
          <dt className="text-[var(--color-neutral-600)]">Bỏ trống</dt>
          <dd>{question.blank}</dd>
        </div>
        <div>
          <dt className="text-[var(--color-neutral-600)]">Tỉ lệ đúng</dt>
          <dd>{percent(question.correctRate)}</dd>
        </div>
      </dl>

      <div className="space-y-1">
        <h3 className="text-sm font-medium">Phương án</h3>
        <ul className="space-y-1 text-sm">
          {question.options.map((option) => (
            <li
              key={`${option.text}-${option.isCorrect ? 'correct' : 'wrong'}`}
              className="flex flex-wrap items-baseline justify-between gap-2"
            >
              <span>
                {option.text}
                {option.isCorrect ? (
                  <span className="ml-2 text-xs text-[var(--color-success)]">(Đáp án đúng)</span>
                ) : null}
              </span>
              <span className="text-[var(--color-neutral-600)]">
                {option.picks} lượt chọn ({percent(option.rate)})
              </span>
            </li>
          ))}
        </ul>
      </div>

      <p className="text-sm">
        <span className="font-medium">Phương án sai nổi bật: </span>
        {question.topWrong ? (
          <span>
            {question.topWrong.texts.join(', ')} ({question.topWrong.picks} lượt,{' '}
            {percent(question.topWrong.rate)})
          </span>
        ) : (
          <span>Không có</span>
        )}
      </p>
    </article>
  );
}

export function QuestionStatsSection({ stats }: { stats: ExamQuestionStats }) {
  if (stats.summary.terminal === 0) {
    return (
      <section className="mt-4 space-y-4" role="region" aria-label="Thống kê từng câu">
        <h2 className="text-base font-semibold">Thống kê từng câu</h2>
        <p role="status" className="text-sm text-[var(--color-neutral-600)]">
          Chưa có lượt làm đã kết thúc để thống kê.
        </p>
      </section>
    );
  }

  return (
    <section className="mt-4 space-y-4" role="region" aria-label="Thống kê từng câu">
      <div className="space-y-1">
        <h2 className="text-base font-semibold">Thống kê từng câu</h2>
        <p className="text-sm text-[var(--color-neutral-600)]">
          Tổng quan: {stats.summary.terminal} lượt đã kết thúc ({stats.summary.submitted} đã nộp,{' '}
          {stats.summary.expired} quá hạn) · {stats.summary.students} học viên.
        </p>
      </div>
      <div className="space-y-3">
        {stats.questions.map((question, index) => (
          <QuestionStatsCard key={question.key} question={question} index={index} />
        ))}
      </div>
    </section>
  );
}
