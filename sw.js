/* ZyvoPlay service worker: the app opens INSTANTLY from the phone (stale-while-revalidate) and updates itself in the background.
   Downloaded videos live in IndexedDB. A new version appears the next time the app is opened. */
const C = 'zyvoplay-shell-v3', SHELL = ['/index.html', '/config.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(SHELL).catch(() => {})).then(() => self.skipWaiting())) });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())) });
function refresh(req, key) { return fetch(req, { cache: 'no-cache' }).then(r => { if (r && r.ok) { const cp = r.clone(); caches.open(C).then(c => c.put(key || req, cp)) } return r }) }
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/') || u.pathname.startsWith('/live/')) return;
  if (e.request.mode === 'navigate') {            // / and /v/<id> both open the cached app at once, then it is refreshed
    e.respondWith(caches.match('/index.html').then(hit => { const net = refresh('/index.html'); return hit || net.catch(() => new Response('Offline', { status: 503 })) }));
    return;
  }
  e.respondWith(caches.match(e.request).then(hit => { const net = refresh(e.request); return hit || net.catch(() => caches.match(e.request)) }));
});
