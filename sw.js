// EMB BUSES - Mobile PWA Service Worker (v2.7)
const CACHE_NAME = 'emb-buses-php-revamp27';

const STATIC_ASSETS = [
  './styles.css?v=ui68',
  './revamp.css?v=23',
  './revamp.js?v=20',
  './assets/images/station-hero.jpg',
  './interface.js?v=ui66',
  './dropdowns.js?v=ui66',
  './fonts/noto-sans-latin.woff2',
  './assets/vendor/singlish-to-sinhala-1.3.5/sinhala-toggle.css',
  './assets/vendor/singlish-to-sinhala-1.3.5/singlish-to-sinhala.min.js',
  './translations.js?v=ui66',
  './app.js?v=ui73',
  './manifest.json',
  './fonts/AFSandarenu-Regular.ttf',
  './assets/fontawesome/css/all.min.css',
  './assets/fontawesome/webfonts/fa-solid-900.woff2',
  './assets/fontawesome/webfonts/fa-regular-400.woff2',
  './assets/fontawesome/webfonts/fa-brands-400.woff2',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-192.png',
  './icons/maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon-16.png',
  './icons/favicon-32.png'
];

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => Promise.all(
      cacheNames.map((cache) => (cache.startsWith('emb-buses-php-') && cache !== CACHE_NAME ? caches.delete(cache) : null))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (url.origin !== location.origin) return;

  // Never cache Admin, Login, Logout, User Management or Backup Tools
  if (
    url.pathname.endsWith('admin.php') ||
    url.pathname.endsWith('login.php') ||
    url.pathname.endsWith('logout.php') ||
    url.pathname.includes('/api/users.php') ||
    url.pathname.includes('/api/admin_tools.php') ||
    url.pathname.includes('/api/platform.php')
  ) {
    event.respondWith(fetch(event.request));
    return;
  }

  // Network-First with Offline Cache Fallback for API, Shell, Styles & Scripts
  if (
    url.pathname.includes('/api/buses.php') ||
    url.pathname.includes('/api/fares.php') ||
    url.pathname.endsWith('/api/buses.php') && url.searchParams.get('snapshot') === '1' ||
    url.pathname.endsWith('index.php') ||
    url.pathname.endsWith('/') ||
    url.pathname.endsWith('.css') ||
    url.pathname.endsWith('.js')
  ) {
    event.respondWith(
      fetch(event.request).then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const clone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return networkResponse;
      }).catch(async (networkError) => {
        let cached = await caches.match(event.request);
        if (!cached && event.request.mode === 'navigate') {
          cached = await caches.match(event.request, { ignoreSearch: true }) || await caches.match('./index.php') || await caches.match('./');
        }
        if (!cached) throw networkError;
        const headers = new Headers(cached.headers);
        headers.set('X-Offline-Cache', 'true');
        return new Response(cached.body, {
          status: cached.status,
          statusText: cached.statusText,
          headers
        });
      })
    );
    return;
  }

  // Cache-First / Stale-While-Revalidate for Static Assets (CSS, JS, Fonts, Icons)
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
});
