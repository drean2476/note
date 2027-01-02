// Rende l'app disponibile offline: prima la rete (max 3 s), poi la copia salvata.
const C = 'note-v34';
const FILES = ['./', 'app.js', 'store.js', 'text.js', 'colori.js', 'icons.js', 'config.js', 'style.css', 'themes.css', 'google-sans.woff2', 'google-sans-ext.woff2', 'google.js', 'importa.js', 'scan.js', 'ocr.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
const BIG = /(\.woff2|\.png)$/;
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C && x.startsWith('note-')).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || /(auth\.(html|js)|version\.json)$/.test(u.pathname)) return;
  e.respondWith((async () => {
    if (/\/ocr\//.test(u.pathname)) { const o = await caches.open('ocr-1'), m = await o.match(e.request); if (m) return m; const r = await fetch(e.request); if (r.ok) o.put(e.request, r.clone()); return r; } // motore di lettura: si scarica una volta sola
    const c = await caches.open(C), key = e.request.mode === 'navigate' ? './' : e.request, hit = await c.match(key, { ignoreSearch: true });
    if (hit && BIG.test(u.pathname)) return hit;
    const net = fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok && !r.redirected) c.put(key, r.clone()); return r; });
    if (!hit) return net;
    e.waitUntil(net.catch(() => {}));
    return Promise.race([net.catch(() => hit), new Promise(r => setTimeout(r, 3000, hit))]);
  })());
});
self.addEventListener('notificationclick', e => { e.notification.close(); const id = e.notification.data?.id || ''; e.waitUntil((async () => { const c = (await clients.matchAll({ type: 'window', includeUncontrolled: true }))[0]; if (c) { await c.focus().catch(() => {}); c.postMessage({ apri: id }); } else await clients.openWindow('./?apri=' + encodeURIComponent(id)); })()); });
