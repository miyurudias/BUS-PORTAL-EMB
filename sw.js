// Embilipitiya Bus Portal - Service Worker (PHP + SQLite Network-First for Dynamic Endpoints)
const CACHE_NAME = 'embilipitiya-bus-php-v2.0';

const STATIC_ASSETS = [
  './styles.css',
  './translations.js',
  './app.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => Promise.all(
      cacheNames.map((cache) => (cache !== CACHE_NAME ? caches.delete(cache) : null))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (url.origin === location.origin) {
    // Never serve stale cached responses for Admin, Login, Logout, or API routes
    if (url.pathname.includes('/api/') || url.pathname.endsWith('admin.php') || url.pathname.endsWith('login.php') || url.pathname.endsWith('logout.php')) {
      event.respondWith(fetch(event.request));
      return;
    }

    // Network-First for index.php so updated session/data loads fresh, with offline fallback
    if (url.pathname.endsWith('.php') || url.pathname.endsWith('/')) {
      event.respondWith(
        fetch(event.request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const clone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return networkResponse;
        }).catch(() => caches.match(event.request))
      );
      return;
    }

    // Stale-While-Revalidate for static assets
    event.respondWith(
      caches.match(event.request).then((cached) => {
        const net = fetch(event.request).then((res) => {
          if (res && res.status === 200) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return res;
        }).catch(() => cached);
        return cached || net;
      })
    );
  }
});
