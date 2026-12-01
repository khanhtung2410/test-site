'use client';

import Link from 'next/link';
import { useState } from 'react';
import { DataTable } from '@/features/shared/components/DataTable';
import { StatusBadge } from '@/features/shared/components/StatusBadge';
import { cell, link, primaryButton } from '@/features/shared/components/ui';
import type { ExamDetail } from '@/features/shared/domain/types';
import { getExamStatusConfig } from '@/constants/statuses';

const primary =
  'min-h-[44px] rounded-2xl px-3 text-sm bg-[var(--color-primary)] text-[var(--color-surface)]';

// Nút mô phỏng dùng chung cho thao tác không mutation thật (Sửa đề, lựa chọn).
export function MockActionButton({ label, message }: { label: string; message: string }) {
  const [shown, setShown] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" onClick={() => setShown(true)} className={primary}>
        {label}
      </button>
      {shown && (
        <p role="status" className="text-sm text-[var(--color-primary)]">
          {message}
        </p>
      )}
    </div>
  );
}

export function ExamTable({
  exams,
  view,
}: {
  exams: ExamDetail[];
  view: 'default' | 'empty' | 'error';
}) {
  const titleLink = (exam: ExamDetail) => (
    <Link href={`/teacher/exams/${exam.id}`} className={link}>
      {exam.title}
    </Link>
  );
  const status = (exam: ExamDetail) => {
    const config = getExamStatusConfig(exam.status === 'open');
    return <StatusBadge tone={config.tone}>{config.label}</StatusBadge>;
  };

  return (
    <DataTable
      title="Danh sách đề thi"
      sectionTitle="Bảng đề thi"
      actions={
        <Link
          href="/teacher/exams?mode=create"
          className={`${primaryButton} inline-flex items-center`}
        >
          Tạo đề thi
        </Link>
      }
      headings={['Đề thi', 'Số câu', 'Điểm', 'Thời lượng', 'Trạng thái']}
      rows={exams}
      rowKey={(exam) => exam.id}
      renderCells={(exam) => [
        titleLink(exam),
        exam.questionIds.length,
        exam.maxScore,
        `${exam.durationMinutes} phút`,
        status(exam),
      ]}
      renderCard={(exam) => (
        <>
          {titleLink(exam)}
          <p className={cell}>
            {exam.questionIds.length} câu · {exam.maxScore} điểm · {exam.durationMinutes} phút
          </p>
          {status(exam)}
        </>
      )}
      view={view}
      emptyMessage="Chưa có đề thi"
      errorMessage="Không tải được dữ liệu"
    />
  );
}
