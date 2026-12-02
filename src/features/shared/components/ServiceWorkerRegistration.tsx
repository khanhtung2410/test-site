'use client';

import { useEffect } from 'react';

export function ServiceWorkerRegistration() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) {
      sessionStorage.setItem('exam-offline-reload-error', 'true');
      window.dispatchEvent(new Event('exam-offline-reload-error'));
      return;
    }

    void navigator.serviceWorker
      .register('/service-worker.js')
      .then(() => sessionStorage.removeItem('exam-offline-reload-error'))
      .catch(() => {
        sessionStorage.setItem('exam-offline-reload-error', 'true');
        window.dispatchEvent(new Event('exam-offline-reload-error'));
      });
  }, []);

  return null;
}
