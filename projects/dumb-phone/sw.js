// versioning:start
const __VERSIONED_APP_ID = "dumb-phone";
const __VERSIONED_APP_VERSION = "0.5.0";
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
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/og-image.png',
  './css/app.css',
  './css/appearance.css',
  './css/models.css',
  './css/studio.css',
  './js/app.js',
  './js/appearance.js',
  './js/hardware.js',
  './js/device-studio.js',
  './js/models.js',
  './js/t9.js',
  './js/snake.js',
  './js/calc.js',
  './js/convert.js',
  './js/store.js',
  './js/games/tetris.js',
  './js/games/memory.js',
  './js/games/pong.js',
  './js/games/invaders.js',
  './models3d/layout.json',
  './graphics/hero.webp',
  './graphics/og.webp',
  './models3d/stills/brick.webp',
  './models3d/stills/slide.webp',
  './models3d/stills/clam.webp',
  './models3d/stills/joy.webp',
  './models3d/stills/keys.webp',
  './assets/hardware/brick-graphite.webp',
  './assets/hardware/brick-ivory.webp',
  './assets/hardware/brick-translucent.webp',
  './assets/hardware/brick-cherry.webp',
  './assets/hardware/brick-gold.webp',
  './assets/hardware/brick-midnight.webp',
  './assets/hardware/slide-graphite.webp',
  './assets/hardware/slide-ivory.webp',
  './assets/hardware/slide-translucent.webp',
  './assets/hardware/slide-cherry.webp',
  './assets/hardware/slide-gold.webp',
  './assets/hardware/slide-midnight.webp',
  './assets/hardware/clam-graphite.webp',
  './assets/hardware/clam-ivory.webp',
  './assets/hardware/clam-translucent.webp',
  './assets/hardware/clam-cherry.webp',
  './assets/hardware/clam-gold.webp',
  './assets/hardware/clam-midnight.webp',
  './assets/hardware/joy-graphite.webp',
  './assets/hardware/joy-ivory.webp',
  './assets/hardware/joy-translucent.webp',
  './assets/hardware/joy-cherry.webp',
  './assets/hardware/joy-gold.webp',
  './assets/hardware/joy-midnight.webp',
  './assets/hardware/keys-graphite.webp',
  './assets/hardware/keys-ivory.webp',
  './assets/hardware/keys-translucent.webp',
  './assets/hardware/keys-cherry.webp',
  './assets/hardware/keys-gold.webp',
  './assets/hardware/keys-midnight.webp',
  './assets/hardware/slide-closed-graphite.webp',
  './assets/hardware/slide-closed-ivory.webp',
  './assets/hardware/slide-closed-translucent.webp',
  './assets/hardware/slide-closed-cherry.webp',
  './assets/hardware/slide-closed-gold.webp',
  './assets/hardware/slide-closed-midnight.webp',
  './assets/hardware/clam-closed-graphite.webp',
  './assets/hardware/clam-closed-ivory.webp',
  './assets/hardware/clam-closed-translucent.webp',
  './assets/hardware/clam-closed-cherry.webp',
  './assets/hardware/clam-closed-gold.webp',
  './assets/hardware/clam-closed-midnight.webp'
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
