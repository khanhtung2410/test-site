'use client';

import { useEffect, useState } from 'react';
import { consumeAttemptAccessNotice } from './access-notice';

export function useAttemptAccessNotice(): string {
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    // Đọc sau khi effect hoàn tất để không gọi setState đồng bộ trong effect;
    // cờ active bảo đảm StrictMode cleanup không làm mất thông báo dùng một lần.
    queueMicrotask(() => {
      if (!active) return;
      const consumed = consumeAttemptAccessNotice();
      if (consumed) setNotice(consumed);
    });
    return () => {
      active = false;
    };
  }, []);

  return notice;
}
