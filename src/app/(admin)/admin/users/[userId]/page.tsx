import Link from 'next/link';
import { UserActions } from '@/features/admin/components/UserActions';
import { PageHeader } from '@/features/shared/components/PageHeader';
import { SectionCard } from '@/features/shared/components/SectionCard';
import { StatusBadge } from '@/features/shared/components/StatusBadge';
import { getRoleLabel } from '@/constants/roles';
import { getAccountStatusConfig } from '@/constants/statuses';
import { getUserAccount } from '@/features/users/queries';

// Trang đọc params ở server; id lạ dùng màn 404 chung, không nêu lý do.
export const instant = false;

type Props = {
  params: Promise<{ userId: string }>;
};

export default async function UserDetailPage({ params }: Props) {
  const { userId } = await params;
  const user = await getUserAccount(userId);
  const status = getAccountStatusConfig(user.locked);

  return (
    <div className="space-y-4">
      <PageHeader title="Chi tiết tài khoản" />
      <SectionCard title="Thông tin tài khoản">
        <div className="space-y-3">
          <h3 className="text-lg font-medium">{user.name}</h3>
          <p className="text-sm text-[var(--color-neutral-600)]">Username: {user.username}</p>
          <p className="text-sm text-[var(--color-neutral-600)]">
            Vai trò: {getRoleLabel(user.role)}
          </p>
          <p className="flex flex-wrap items-center gap-2 text-sm text-[var(--color-neutral-600)]">
            Trạng thái:
            <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
          </p>
          <UserActions user={user} />
          <Link
            href="/admin/users"
            className="inline-flex min-h-[44px] items-center text-sm text-[var(--color-primary)] underline"
          >
            Về danh sách người dùng
          </Link>
        </div>
      </SectionCard>
    </div>
  );
}
