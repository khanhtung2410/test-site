import { getAttemptStatusConfig } from '@/constants/statuses';
import { QuestionStatsSection } from '@/features/exams/components/QuestionStatsSection';
import { getTeacherExamQuestionStats, getTeacherExamResults } from '@/features/exams/queries';
import { pageTitle } from '@/features/shared/components/ui';
import { formatDateTime } from '@/features/shared/lib/format';

export const instant = false;

type Props = {
  params: Promise<{ examId: string }>;
};

export default async function ExamResultsPage({ params }: Props) {
  const { examId } = await params;
  const [{ examTitle, rows }, stats] = await Promise.all([
    getTeacherExamResults(examId),
    getTeacherExamQuestionStats(examId),
  ]);
  const cell = 'p-2 text-sm break-words';

  return (
    <section className="space-y-4">
      <h1 className={pageTitle}>Kết quả làm bài: {examTitle}</h1>
      <QuestionStatsSection stats={stats} />
      {rows.length === 0 ? (
        <p role="status" className={cell}>
          Chưa có lượt làm bài nào cho đề này
        </p>
      ) : (
        <table className="w-full border-collapse rounded-2xl border border-[var(--color-neutral-200)] bg-[var(--color-surface)]">
          <thead className="bg-[var(--color-neutral-50)]">
            <tr>
              {['Học viên', 'Trạng thái', 'Điểm', 'Nộp lúc'].map((heading) => (
                <th key={heading} scope="col" className={cell}>
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-t border-[var(--color-neutral-200)]">
                <td className={cell}>{row.studentName}</td>
                <td className={cell}>{getAttemptStatusConfig(row.status).label}</td>
                <td className={cell}>{row.score === null ? 'Chưa có' : `${row.score} điểm`}</td>
                <td className={cell}>{formatDateTime(row.submittedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
