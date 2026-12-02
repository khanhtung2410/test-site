const cacheName = 'exam-offline-attempt-v1';
const offlineFiles = ['/offline-attempt.html', '/offline-attempt.js'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(cacheName)
      .then((cache) => cache.addAll(offlineFiles))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('exam-offline-attempt-') && key !== cacheName)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (
    request.method === 'GET' &&
    url.origin === self.location.origin &&
    url.pathname === '/offline-attempt.js'
  ) {
    event.respondWith(
      caches.open(cacheName).then(async (cache) => {
        const response = await cache.match(url.pathname);
        if (!response) throw new Error('Offline attempt script is not cached.');
        return response;
      }),
    );
    return;
  }

  if (
    request.method !== 'GET' ||
    request.mode !== 'navigate' ||
    url.origin !== self.location.origin ||
    !/^\/attempts\/[^/]+\/?$/.test(url.pathname)
  ) {
    return;
  }

  event.respondWith(
    fetch(request).catch(async () => {
      const cache = await caches.open(cacheName);
      const response = await cache.match('/offline-attempt.html');
      if (!response) throw new Error('Offline attempt page is not cached.');
      return response;
    }),
  );
});
