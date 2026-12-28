'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { importQuestionsFromCsvAction } from '@/features/questions/actions';
import { initialActionState } from '@/features/shared/action-state';
import {
  control,
  field,
  hint,
  link,
  primaryButton,
  secondaryButton,
} from '@/features/shared/components/ui';

export function CsvImportForm({ maxRows }: { maxRows: number }) {
  const [state, formAction, pending] = useActionState(
    importQuestionsFromCsvAction,
    initialActionState,
  );
  const report = state.importReport;
  const fileErrors = state.fieldErrors.file ?? [];

  return (
    <form action={formAction} className="space-y-4" encType="multipart/form-data">
      <div className="space-y-2">
        <p className="text-sm text-[var(--color-neutral-600)]">
          Tải file CSV theo mẫu để nhập nhiều câu hỏi cùng lúc. Dòng hợp lệ sẽ được lưu, dòng lỗi sẽ
          được báo theo số dòng.
        </p>
        <Link href="/templates/mau-nhap-cau-hoi.csv" download className={link}>
          Tải file mẫu CSV
        </Link>
      </div>

      <label className={field}>
        File CSV
        <input
          name="file"
          type="file"
          accept=".csv,text/csv"
          required
          className={`${control} w-full`}
        />
      </label>
      <p className={hint}>Hỗ trợ file .csv mã hóa UTF-8, tối đa {maxRows} dòng dữ liệu.</p>

      <label className="flex min-h-[44px] items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="dryRun"
          value="true"
          className="h-5 w-5 accent-[var(--color-primary)]"
        />
        Chỉ kiểm tra, chưa lưu
      </label>

      {state.message && fileErrors.length === 0 && (
        <p role={state.ok ? 'status' : 'alert'} className="text-sm">
          {state.message}
        </p>
      )}

      {fileErrors.length > 0 && (
        <div
          role="alert"
          className="rounded-lg border border-[var(--color-error)] p-3 text-sm text-[var(--color-error)]"
        >
          <p className="font-medium">Lỗi file</p>
          {state.message && state.message !== fileErrors[0] && (
            <p className="mt-1">{state.message}</p>
          )}
          <ul className="mt-1 list-disc pl-5">
            {fileErrors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        </div>
      )}

      {report && (
        <div className="space-y-3 rounded-lg border border-[var(--color-border)] p-3 text-sm">
          <p className="font-medium">Kết quả nhập</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>Số dòng đã nhập: {report.importedCount}</li>
            <li>Số dòng bỏ qua vì trùng: {report.skippedDuplicates.length}</li>
            <li>Số dòng lỗi: {report.errorCount}</li>
            {report.dryRun && <li>Chế độ: chỉ kiểm tra, chưa lưu dữ liệu.</li>}
          </ul>

          {report.ignoredColumns.length > 0 && (
            <p>Cột bị bỏ qua: {report.ignoredColumns.join(', ')}</p>
          )}

          {report.skippedDuplicates.length > 0 && (
            <div>
              <p className="font-medium">Dòng bị bỏ qua vì trùng</p>
              <ul className="mt-1 list-disc pl-5">
                {report.skippedDuplicates.map((item) => (
                  <li
                    key={`${item.lineNumber}-${item.duplicateOfLine ?? item.existingQuestionId ?? 'dup'}`}
                  >
                    Dòng {item.lineNumber}
                    {item.duplicateOfLine ? `: trùng với dòng ${item.duplicateOfLine}` : ''}
                    {item.existingQuestionId ? (
                      <>
                        {': trùng với câu hỏi đã có ('}
                        <Link
                          href={`/teacher/questions/${item.existingQuestionId}`}
                          className="font-semibold underline underline-offset-2"
                        >
                          mở câu hỏi
                        </Link>
                        {')'}
                      </>
                    ) : (
                      ''
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {report.errors.length > 0 && (
            <div>
              <p className="font-medium">Chi tiết lỗi</p>
              <ul className="mt-1 list-disc pl-5">
                {report.errors.map((error, index) => (
                  <li key={`${error.lineNumber}-${error.column ?? ''}-${index}`}>
                    Dòng {error.lineNumber}
                    {error.column ? `, cột ${error.column}` : ''}: {error.message}
                  </li>
                ))}
              </ul>
              {report.errorCount > report.errors.length && (
                <p className="mt-1 text-[var(--color-neutral-600)]">
                  Và {report.errorCount - report.errors.length} lỗi khác.
                </p>
              )}
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? 'Đang xử lý...' : 'Nhập CSV'}
        </button>
        <Link href="/teacher/questions" className={secondaryButton}>
          Quay lại danh sách
        </Link>
      </div>
    </form>
  );
}
