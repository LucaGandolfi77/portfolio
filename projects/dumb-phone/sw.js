// versioning:start
const __VERSIONED_APP_ID = "dumb-phone";
const __VERSIONED_APP_VERSION = "0.4.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = ["pf-dumb-phone-"];
// versioning:end

/* DUMB//PHONE — offline feature phone. */
const CACHE = __VERSIONED_CACHE_NAME;
const CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './css/app.css',
  './css/appearance.css',
  './css/models.css',
  './js/app.js',
  './models3d/frames/brick-00.png',
  './models3d/frames/brick-01.png',
  './models3d/frames/brick-02.png',
  './models3d/frames/brick-03.png',
  './models3d/frames/brick-04.png',
  './models3d/frames/brick-05.png',
  './models3d/frames/brick-06.png',
  './models3d/frames/brick-07.png',
  './models3d/frames/brick-08.png',
  './models3d/frames/brick-09.png',
  './models3d/frames/brick-10.png',
  './models3d/frames/brick-11.png',
  './models3d/frames/slide-00.png',
  './models3d/frames/slide-01.png',
  './models3d/frames/slide-02.png',
  './models3d/frames/slide-03.png',
  './models3d/frames/slide-04.png',
  './models3d/frames/slide-05.png',
  './models3d/frames/slide-06.png',
  './models3d/frames/slide-07.png',
  './models3d/frames/slide-08.png',
  './models3d/frames/slide-09.png',
  './models3d/frames/slide-10.png',
  './models3d/frames/slide-11.png',
  './models3d/frames/clam-00.png',
  './models3d/frames/clam-01.png',
  './models3d/frames/clam-02.png',
  './models3d/frames/clam-03.png',
  './models3d/frames/clam-04.png',
  './models3d/frames/clam-05.png',
  './models3d/frames/clam-06.png',
  './models3d/frames/clam-07.png',
  './models3d/frames/clam-08.png',
  './models3d/frames/clam-09.png',
  './models3d/frames/clam-10.png',
  './models3d/frames/clam-11.png',
  './models3d/frames/joy-00.png',
  './models3d/frames/joy-01.png',
  './models3d/frames/joy-02.png',
  './models3d/frames/joy-03.png',
  './models3d/frames/joy-04.png',
  './models3d/frames/joy-05.png',
  './models3d/frames/joy-06.png',
  './models3d/frames/joy-07.png',
  './models3d/frames/joy-08.png',
  './models3d/frames/joy-09.png',
  './models3d/frames/joy-10.png',
  './models3d/frames/joy-11.png',
  './models3d/frames/keys-00.png',
  './models3d/frames/keys-01.png',
  './models3d/frames/keys-02.png',
  './models3d/frames/keys-03.png',
  './models3d/frames/keys-04.png',
  './models3d/frames/keys-05.png',
  './models3d/frames/keys-06.png',
  './models3d/frames/keys-07.png',
  './models3d/frames/keys-08.png',
  './models3d/frames/keys-09.png',
  './models3d/frames/keys-10.png',
  './models3d/frames/keys-11.png',
  './js/appearance.js',
  './js/models.js',
  './js/t9.js',
  './js/snake.js',
  './js/calc.js',
  './js/convert.js',
  './js/store.js',
  './js/games/tetris.js',
  './js/games/memory.js',
  './js/games/pong.js',
  './js/games/invaders.js'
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
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request).then((hit) => hit || caches.match('./index.html')))
    );
    return;
  }
  event.respondWith(
    caches.match(request).then((hit) => hit || fetch(request).then((response) => {
      if (response && response.status === 200) {
        const copy = response.clone();
        caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
      }
      return response;
    }))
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
