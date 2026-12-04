import { QuestionBank } from '@/features/teacher/components/QuestionBank';
import { listTeacherQuestions } from '@/features/questions/queries';

export const instant = false;

export default async function QuestionsPage() {
  const questions = await listTeacherQuestions();
  return <QuestionBank questions={questions} />;
}
