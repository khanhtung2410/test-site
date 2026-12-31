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

/**
 * Định dạng mốc ISO theo giờ Việt Nam (Asia/Ho_Chi_Minh, D-10) để hiển thị.
 * Ngày rỗng hoặc không hợp lệ trả `'—'` thay vì chuỗi ISO hoặc `NaN`.
 */
export function formatDateTime(value: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(date);
}

/**
 * Định dạng số giây thành cụm phút/giây dễ đọc.
 * Giá trị âm hoặc không hữu hạn được kẹp về 0.
 */
export function formatDuration(totalSeconds: number): string {
  const seconds = Number.isFinite(totalSeconds) ? Math.max(0, Math.floor(totalSeconds)) : 0;
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  if (minutes === 0) return `${remainder} giây`;
  if (remainder === 0) return `${minutes} phút`;
  return `${minutes} phút ${remainder} giây`;
}
