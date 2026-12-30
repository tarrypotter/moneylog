/* 머니로그 — 오프라인 캐시 (이 폴더의 요청만 다룬다)
   화면은 네트워크 먼저, 끊기면 캐시. 아이콘은 캐시 먼저. 글꼴은 버전이 박힌 주소라 한 번 받으면 그대로 쓴다. */
const VERSION = '3.1.1';
const CACHE = 'moneylog-shell-' + VERSION;
const LIB = 'mlog-lib-1';
const FONT = 'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/';
const FONT_CSS = FONT + 'dist/web/variable/pretendardvariable-dynamic-subset.min.css';
const CORE = ['./', './index.html', './manifest.json', './apple-touch-icon.png', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './favicon-32.png'];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await Promise.all(CORE.map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => null)));
    const l = await caches.open(LIB);
    if (!(await l.match(FONT_CSS))) await l.add(new Request(FONT_CSS, { mode: 'cors' })).catch(() => null);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('moneylog-') && k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

const shell = async () => (await caches.match('./index.html')) || (await caches.match('./')) || Response.error();

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (req.url.startsWith(FONT)) {
    e.respondWith((async () => {
      const l = await caches.open(LIB), hit = await l.match(req.url);
      if (hit) return hit;
      const r = await fetch(req);
      if (r.ok) l.put(req.url, r.clone()).catch(() => {});
      return r;
    })());
    return;
  }
  if (!req.url.startsWith(self.registration.scope)) return;

  if (req.mode === 'navigate') {
    /* 다른 앱에서 공유한 결제 문자는 서버로 보내지 않고 저장된 화면으로 연다 */
    if (url.searchParams.has('text') || url.searchParams.has('title')) {
      e.respondWith(shell().then((r) => (r.ok ? r : fetch('./index.html'))));
      return;
    }
    e.respondWith((async () => {
      try {
        const r = await fetch(req);
        if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put('./index.html', copy)).catch(() => {}); }
        return r;
      } catch (err) { return shell(); }
    })());
    return;
  }
  e.respondWith((async () => {
    const hit = await caches.match(req);
    if (hit) return hit;
    const r = await fetch(req);
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {}); }
    return r;
  })());
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const w = all.find((c) => c.url.startsWith(self.registration.scope));
    return w ? w.focus() : self.clients.openWindow('./');
  })());
});
