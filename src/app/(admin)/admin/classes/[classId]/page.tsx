import { ClassDetail } from '@/features/classes/components/ClassDetail';
import {
  adminAddClassMemberAction,
  adminAssignExamAction,
  adminDeleteClassAction,
  adminRemoveClassMemberAction,
  adminRenameClassAction,
  adminUnassignExamAction,
} from '@/features/classes/admin-actions';
import { getAdminClass, listAssignableExams } from '@/features/classes/admin-queries';

export const instant = false;

type Props = {
  params: Promise<{ classId: string }>;
};

export default async function AdminClassDetailPage({ params }: Props) {
  const { classId } = await params;
  const [detail, examOptions] = await Promise.all([getAdminClass(classId), listAssignableExams()]);
  return (
    <ClassDetail
      detail={detail}
      basePath="/admin/classes"
      examHrefBase="/teacher/exams"
      examOptions={examOptions}
      actions={{
        rename: adminRenameClassAction,
        remove: adminDeleteClassAction,
        addMember: adminAddClassMemberAction,
        removeMember: adminRemoveClassMemberAction,
        assignExam: adminAssignExamAction,
        unassignExam: adminUnassignExamAction,
      }}
    />
  );
}
