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
  if (!attempt || !attempt.exam) return notFoundResponse();

  const now = new Date();
  const expired = attempt.status === 'IN_PROGRESS' && attempt.expiresAt <= now;
  // Đề bị ẩn chỉ chặn lượt còn đang làm; lượt đã chết hoặc đã quá hạn vẫn
  // được chốt và xem kết quả giống trang kết quả (D-23, K9).
  if (attempt.exam.hiddenFromStudents && attempt.status === 'IN_PROGRESS' && !expired) {
    return notFoundResponse();
  }

  return Response.json(
    {
      serverNow: now.toISOString(),
      expiresAt: attempt.expiresAt.toISOString(),
      status: expired ? 'EXPIRED' : attempt.status,
    },
    { headers: { 'cache-control': 'no-store' } },
  );
}
