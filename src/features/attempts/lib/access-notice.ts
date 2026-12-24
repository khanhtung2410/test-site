export const ATTEMPT_ACCESS_NOTICE_KEY = 'attempt-access-notice';

export const ATTEMPT_UNAVAILABLE_NOTICE =
  'Lượt làm này không còn khả dụng hoặc phiên đăng nhập đã kết thúc. Vui lòng đăng nhập lại để tiếp tục.';

export function storeAttemptAccessNotice() {
  try {
    sessionStorage.setItem(ATTEMPT_ACCESS_NOTICE_KEY, ATTEMPT_UNAVAILABLE_NOTICE);
  } catch {
    // Không ghi được sessionStorage: trang đích vẫn mở bình thường.
  }
}

export function consumeAttemptAccessNotice(): string {
  try {
    const notice = sessionStorage.getItem(ATTEMPT_ACCESS_NOTICE_KEY);
    if (!notice) return '';
    sessionStorage.removeItem(ATTEMPT_ACCESS_NOTICE_KEY);
    return notice;
  } catch {
    return '';
  }
}
