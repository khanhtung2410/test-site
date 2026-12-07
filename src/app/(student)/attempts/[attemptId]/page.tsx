import { AttemptTitle } from '@/features/attempts/components/AttemptTitle';
import { AttemptView } from '@/features/attempts/components/AttemptView';
import { getStudentAttempt } from '@/features/attempts/queries';

// Trang đọc params ở server để HTML có nội dung đề ngay.
export const instant = false;

type Props = {
  params: Promise<{ attemptId: string }>;
};

export default async function AttemptPage({ params }: Props) {
  const { attemptId } = await params;
  const { attempt, questions } = await getStudentAttempt(attemptId);
  return (
    <AttemptView
      attempt={attempt}
      questions={questions}
      title={<AttemptTitle title={attempt.examTitle} />}
    />
  );
}
