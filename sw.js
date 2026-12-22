/* Отключает старый service worker и очищает его кэши, чтобы новые версии применялись сразу. */
self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil((async function () {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.filter(function (key) { return /^mf-/.test(key); }).map(function (key) { return caches.delete(key); }));
    } catch (e) {}
    let clients = [];
    try { clients = await self.clients.matchAll({ type: 'window' }); } catch (e) {}
    try { await self.registration.unregister(); } catch (e) {}
    clients.forEach(function (client) {
      try { client.navigate(client.url).catch(function () {}); } catch (e) {}
    });
  })());
});
