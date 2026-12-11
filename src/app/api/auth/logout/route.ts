import { NextResponse } from 'next/server';
import { deleteSession, getSession } from '@/features/auth/session';
import { getPrisma } from '@/features/shared/db';

export async function POST() {
  const session = await getSession();
  try {
    if (session) {
      await getPrisma().user.update({
        where: { id: session.id },
        data: { sessionVersion: { increment: 1 } },
      });
    }
  } finally {
    await deleteSession();
  }
  return NextResponse.json({ ok: true });
}
