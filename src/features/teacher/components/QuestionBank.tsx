'use client';

import Link from 'next/link';
import { useMemo, useState, useTransition } from 'react';
import { QUESTION_TYPE_LABEL } from '@/constants/statuses';
import { archiveQuestionAction } from '@/features/questions/actions';
import { DataTable } from '@/features/shared/components/DataTable';
import { StatusBadge } from '@/features/shared/components/StatusBadge';
import {
  cell,
  control,
  field,
  link,
  primaryButton,
  secondaryButton,
} from '@/features/shared/components/ui';
import type { Question } from '@/features/shared/domain/types';
import {
  collectTags,
  filterQuestions,
  questionStatus,
} from '@/features/teacher/lib/question-filter';

const button = `${control} text-[var(--color-primary)] hover:bg-[var(--color-primary-soft)]`;

export function QuestionBank({ questions }: { questions: Question[] }) {
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState('all');
  const [hidden, setHidden] = useState<string[]>([]);
  const [message, setMessage] = useState('');
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const tags = useMemo(() => collectTags(questions), [questions]);
  const visible = useMemo(() => filterQuestions(questions, query, tag), [questions, query, tag]);
  const view = questions.length === 0 ? 'empty' : 'default';

  const archive = (questionId: string) => {
    setPendingId(questionId);
    startTransition(async () => {
      try {
        await archiveQuestionAction(questionId);
        setHidden((ids) => [...ids, questionId]);
        setMessage('Đã lưu trữ câu hỏi.');
      } catch {
        setMessage('Không thể lưu trữ câu hỏi.');
      } finally {
        setPendingId(null);
      }
    });
  };

  const status = (q: Question) => {
    const config = questionStatus(q, hidden);
    return <StatusBadge tone={config.tone}>{config.label}</StatusBadge>;
  };
  const actions = (q: Question) => (
    <div className="flex gap-2">
      <Link href={`/teacher/questions/${q.id}`} className={`${button} inline-flex items-center`}>
        Sửa
      </Link>
      <button
        type="button"
        disabled={isPending && pendingId === q.id}
        onClick={() => archive(q.id)}
        className={button}
      >
        {isPending && pendingId === q.id ? 'Đang lưu trữ...' : 'Lưu trữ'}
      </button>
    </div>
  );
  const titleLink = (q: Question) => (
    <Link href={`/teacher/questions/${q.id}`} className={link}>
      {q.prompt}
    </Link>
  );

  return (
    <DataTable
      title="Ngân hàng câu hỏi"
      sectionTitle="Bảng câu hỏi"
      actions={
        <div className="flex flex-wrap gap-2">
          <Link
            href="/teacher/questions/import"
            className={`${secondaryButton} inline-flex items-center`}
          >
            Nhập từ CSV
          </Link>
          <Link
            href="/teacher/questions/new"
            className={`${primaryButton} inline-flex items-center`}
          >
            Tạo câu hỏi
          </Link>
        </div>
      }
      headings={['Câu hỏi', 'Loại', 'Tag', 'Điểm', 'Trạng thái', 'Thao tác']}
      rows={visible}
      rowKey={(q) => q.id}
      renderCells={(q) => [
        titleLink(q),
        QUESTION_TYPE_LABEL[q.type],
        q.tags.join(', '),
        q.points,
        status(q),
        actions(q),
      ]}
      renderCard={(q) => (
        <>
          {titleLink(q)}
          <p className={cell}>
            {q.tags.join(', ')} · {q.points} điểm · {status(q)}
          </p>
          {actions(q)}
        </>
      )}
      view={view}
      emptyMessage="Chưa có câu hỏi"
      errorMessage="Không tải được dữ liệu"
    >
      {message && (
        <p role="status" className={cell}>
          {message}
        </p>
      )}
      {view === 'default' && (
        <div className="flex flex-wrap gap-3">
          <label className={field}>
            Tìm kiếm
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className={control}
            />
          </label>
          <label className={field}>
            Tag
            <select value={tag} onChange={(e) => setTag(e.target.value)} className={control}>
              <option value="all">Tất cả</option>
              {tags.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
    </DataTable>
  );
}
