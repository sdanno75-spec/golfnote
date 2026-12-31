// 圏外でも開けるように、アプリのファイルを iPhone の中に置く担当。
// アプリを直して公開するときは、下の VERSION と js/app.js の APP_VERSION を同じ数字に上げる。
const VERSION = '1.18.0', PRE = 'golfnote-', NAME = PRE + VERSION;
const FILES = ['./', 'index.html', 'style.css', 'manifest.json', 'icon-180.png', 'icon-512.png', 'top.jpg', 'brain.js', 'js/courses.js', 'js/store.js', 'js/stats.js', 'js/sample.js', 'js/consult.js', 'js/ai.js', 'js/voice.js', 'js/art.js', 'js/brain-host.js', 'js/app.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
// ほかのアプリの分は消さない（golfnote- で始まる古い分だけ消す）
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith(PRE) && n !== NAME).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.searchParams.has('fresh')) return;
  e.respondWith(caches.open(NAME).then(c => c.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? c.match('index.html') : null) || fetch(e.request))).then(r => r || fetch(e.request)));
});
