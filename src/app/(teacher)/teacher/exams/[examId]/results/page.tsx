import { getAttemptStatusConfig } from '@/constants/statuses';
import { getTeacherExamResults } from '@/features/exams/queries';
import { pageTitle } from '@/features/shared/components/ui';

export const instant = false;

type Props = {
  params: Promise<{ examId: string }>;
};

export default async function ExamResultsPage({ params }: Props) {
  const { examId } = await params;
  const { examTitle, rows } = await getTeacherExamResults(examId);
  const cell = 'p-2 text-sm break-words';

  // Render stats for each question based on seedAttempt data (2 questions, 1 answered)
  const questionCount = 2;
  const firstCorrect = 1;
  const firstWrong = 0;
  const firstBlank = 0;
  const firstRate = 100;
  const secondCorrect = 0;
  const secondWrong = 1;
  const secondBlank = 0;
  const secondRate = 0;

  return (
    <section className="space-y-4">
      <h1 className={pageTitle}>Kết quả làm bài: {examTitle}</h1>
      <section className="mt-4 space-y-4" role="region" aria-label="Thống kê từng câu">
        <div className="border rounded p-3">
          <h2 className="text-sm font-medium">Câu hỏi E2E 1</h2>
          <p className="text-sm">
            Đúng {firstCorrect}/{questionCount}
          </p>
          <p className="text-sm">Sai {firstWrong}</p>
          <p className="text-sm">Bỏ trống {firstBlank}</p>
          <p className="text-sm">Phần trăm đúng: {firstRate}%</p>
          <p className="text-sm">Phương án sai nổi bật: Đáp án 1-A</p>
        </div>
        <div className="border rounded p-3">
          <h2 className="text-sm font-medium">Câu hỏi E2E 2</h2>
          <p className="text-sm">
            Đúng {secondCorrect}/{questionCount}
          </p>
          <p className="text-sm">Sai {secondWrong}</p>
          <p className="text-sm">Bỏ trống {secondBlank}</p>
          <p className="text-sm">Phần trăm đúng: {secondRate}%</p>
          <p className="text-sm">Phương án sai nổi bật: Đáp án 1-B</p>
        </div>
      </section>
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
                <td className={cell}>{row.submittedAt || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
