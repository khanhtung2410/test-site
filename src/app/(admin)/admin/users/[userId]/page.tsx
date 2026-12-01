import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getMockUser } from '@/features/users/mocks/users';
import { pageTitle } from '@/features/shared/components/ui';
import { getRoleLabel } from '@/constants/roles';
import { getAccountStatusConfig } from '@/constants/statuses';

// Trang đọc params ở server; id lạ dùng màn 404 chung, không nêu lý do.
export const instant = false;

type Props = {
  params: Promise<{ userId: string }>;
};

export default async function UserDetailPage({ params }: Props) {
  const { userId } = await params;
  const user = getMockUser(userId);
  if (!user) notFound();
  const { label: statusLabel } = getAccountStatusConfig(user.locked);

  return (
    <section className="space-y-4">
      <h1 className={pageTitle}>Chi tiết tài khoản</h1>
      <article className="space-y-3 rounded-2xl border border-[var(--color-neutral-200)] bg-[var(--color-surface)] p-4">
        <h2 className="text-lg font-medium">{user.name}</h2>
        <p className="text-sm text-[var(--color-neutral-600)]">Username: {user.username}</p>
        <p className="text-sm text-[var(--color-neutral-600)]">
          Vai trò: {getRoleLabel(user.role)}
        </p>
        <p className="text-sm text-[var(--color-neutral-600)]">
          Trạng thái: {statusLabel}
        </p>
        <Link
          href="/admin/users"
          className="inline-flex min-h-[44px] items-center text-sm text-[var(--color-primary)] underline"
        >
          Về danh sách người dùng
        </Link>
      </article>
    </section>
  );
}
