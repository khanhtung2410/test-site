import { ClassDetail } from '@/features/classes/components/ClassDetail';
import {
  addClassMemberAction,
  deleteClassAction,
  removeClassMemberAction,
  renameClassAction,
} from '@/features/classes/actions';
import { getTeacherClass } from '@/features/classes/queries';

export const instant = false;

type Props = {
  params: Promise<{ classId: string }>;
};

export default async function ClassDetailPage({ params }: Props) {
  const { classId } = await params;
  const detail = await getTeacherClass(classId);
  return (
    <ClassDetail
      detail={detail}
      basePath="/teacher/classes"
      examHrefBase="/teacher/exams"
      actions={{
        rename: renameClassAction,
        remove: deleteClassAction,
        addMember: addClassMemberAction,
        removeMember: removeClassMemberAction,
      }}
    />
  );
}
