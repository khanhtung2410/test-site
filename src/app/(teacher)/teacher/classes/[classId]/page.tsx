import { ClassDetail } from '@/features/classes/components/ClassDetail';
import { getTeacherClass } from '@/features/classes/queries';

export const instant = false;

type Props = {
  params: Promise<{ classId: string }>;
};

export default async function ClassDetailPage({ params }: Props) {
  const { classId } = await params;
  const detail = await getTeacherClass(classId);
  return <ClassDetail detail={detail} />;
}
