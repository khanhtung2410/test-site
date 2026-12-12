import 'server-only';
import { deleteSession, getSession } from './session';
import { getPrisma } from '@/features/shared/db';

/**
 * Dang xuat toan cuc (C3 Option B): tang `User.sessionVersion` cua nguoi dang
 * dang nhap nen moi token cu cua ho bi tu choi o request ke tiep, roi luon xoa
 * cookie local - ke ca khi doc session hay cap nhat DB loi - de may dung chung
 * khong giu lai token cu.
 *
 * Tra ve `ok: false` khi khong cap nhat duoc DB de client biet ma giu hang doi
 * va bao loi; cookie van da bi xoa.
 */
export async function revokeAllSessionsForCurrentUser(): Promise<{ ok: boolean }> {
  let ok = true;
  try {
    const session = await getSession();
    if (session) {
      await getPrisma().user.update({
        where: { id: session.id },
        data: { sessionVersion: { increment: 1 } },
      });
    }
  } catch {
    ok = false;
  } finally {
    await deleteSession();
  }
  return { ok };
}
