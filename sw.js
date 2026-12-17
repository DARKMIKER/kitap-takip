const CACHE_NAME = 'kitap-takip-cache-v2';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(ASSETS))
      .catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // version.json her zaman doğrudan GitHub'dan önbelleksiz çekilir
  if (url.pathname.endsWith('/version.json') || url.pathname.endsWith('version.json')) {
    event.respondWith(fetch(event.request, { cache: 'no-store' }));
    return;
  }

  // Kullanıcı "Şimdi Güncelle" dediğinde (?update=...) taze sürüm çekilir ve önbellek yenilenir
  if (url.searchParams.has('update')) {
    event.respondWith(
      fetch(event.request, { cache: 'no-store' })
        .then((resp) => {
          if (resp && resp.status === 200) {
            const copy1 = resp.clone();
            const copy2 = resp.clone();
            event.waitUntil(
              caches.open(CACHE_NAME).then((cache) =>
                Promise.all([
                  cache.put('./index.html', copy1),
                  cache.put('./', copy2)
                ])
              ).catch(() => {})
            );
          }
          return resp;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Normal açılış: Önbellekten hızlı açılır; yeni sürüm varsa uygulama içi pencere bildirir
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(event.request, { cache: 'no-store' }).then((resp) => {
        if (resp && resp.status === 200) {
          const copy = resp.clone();
          event.waitUntil(
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {})
          );
        }
        return resp;
      });
    })
  );
});
