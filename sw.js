// Service worker : l'appli fonctionne sans connexion
const VERSION = 'implantation-v14';
const FICHIERS = [
  './', 'index.html', 'css/app.css', 'js/app.js', 'js/symbols.js', 'js/catalog.js', 'js/store.js', 'js/editeur.js',
  'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  'vendor/pdf.min.mjs', 'vendor/pdf.worker.min.mjs',
];
self.addEventListener('install', (e) => {
  // si un fichier arrive vide (mise en ligne pas finie), l'installation échoue et sera retentée plus tard
  e.waitUntil(caches.open(VERSION).then(async c => {
    for (const f of FICHIERS) {
      const r = await fetch(new Request(f, { cache: 'reload' }));
      if (!r.ok || r.headers.get('content-length') === '0') throw new Error('fichier incomplet : ' + f);
      await c.put(f, r);
    }
  }).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Réseau d'abord (pour recevoir les mises à jour), cache si hors ligne
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(
    fetch(e.request, { cache: 'no-store' }).then(async r => {
      // réponse vide ou en erreur (GitHub en pleine mise en ligne) : on garde la version en cache
      const vide = r.headers.get('content-length') === '0';
      if (!r.ok || vide) { const c = await caches.match(e.request, { ignoreSearch: true }); if (c) return c; return r; }
      const copie = r.clone();
      caches.open(VERSION).then(c => c.put(e.request, copie));
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
