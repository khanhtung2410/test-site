import { getSession } from '@/features/auth/session';
import { getPrisma } from '@/features/shared/db';

function notFoundResponse() {
  return new Response(null, { status: 404 });
}

/** 404 giống nhau cho mọi trường hợp không có quyền hoặc không tồn tại. */
export async function GET(
  _request: Request,
  context: RouteContext<'/api/attempts/[attemptId]/clock'>,
) {
  const { attemptId } = await context.params;
  const session = await getSession();
  if (!session || session.role !== 'STUDENT') return notFoundResponse();

  const attempt = await getPrisma().attempt.findFirst({
    where: { id: attemptId, studentId: session.id },
    select: {
      status: true,
      expiresAt: true,
      exam: { select: { hiddenFromStudents: true } },
    },
  });
  if (!attempt || !attempt.exam || attempt.exam.hiddenFromStudents) return notFoundResponse();

  return Response.json(
    {
      serverNow: new Date().toISOString(),
      expiresAt: attempt.expiresAt.toISOString(),
      status: attempt.status,
    },
    { headers: { 'cache-control': 'no-store' } },
  );
}
