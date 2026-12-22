/* Service worker : rend l'app utilisable hors-ligne.
   Stratégie « réseau d'abord » : en ligne, vous avez toujours la dernière
   version (utile quand vous ajoutez un module) ; hors-ligne, la copie en
   cache prend le relais. Tout fichier chargé une fois est mis en cache
   automatiquement — rien à déclarer ici quand vous ajoutez un module. */
const VERSION = 'eco-v7';
const EXTERNAL = ['flagcdn.com', 'cdn.jsdelivr.net'];
const SHELL = ['./', './index.html', './css/style.css', './js/core.js', './js/sync.js','./manifest.webmanifest', './icons/icon.svg'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== 'eco-ext').map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Ressources externes immuables (drapeaux, carte du monde) : cache d'abord, gardées hors-ligne
  if (EXTERNAL.includes(url.hostname)) {
    e.respondWith(caches.open('eco-ext').then(async (cache) => {
      const hit = await cache.match(req); if (hit) return hit;
      const res = await fetch(req);
      if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
      return res;
    }));
    return;
  }
  if (url.origin !== location.origin) return;
  // Grosses données : copie locale tout de suite, mise à jour en arrière-plan (prête au lancement suivant)
  if (url.pathname.includes('/data/')) {
    e.respondWith(caches.open(VERSION).then(async (cache) => {
      const hit = await cache.match(req, { ignoreSearch: true });
      const net = fetch(req).then((res) => { if (res && res.ok) cache.put(req, res.clone()); return res; });
      if (!hit) return net;
      e.waitUntil(net.catch(() => {}));
      return hit;
    }));
    return;
  }
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 4000); // réseau lent → on bascule sur le cache
      const res = await fetch(req, { signal: ctrl.signal });
      clearTimeout(t);
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    } catch (err) {
      const cached = await cache.match(req, { ignoreSearch: true });
      return cached || (req.mode === 'navigate' ? cache.match('./index.html') : Response.error());
    }
  })());
});
