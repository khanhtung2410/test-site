'use client';

import { pageTitle, primaryButton } from '@/features/shared/components/ui';

export default function StudentError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className={pageTitle}>Không tải được dữ liệu</h1>
      <p className="text-sm text-[var(--color-neutral-600)]">
        Kết nối tới máy chủ đang gián đoạn. Thử lại để tải lại trang này.
      </p>
      <button type="button" onClick={reset} className={primaryButton}>
        Thử lại
      </button>
    </main>
  );
}
