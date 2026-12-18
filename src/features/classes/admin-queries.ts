import 'server-only';
import { notFound } from 'next/navigation';
import { requireRole } from '@/features/auth/session';
import { getPrisma } from '@/features/shared/db';

export async function listAllClasses() {
  await requireRole('ADMIN');
  const classes = await getPrisma().class.findMany({
    select: {
      id: true,
      name: true,
      updatedAt: true,
      owner: { select: { name: true } },
      _count: { select: { members: true, exams: true } },
    },
    orderBy: [{ owner: { name: 'asc' } }, { name: 'asc' }],
  });

  return classes.map((item) => ({
    id: item.id,
    name: item.name,
    ownerName: item.owner.name,
    memberCount: item._count.members,
    examCount: item._count.exams,
    updatedAt: item.updatedAt.toISOString(),
  }));
}

export async function getAdminClass(classId: string) {
  await requireRole('ADMIN');
  const found = await getPrisma().class.findFirst({
    where: { id: classId },
    select: {
      id: true,
      name: true,
      owner: { select: { id: true, name: true } },
      members: {
        select: { student: { select: { id: true, name: true, username: true } } },
        orderBy: { student: { name: 'asc' } },
      },
      exams: {
        select: {
          exam: {
            select: {
              id: true,
              title: true,
              author: { select: { name: true } },
            },
          },
        },
        orderBy: { exam: { title: 'asc' } },
      },
    },
  });
  if (!found) notFound();

  return {
    id: found.id,
    name: found.name,
    owner: { id: found.owner.id, name: found.owner.name },
    members: found.members.map((item) => ({
      id: item.student.id,
      name: item.student.name,
      username: item.student.username,
    })),
    exams: found.exams.map((item) => ({
      id: item.exam.id,
      title: item.exam.title,
      ownerName: item.exam.author.name,
      canOpen: false,
    })),
  };
}

export async function listTeacherOptions() {
  await requireRole('ADMIN');
  const teachers = await getPrisma().user.findMany({
    where: { role: 'TEACHER' },
    select: { id: true, name: true },
    orderBy: { name: 'asc' },
  });
  return teachers.map((t) => ({ id: t.id, name: t.name }));
}

export async function listAssignableExams() {
  await requireRole('ADMIN');
  const exams = await getPrisma().exam.findMany({
    select: {
      id: true,
      title: true,
      author: { select: { name: true } },
    },
    orderBy: [{ author: { name: 'asc' } }, { title: 'asc' }],
  });
  return exams.map((e) => ({ id: e.id, title: e.title, ownerName: e.author.name }));
}
