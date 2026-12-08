// Service worker de Yiri : notifications push, et démarrage rapide.
// - Les fichiers de l'app (/assets/…, au nom unique à chaque version) sont
//   gardés : l'app installée s'ouvre sans les retélécharger.
// - La page elle-même passe d'abord par le réseau (pour avoir toujours la
//   dernière version), et ne se sert de la copie gardée que hors connexion.
// - Les données (le serveur) ne sont jamais mises en cache ici.
const CACHE = 'yiri-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((cles) => Promise.all(cles.filter((c) => c !== CACHE).map((c) => caches.delete(c))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // le serveur de données : jamais en cache
  if (url.pathname.startsWith('/assets/') || /\.(png|svg|woff2?|ico)$/.test(url.pathname)) {
    event.respondWith(
      caches.open(CACHE).then(async (cache) => {
        const garde = await cache.match(req);
        if (garde) return garde;
        const rep = await fetch(req);
        if (rep.ok) cache.put(req, rep.clone());
        return rep;
      })
    );
    return;
  }
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((rep) => { const copie = rep.clone(); caches.open(CACHE).then((c) => c.put('/index.html', copie)); return rep; })
        .catch(() => caches.match('/index.html'))
    );
  }
});

self.addEventListener('push', (event) => {
  let data = { title: "Yiri", body: 'Nouveau rappel' };
  try {
    if (event.data) data = event.data.json();
  } catch (e) {
    // payload non-JSON, on garde les valeurs par défaut plutôt que de planter
  }

  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      // requireInteraction : la notification reste affichée tant que tu ne
      // l'as pas explicitement fermée/cliquée, au lieu de disparaître toute
      // seule après quelques secondes (comportement par défaut du navigateur,
      // trop discret pour un rappel qu'on ne doit pas manquer).
      requireInteraction: true,
      // Motif de vibration — pris en compte sur Android, ignoré sans effet
      // sur iOS/desktop (aucun risque à le laisser).
      vibrate: [200, 100, 200],
      tag: 'yiri-rappel',
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      // Si l'app est déjà ouverte dans un onglet, on le met au premier plan
      // plutôt que d'en ouvrir un nouveau — évite d'empiler des onglets à
      // chaque notification cliquée.
      for (const client of clientList) {
        if ('focus' in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow('/');
    })
  );
});
