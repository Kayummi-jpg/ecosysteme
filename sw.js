/* Service worker : rend l'app instantanée et utilisable hors-ligne.
   - À chaque nouvelle VERSION, tous les fichiers cités dans index.html sont copiés sur
     l'appareil (rien à déclarer ici quand vous ajoutez un module), puis servis depuis cette
     copie : aucun réseau attendu à l'ouverture.
   - ⚠ Après toute modification publiée, augmentez VERSION, sinon les appareils gardent l'ancienne.
   - Sur l'ordinateur de développement (localhost), le réseau passe d'abord. */
const VERSION = 'eco-v13';
const EXTERNAL = ['flagcdn.com', 'cdn.jsdelivr.net'];
const DEV = ['localhost', '127.0.0.1'].includes(location.hostname);
const keep = (cache, req, res) => { if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone()).catch(() => {}); return res; };

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const page = await fetch('./index.html', { cache: 'no-cache' });
    if (!page.ok) throw new Error('index.html');
    const html = await page.clone().text();
    const files = [...new Set([...html.matchAll(/["']((?:js|data|css|icons)\/[^"']+|manifest\.webmanifest)["']/g)].map((m) => m[1]))];
    const cache = await caches.open(VERSION);
    await cache.addAll(files.map((f) => new Request(f, { cache: 'no-cache' }))); // tout ou rien : jamais de version à moitié installée
    await cache.put('./index.html', page);
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== 'eco-ext').map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Drapeaux et carte du monde : ne changent jamais, gardés hors-ligne
  if (EXTERNAL.includes(url.hostname)) {
    e.respondWith(caches.open('eco-ext').then(async (cache) => (await cache.match(req)) || keep(cache, req, await fetch(req))));
    return;
  }
  if (url.origin !== location.origin) return;
  const home = new URL('./', location.href).pathname;
  const key = url.pathname === home ? './index.html' : req;
  e.respondWith(caches.open(VERSION).then(async (cache) => {
    const hit = await cache.match(key, { ignoreSearch: true });
    if (hit && !DEV) return hit;
    try { return keep(cache, key, await fetch(req)); }
    catch (err) { return hit || Response.error(); }
  }));
});
