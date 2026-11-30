'use client';

import Link from 'next/link';
import { useState } from 'react';
import { DataTable } from '@/features/shared/components/DataTable';
import { StatusBadge } from '@/features/shared/components/StatusBadge';
import { cell, control, field, link } from '@/features/shared/components/ui';
import type { Question } from '@/features/shared/domain/types';

const button = `${control} text-[var(--color-primary)] hover:bg-[var(--color-primary-soft)]`;

type View = 'default' | 'empty' | 'error';

export function QuestionBank({ questions, view }: { questions: Question[]; view: View }) {
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState('all');
  const [hidden, setHidden] = useState<string[]>([]);
  const [message, setMessage] = useState('');
  const tags = [...new Set(questions.flatMap((q) => q.tags))].sort();
  const visible = questions.filter(
    (q) => (tag === 'all' || q.tags.includes(tag)) && q.prompt.includes(query.trim()),
  );
  const status = (q: Question) =>
    hidden.includes(q.id) || q.archived ? (
      <StatusBadge tone="warning">Đã lưu trữ</StatusBadge>
    ) : (
      <StatusBadge tone="success">Đang dùng</StatusBadge>
    );
  const actions = (q: Question) => (
    <div className="flex gap-2">
      <button type="button" onClick={() => setMessage(`Sửa ${q.id}: mô phỏng`)} className={button}>
        Sửa
      </button>
      <button
        type="button"
        onClick={() => {
          setHidden((ids) => [...ids, q.id]);
          setMessage(`Đã lưu trữ ${q.id}`);
        }}
        className={button}
      >
        Lưu trữ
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
      headings={['Câu hỏi', 'Loại', 'Tag', 'Điểm', 'Trạng thái', 'Thao tác']}
      rows={visible}
      rowKey={(q) => q.id}
      renderCells={(q) => [
        titleLink(q),
        q.type === 'MULTI' ? 'Nhiều đáp án' : 'Một đáp án',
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
