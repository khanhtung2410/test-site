import { NextResponse } from 'next/server';
import { revokeAllSessionsForCurrentUser } from '@/features/auth/logout';

export async function POST(request: Request) {
  const { ok } = await revokeAllSessionsForCurrentUser();

  const wantsHtml = request.headers.get('accept')?.includes('text/html');
  if (wantsHtml) {
    return NextResponse.redirect(new URL('/login', request.url), { status: 303 });
  }

  if (!ok) {
    return NextResponse.json(
      { ok: false, message: 'Không đăng xuất được. Vui lòng thử lại.' },
      { status: 500 },
    );
  }
  return NextResponse.json({ ok: true });
}
