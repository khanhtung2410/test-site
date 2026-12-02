/**
 * Định dạng mốc nộp bài ISO thành `HH:mm, DD/MM/YYYY` theo giờ UTC.
 * Ngày không phân tích được trả `'—'` thay vì chuỗi `NaN`.
 */
export function formatSubmittedAt(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const hours = String(date.getUTCHours()).padStart(2, '0');
  const minutes = String(date.getUTCMinutes()).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${hours}:${minutes}, ${day}/${month}/${date.getUTCFullYear()}`;
}
