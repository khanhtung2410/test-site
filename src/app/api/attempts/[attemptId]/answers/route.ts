import { saveAnswer } from '@/features/attempts/lib/attempt-service';
import { getSession } from '@/features/auth/session';
import { answerInputSchema } from '@/features/shared/validation';

const NOT_FOUND = new Response(null, { status: 404 });

const RESULT_STATUS = {
  saved: 'accepted',
  stale: 'stale',
  invalid: 'invalid',
  terminal: 'terminal',
} as const;

export async function POST(
  request: Request,
  context: RouteContext<'/api/attempts/[attemptId]/answers'>,
) {
  const { attemptId } = await context.params;
  const session = await getSession();
  if (!session || session.role !== 'STUDENT') return NOT_FOUND;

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
    now: new Date(),
  });
  if (result === 'not-found') return NOT_FOUND;

  return Response.json(
    { status: RESULT_STATUS[result] },
    { headers: { 'cache-control': 'no-store' } },
  );
}
