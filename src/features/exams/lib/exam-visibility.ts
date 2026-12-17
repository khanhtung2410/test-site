import type { Prisma } from '@/generated/prisma/client';

export function isExamVisibleToStudent(
  examClassIds: readonly string[],
  studentClassIds: readonly string[],
): boolean {
  if (examClassIds.length === 0) return true;
  return examClassIds.some((classId) => studentClassIds.includes(classId));
}

export function studentVisibleExamWhere(studentId: string): Prisma.ExamWhereInput {
  return {
    hiddenFromStudents: false,
    OR: [
      { classes: { none: {} } },
      { classes: { some: { class: { members: { some: { studentId } } } } } },
    ],
  };
}

export function studentListedExamWhere(studentId: string): Prisma.ExamWhereInput {
  return {
    OR: [
      studentVisibleExamWhere(studentId),
      {
        hiddenFromStudents: false,
        attempts: { some: { studentId } },
      },
    ],
  };
}
