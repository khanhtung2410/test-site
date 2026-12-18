import 'server-only';
import { notFound } from 'next/navigation';
import { requireRole } from '@/features/auth/session';
import { getPrisma } from '@/features/shared/db';

export type ClassSummary = {
  id: string;
  name: string;
  memberCount: number;
  examCount: number;
  updatedAt: string;
};

export type ClassDetailView = {
  id: string;
  name: string;
  members: { id: string; name: string; username: string }[];
  exams: { id: string; title: string; canOpen: boolean }[];
};

export async function listTeacherClasses() {
  const session = await requireRole('TEACHER');
  const classes = await getPrisma().class.findMany({
    where: { ownerId: session.id },
    select: {
      id: true,
      name: true,
      updatedAt: true,
      _count: { select: { members: true, exams: true } },
    },
    orderBy: { name: 'asc' },
  });

  return classes.map((item) => ({
    id: item.id,
    name: item.name,
    memberCount: item._count.members,
    examCount: item._count.exams,
    updatedAt: item.updatedAt.toISOString(),
  }));
}

export async function getTeacherClass(classId: string) {
  const session = await requireRole('TEACHER');
  const found = await getPrisma().class.findFirst({
    where: { id: classId, ownerId: session.id },
    select: {
      id: true,
      name: true,
      members: {
        select: { student: { select: { id: true, name: true, username: true } } },
        orderBy: { student: { name: 'asc' } },
      },
      exams: {
        select: { exam: { select: { id: true, title: true, authorId: true } } },
        orderBy: { exam: { title: 'asc' } },
      },
    },
  });
  if (!found) notFound();

  return {
    id: found.id,
    name: found.name,
    members: found.members.map((item) => ({
      id: item.student.id,
      name: item.student.name,
      username: item.student.username,
    })),
    exams: found.exams.map((item) => ({
      id: item.exam.id,
      title: item.exam.title,
      canOpen: item.exam.authorId === session.id,
    })),
  };
}

export async function listTeacherClassOptions() {
  const session = await requireRole('TEACHER');
  const classes = await getPrisma().class.findMany({
    where: { ownerId: session.id },
    select: { id: true, name: true },
    orderBy: { name: 'asc' },
  });
  return classes.map((item) => ({ id: item.id, name: item.name }));
}
