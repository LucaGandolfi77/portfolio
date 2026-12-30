/* Retired legacy SHHH worker: unregisters itself, caches nothing, intercepts nothing. */
self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(self.registration.unregister().then(function () { return true; }));
});
