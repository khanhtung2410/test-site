import type { Prisma } from '@/generated/prisma/client';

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
