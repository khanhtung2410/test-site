import type { Result } from '@/features/shared/domain/types';

const head =
  'border-b border-[var(--color-neutral-200)] bg-[var(--color-neutral-50)] px-4 py-3 text-left text-sm font-medium text-[var(--color-neutral-600)]';
const cell = 'border-b border-[var(--color-neutral-200)] px-4 py-3 text-sm align-top';
const correct =
  'inline-flex items-center gap-1 rounded-full bg-[var(--color-success)] px-2 py-1 text-xs font-medium text-[var(--color-surface)]';
const wrong =
  'inline-flex items-center gap-1 rounded-full bg-[var(--color-error)] px-2 py-1 text-xs font-medium text-[var(--color-surface)]';

export function ResultTable({ result }: { result: Result }) {
  const showCorrectAnswers = result.canReviewAnswers;

  return (
    <section
      aria-label="Chi tiết kết quả từng câu"
      className="overflow-x-auto rounded-2xl border border-[var(--color-neutral-200)] bg-[var(--color-surface)] shadow-[var(--shadow-card)]"
    >
      <table className="w-full min-w-[520px] border-collapse">
        <caption className="sr-only">Chi tiết kết quả các câu đã làm</caption>
        <thead>
          <tr>
            <th scope="col" className={head}>
              Câu hỏi
            </th>
            <th scope="col" className={head}>
              Đáp án của bạn
            </th>
            {showCorrectAnswers && (
              <th scope="col" className={head}>
                Đáp án đúng
              </th>
            )}
            <th scope="col" className={head}>
              Kết quả
            </th>
          </tr>
        </thead>
        <tbody>
          {result.breakdown.length === 0 ? (
            <tr>
              <td className={cell} colSpan={showCorrectAnswers ? 4 : 3}>
                Chưa có chi tiết câu hỏi.
              </td>
            </tr>
          ) : (
            result.breakdown.map((row) => (
              <tr key={row.questionId}>
                <td className={cell}>{row.prompt}</td>
                <td className={cell}>
                  {row.chosen.length ? row.chosen.join(', ') : 'Chưa trả lời'}
                </td>
                {showCorrectAnswers && <td className={cell}>{row.correctAnswers.join(', ')}</td>}
                <td className={cell}>
                  <span className={row.correct ? correct : wrong}>
                    <span aria-hidden="true">{row.correct ? '✓' : '×'}</span>
                    {row.correct ? 'Đúng' : 'Sai'}
                  </span>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </section>
  );
}
