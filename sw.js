// COCOMI現調図（お試し）のサービスワーカー v1.67-stg
// 本番(/hw-site-drawing/)とお試し版は同じオリジンなので、キャッシュ名を分ける。本番のキャッシュは触らない。
// 認証付き通信と GET 以外はキャッシュしない。オープニング一式をオフラインでも使う。
const IS_STAGING = /^\/hw-site-drawing-staging(\/|$)/.test((self.location && self.location.pathname) || '');
const CACHE_NAME = IS_STAGING ? 'hwdraw-stg-v1.67-stg' : 'hwdraw-v1.67';
function ownCache(name) {
  if (IS_STAGING) return name.indexOf('hwdraw-stg-') === 0;
  return name.indexOf('hwdraw-') === 0 && name.indexOf('hwdraw-stg-') !== 0;
}
const ASSETS = [
  './',
  './index.html',
  './opening.css',
  './opening.js',
  './opening-scene.js',
  './opening-audio.js',
  './sw.js'
];

function shouldHandle(request) {
  if (!request || request.method !== 'GET') return false;
  try {
    const url = new URL(request.url);
    if (request.headers && request.headers.get && request.headers.get('Authorization')) return false;
    if (url.origin !== self.location.origin) return false;
    return true;
  } catch (e) { return false; }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.allSettled(ASSETS.map((path) => cache.add(new Request(path, { cache: 'reload' })))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((k) => ownCache(k) && k !== CACHE_NAME).map((k) => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (!shouldHandle(request)) return;
  event.respondWith((async () => {
    try {
      const fresh = await fetch(new Request(request, { cache: 'no-cache' }));
      if (fresh && fresh.ok) {
        const clone = fresh.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(request, clone)).catch(() => {});
      }
      return fresh;
    } catch (e) {
      const cached = await caches.open(CACHE_NAME).then((c) => c.match(request, { ignoreSearch: true }));
      if (cached) return cached;
      if (request.mode === 'navigate') {
        const page = await caches.open(CACHE_NAME).then((c) => c.match('./index.html'));
        if (page) return page;
      }
      throw e;
    }
  })());
});
