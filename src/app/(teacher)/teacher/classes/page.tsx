import { ClassList } from '@/features/classes/components/ClassList';
import { listTeacherClasses } from '@/features/classes/queries';

export const instant = false;

export default async function ClassesPage() {
  const classes = await listTeacherClasses();
  return <ClassList classes={classes} />;
}
