// Prime Stay app: always tries the newest form first, and uses the saved copy when there is no internet.
// Only the blank form and icons are kept here. Resident entries are in IndexedDB and are never touched.
const CACHE = 'primestay-app-v1';
const FILES = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'];
self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('primestay-app-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || !r.url.startsWith(self.registration.scope)) return;
  const key = r.mode === 'navigate' ? './' : r;
  const saved = () => caches.open(CACHE).then(c => c.match(key));
  const net = fetch(r.url, { cache: 'no-cache' }).then(async res => {
    if (res.ok) await (await caches.open(CACHE)).put(key, res.clone());
    return res;
  });
  e.waitUntil(net.catch(() => {}));
  // slow or no internet: after 4 seconds, or on failure, open the saved copy
  const slow = new Promise(ok => setTimeout(ok, 4000)).then(saved).then(s => s || net);
  e.respondWith(Promise.race([net.then(res => res.ok ? res : saved().then(s => s || res)), slow]).catch(async () => (await saved()) || Response.error()));
});
