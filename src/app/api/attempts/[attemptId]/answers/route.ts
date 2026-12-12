import { saveAnswer } from '@/features/attempts/lib/attempt-service';
import { getSession } from '@/features/auth/session';
import { answerInputSchema } from '@/features/shared/validation';

function notFoundResponse() {
  return new Response(null, { status: 404 });
}

function sessionEndedResponse() {
  return Response.json(
    { ok: false, code: 'SESSION_ENDED', message: 'Phiên đăng nhập đã kết thúc.' },
    { status: 401, headers: { 'cache-control': 'no-store' } },
  );
}

const RESULT_STATUS = {
  saved: 'accepted',
  invalid: 'invalid',
  terminal: 'terminal',
} as const;

export async function POST(
  request: Request,
  context: RouteContext<'/api/attempts/[attemptId]/answers'>,
) {
  const { attemptId } = await context.params;
  const session = await getSession();
  if (!session) return sessionEndedResponse();
  if (session.role !== 'STUDENT') return notFoundResponse();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ status: 'invalid' }, { status: 400 });
  }

  const parsed = answerInputSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ status: 'invalid' }, { status: 400 });
  }

  const result = await saveAnswer({
    attemptId,
    studentId: session.id,
    questionId: parsed.data.questionId,
    optionIds: parsed.data.optionIds,
    clientSeq: parsed.data.clientSeq,
    clientId: parsed.data.clientId,
  });
  if (result.status === 'not-found') return notFoundResponse();

  const headers = { 'cache-control': 'no-store' };
  if (result.status === 'stale') {
    return Response.json(
      { status: 'stale', currentOptionIds: result.currentOptionIds },
      { headers },
    );
  }

  return Response.json({ status: RESULT_STATUS[result.status] }, { headers });
}
