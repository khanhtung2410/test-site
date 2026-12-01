import { connection } from 'next/server';
import { prisma } from '@/features/shared/db';

export async function GET() {
  await connection();

  try {
    await prisma.$queryRaw`SELECT 1`;
    return Response.json({ status: 'ok', db: 'up' });
  } catch {
    return Response.json({ status: 'error', db: 'down' }, { status: 503 });
  }
}
