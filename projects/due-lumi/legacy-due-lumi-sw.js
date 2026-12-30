/* I Due Lumi — legacy entry service worker (scoped, solo pagina storica) */
const LEGACY_CACHE = 'due-lumi-legacy-v1';
const LEGACY_ASSETS = [
  './legacy-due-lumi.html',
  './legacy-due-lumi.webmanifest',
  './legacy-due-lumi-sw.js',
  './icon.svg',
  './icons/apple-touch-icon.png',
  './assets/blender/state-title.webp',
  '../_shared/tokens.css',
  '../_shared/base.css'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(LEGACY_CACHE)
      .then(cache => cache.addAll(LEGACY_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(key => key.indexOf('due-lumi-legacy-') === 0 && key !== LEGACY_CACHE)
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  let url;
  try { url = new URL(request.url); } catch (error) { return; }
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    caches.match(request).then(hit => hit || fetch(request).then(response => {
      if (response && response.status === 200) {
        const copy = response.clone();
        caches.open(LEGACY_CACHE).then(cache => cache.put(request, copy)).catch(() => {});
      }
      return response;
    }))
  );
});
