/* Offline-Cache: App-Dateien werden gespeichert, Marktdaten (Binance, Archiv) nie.
   Eine neue Version wartet, bis die Seite „Neu laden“ bestätigt (Update-Banner). */
const CACHE = 'edge-lab-replay-v59';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))); });
self.addEventListener('message', (e) => { if (e.data === 'skipWaiting') self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/data/')) return;
  /* Netz zuerst, damit Updates sofort ankommen. Hängt das Netz länger als 2,5 s, startet die App aus dem Speicher;
     die frische Fassung wird im Hintergrund trotzdem abgelegt. Offline immer aus dem Speicher. */
  const net = fetch(e.request).then((r) => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(key(e.request), copy)); } return r; });
  const mem = () => caches.match(key(e.request)).then((r) => r || (e.request.mode === 'navigate' ? caches.match('./index.html') : undefined));
  e.waitUntil(net.catch(() => {}));
  e.respondWith(Promise.race([net.catch(() => null), new Promise((res) => setTimeout(res, 2500, null))]).then((r) => r || mem().then((m) => m || net)));
});
/* Startseite mit Zusätzen (?hud=1 …) teilt sich einen Eintrag; Unterseiten wie /beta/ oder /zuhoerer/ behalten ihren eigenen */
function key(req) {
  const p = new URL(req.url).pathname, root = new URL('./', location.href).pathname;
  return req.mode === 'navigate' && (p === root || p === root + 'index.html') ? './index.html' : req;
}
