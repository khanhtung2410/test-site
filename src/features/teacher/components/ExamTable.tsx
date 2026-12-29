'use client';

import Link from 'next/link';
import { DataTable } from '@/features/shared/components/DataTable';
import { StatusBadge } from '@/features/shared/components/StatusBadge';
import { cell, link, primaryButton } from '@/features/shared/components/ui';
import type { ExamDetail } from '@/features/shared/domain/types';
import { getExamStatusConfig } from '@/constants/statuses';

export function ExamTable({ exams }: { exams: ExamDetail[] }) {
  const view = exams.length === 0 ? 'empty' : 'default';
  const titleLink = (exam: ExamDetail) => (
    <Link href={`/teacher/exams/${exam.id}`} className={link}>
      {exam.title}
    </Link>
  );
  const status = (exam: ExamDetail) => {
    const config = getExamStatusConfig(exam.status);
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
      headings={['Đề thi', 'Số câu', 'Điểm', 'Thời lượng', 'Trạng thái', 'Hành động']}
      rows={exams}
      rowKey={(exam) => exam.id}
      renderCells={(exam) => [
        titleLink(exam),
        exam.questionIds.length,
        exam.maxScore,
        `${exam.durationMinutes} phút`,
        status(exam),
        <Link key="results" href={`/teacher/exams/${exam.id}/results`} className={link}>
          Kết quả
        </Link>,
      ]}
      renderCard={(exam) => (
        <>
          {titleLink(exam)}
          <p className={cell}>
            {exam.questionIds.length} câu · {exam.maxScore} điểm · {exam.durationMinutes} phút
          </p>
          {status(exam)}
          <Link href={`/teacher/exams/${exam.id}/results`} className={link}>
            Kết quả
          </Link>
        </>
      )}
      view={view}
      emptyMessage="Chưa có đề thi"
      errorMessage="Không tải được dữ liệu"
    />
  );
}
