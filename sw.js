const CACHE_NAME = 'chantier-pwa-v7-cache-v1';

// Fichiers locaux indispensables au fonctionnement hors-ligne
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './manifest.json',
  './jszip.min.js'
];

// Installation : mise en cache immédiate et activation sans attendre
self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE).catch((err) => {
        console.warn('Certains fichiers initiaux n\'ont pas pu être mis en cache :', err);
      });
    })
  );
});

// Activation : suppression automatique de tous les anciens caches (V5, V6, etc.)
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      );
    }).then(() => self.clients.claim())
  );
});

// Interception des requêtes :
// - JAMAIS de cache sur l'API GitHub (pour éviter les données obsolètes ou corrompues)
// - Network-First pour les fichiers de l'application (toujours la dernière version en ligne, repli hors-ligne)
self.addEventListener('fetch', (event) => {
  const reqUrl = new URL(event.request.url);

  // Ne pas intercepter les requêtes non-GET ni les appels à l'API GitHub
  if (event.request.method !== 'GET' || reqUrl.hostname === 'api.github.com') {
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseClone);
          });
        }
        return networkResponse;
      })
      .catch(() => {
        return caches.match(event.request).then((cachedResponse) => {
          if (cachedResponse) return cachedResponse;
          if (event.request.mode === 'navigate') {
            return caches.match('./index.html');
          }
        });
      })
  );
});
