/**
 * Số giây còn lại giữa hai mốc ISO, làm tròn lên và không bao giờ âm.
 * Làm tròn lên để đồng hồ không hiện 00:00:00 khi server vẫn còn thời gian.
 * `state === 'near'` trả trước 300 giây để khớp màn hình mô phỏng.
 */
export function remainingSeconds(expiresAt: string, serverNow: string, state?: string): number {
  if (state === 'near') return 300;
  const delta = Date.parse(expiresAt) - Date.parse(serverNow);
  return Number.isFinite(delta) ? Math.max(0, Math.ceil(delta / 1000)) : 0;
}

/**
 * Giá còn lại tính từ offset máy khách để ticking hiển thị.
 * `expiresAt` - `clientNowMs + serverOffsetMs`, làm tròn lên, floor 0.
 */
export function remainingSecondsFromOffset(
  expiresAt: string,
  clientNowMs: number,
  serverOffsetMs: number,
): number {
  const effectiveNow = clientNowMs + serverOffsetMs;
  const delta = Date.parse(expiresAt) - effectiveNow;
  return Number.isFinite(delta) ? Math.max(0, Math.ceil(delta / 1000)) : 0;
}

/**
 * Định dạng số giây thành `HH:MM:SS`, mỗi phần tối thiểu 2 chữ số.
 */
export function clock(value: number): string {
  return [Math.floor(value / 3600), Math.floor((value % 3600) / 60), value % 60]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');
}

/**
 * Mốc thông báo cho trình đọc màn hình: chỉ có mốc 5 phút và 1 phút.
 */
export function timerMilestone(remaining: number): string {
  if (remaining <= 60) return 'Còn 1 phút';
  if (remaining <= 300) return 'Còn 5 phút';
  return '';
}
