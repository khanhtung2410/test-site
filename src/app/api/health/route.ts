import { connection } from 'next/server';
import { getPrisma } from '@/features/shared/db';

export async function GET() {
  await connection();

  try {
    await getPrisma().$queryRaw`SELECT 1`;
    return Response.json({ status: 'ok', db: 'up' });
  } catch (error) {
    console.error(
      'Health check database failure:',
      error instanceof Error ? error.name : 'UnknownError',
    );
    return Response.json({ status: 'error', db: 'down' }, { status: 503 });
  }
}
