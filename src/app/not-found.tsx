import Link from 'next/link';
import { pageTitle } from '@/features/shared/components/ui';

// Màn 404 chung cho mọi id không tồn tại, không nêu lý do phân quyền.
export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className={pageTitle}>Không tìm thấy trang</h1>
      <Link
        href="/exams"
        className="inline-flex min-h-[44px] items-center text-sm text-[var(--color-primary)] underline"
      >
        Về danh sách đề
      </Link>
    </main>
  );
}
