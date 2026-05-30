// Minimal Service Worker to satisfy PWA installability criteria
const CACHE_NAME = 'canelo-sweet-pwa-v1';

self.addEventListener('install', (e) => {
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (e) => {
  // Simple fetch pass-through allowing normal online operations while satisfying the browser's PWA criteria
  e.respondWith(
    fetch(e.request).catch(() => {
      return caches.match(e.request);
    })
  );
});
