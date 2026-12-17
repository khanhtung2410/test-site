import { ClassList } from '@/features/classes/components/ClassList';
import { adminCreateClassAction } from '@/features/classes/admin-actions';
import { listAllClasses, listTeacherOptions } from '@/features/classes/admin-queries';

export const instant = false;

export default async function AdminClassesPage() {
  const [classes, teacherOptions] = await Promise.all([listAllClasses(), listTeacherOptions()]);
  return (
    <ClassList
      classes={classes}
      basePath="/admin/classes"
      createAction={adminCreateClassAction}
      teacherOptions={teacherOptions}
    />
  );
}
