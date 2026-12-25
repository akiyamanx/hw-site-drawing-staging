// COCOMI現調図（お試し）のサービスワーカー v2.05-stg（現調ガイド追加）
// 本番(/hw-site-drawing/)とお試し版は同じオリジンなので、キャッシュ名を分ける。本番のキャッシュは触らない。
// 扱うのはこのフォルダ（登録 scope）の中の、同じオリジンの GET だけ。認証付き通信と GET 以外はキャッシュしない。
// 画面はネット優先（毎回サーバーに確認）。届かないときだけ控えを使う。保存データには触らない。
const IS_STAGING = /^\/hw-site-drawing-staging(\/|$)/.test((self.location && self.location.pathname) || '');
const CACHE_NAME = IS_STAGING ? 'hwdraw-stg-v2.05-stg' : 'hwdraw-v1.69';
const SCOPE_URL = new URL(self.registration ? self.registration.scope : './', self.location.href);
function ownCache(name) {
  if (IS_STAGING) return name.indexOf('hwdraw-stg-') === 0;
  return name.indexOf('hwdraw-') === 0 && name.indexOf('hwdraw-stg-') !== 0;
}
const ASSETS = [
  './',
  './index.html',
  './hw-survey.js?v=2.05',
  './hw-survey-drawing.js?v=2.04',
  './hw-guide.js?v=1.89',
  './hw-guide-ui.js?v=1.89',
  './hw-sheet-preview.js?v=1.89',
  './hw-hearing.js?v=2.03',
  './hw-hearing-ui.js?v=2.03',
  './hw-mail-transport.js?v=1.89',
  './hw-mail-source.js?v=1.89',
  './hw-request-parser.js?v=1.89',
  './hw-request-reader.js?v=1.89',
  './hw-source-read.js?v=1.89',
  './hw-guide.css?v=1.89',
  './hw-drive-sync.js?v=1.89',
  './manifest.webmanifest',
  './opening.css',
  './opening.js',
  './opening-scene.js',
  './opening-audio.js',
  './sw.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-192.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png'
];

function shouldHandle(request) {
  if (!request || request.method !== 'GET') return false;
  try {
    const url = new URL(request.url);
    if (request.headers && request.headers.get && request.headers.get('Authorization')) return false;
    if (request.headers && request.headers.get && request.headers.get('range')) return false;
    if (url.origin !== self.location.origin) return false;
    if (url.pathname.indexOf(SCOPE_URL.pathname) !== 0) return false;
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
