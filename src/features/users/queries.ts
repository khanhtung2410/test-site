import 'server-only';
import { notFound } from 'next/navigation';
import { requireRole } from '@/features/auth/session';
import { getPrisma } from '@/features/shared/db';

export async function listUsers() {
  await requireRole('ADMIN');
  const users = await getPrisma().user.findMany({
    select: { id: true, name: true, username: true, role: true, locked: true },
    orderBy: { username: 'asc' },
  });
  return users.map((user) => ({
    id: user.id,
    name: user.name,
    username: user.username,
    role: user.role,
    locked: user.locked,
  }));
}

export async function getUserAccount(userId: string) {
  await requireRole('ADMIN');
  const user = await getPrisma().user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, username: true, role: true, locked: true },
  });
  if (!user) notFound();
  return {
    id: user.id,
    name: user.name,
    username: user.username,
    role: user.role,
    locked: user.locked,
  };
}
