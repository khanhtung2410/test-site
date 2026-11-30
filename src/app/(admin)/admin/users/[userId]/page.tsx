import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getMockUser } from '@/features/users/mocks/users';
import { PageHeader } from '@/features/shared/components/PageHeader';
import { SectionCard } from '@/features/shared/components/SectionCard';
import { StatusBadge } from '@/features/shared/components/StatusBadge';

// Trang đọc params ở server; id lạ dùng màn 404 chung, không nêu lý do.
export const instant = false;

type Props = {
  params: Promise<{ userId: string }>;
};

export default async function UserDetailPage({ params }: Props) {
  const { userId } = await params;
  const user = getMockUser(userId);
  if (!user) notFound();
  const role =
    user.role === 'ADMIN' ? 'Quản trị' : user.role === 'TEACHER' ? 'Giáo viên' : 'Học viên';

  return (
    <div className="space-y-4">
      <PageHeader title="Chi tiết tài khoản" />
      <SectionCard title="Thông tin tài khoản">
        <div className="space-y-3">
          <h3 className="text-lg font-medium">{user.name}</h3>
          <p className="text-sm text-[var(--color-neutral-600)]">Username: {user.username}</p>
          <p className="text-sm text-[var(--color-neutral-600)]">Vai trò: {role}</p>
          <p className="flex flex-wrap items-center gap-2 text-sm text-[var(--color-neutral-600)]">
            Trạng thái:
            <StatusBadge tone={user.locked ? 'danger' : 'success'}>
              {user.locked ? 'Đã khóa' : 'Đang dùng'}
            </StatusBadge>
          </p>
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
