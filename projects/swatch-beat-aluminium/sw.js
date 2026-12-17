// versioning:start
const __VERSIONED_APP_ID = "swatch-beat-aluminium";
const __VERSIONED_APP_VERSION = "2.0.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = ["swatch-beat-"];
// versioning:end

/* Beat Aluminium — offline shell for the Swatch .beat tribute PWA. */
const CACHE = __VERSIONED_CACHE_NAME;
const CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './css/style.css',
  './js/beat-core.js',
  './js/app.js',
  './models3d/beat-aluminium.glb',
  './models3d/beat-ufo.glb',
  './models3d/frames/beat-00.png',
  './models3d/frames/beat-01.png',
  './models3d/frames/beat-02.png',
  './models3d/frames/beat-03.png',
  './models3d/frames/beat-04.png',
  './models3d/frames/beat-05.png',
  './models3d/frames/beat-06.png',
  './models3d/frames/beat-07.png',
  './models3d/frames/beat-08.png',
  './models3d/frames/beat-09.png',
  './models3d/frames/beat-10.png',
  './models3d/frames/beat-11.png',
  './models3d/frames/beat-12.png',
  './models3d/frames/beat-13.png',
  './models3d/frames/beat-14.png',
  './models3d/frames/beat-15.png',
  './models3d/frames/beat-16.png',
  './models3d/frames/beat-17.png',
  './models3d/frames/beat-18.png',
  './models3d/frames/beat-19.png',
  './models3d/frames/beat-20.png',
  './models3d/frames/beat-21.png',
  './models3d/frames/beat-22.png',
  './models3d/frames/beat-23.png',
  './models3d/frames/ufo-00.png',
  './models3d/frames/ufo-01.png',
  './models3d/frames/ufo-02.png',
  './models3d/frames/ufo-03.png',
  './models3d/frames/ufo-04.png',
  './models3d/frames/ufo-05.png',
  './models3d/frames/ufo-06.png',
  './models3d/frames/ufo-07.png',
  './models3d/frames/ufo-08.png',
  './models3d/frames/ufo-09.png',
  './models3d/frames/ufo-10.png',
  './models3d/frames/ufo-11.png',
  './models3d/frames/ufo-12.png',
  './models3d/frames/ufo-13.png',
  './models3d/frames/ufo-14.png',
  './models3d/frames/ufo-15.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => Promise.allSettled(CORE.map((url) => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return response;
        })
        .catch(() =>
          caches.match(request)
            .then((hit) => hit || caches.match('./index.html'))
            .then((hit) => hit || caches.match('./'))
        )
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((hit) => {
      if (hit) return hit;
      return fetch(request).then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
        }
        return response;
      });
    })
  );
});

// versioning:cleanup
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((names) =>
      Promise.all(
        names
          .filter((name) =>
            !name.startsWith(__VERSIONED_CACHE_NAME) &&
            (name.startsWith(`${__VERSIONED_APP_ID}--`) ||
              __VERSIONED_LEGACY_NAMES.includes(name) ||
              __VERSIONED_LEGACY_PREFIXES.some((prefix) => name.startsWith(prefix)))
          )
          .map((name) => caches.delete(name))
      )
    ).then(() => self.clients.claim())
  );
});
