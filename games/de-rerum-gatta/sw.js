// versioning:start
const __VERSIONED_APP_ID = "de-rerum-gatta";
const __VERSIONED_APP_VERSION = "0.3.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["de-rerum-gatta-v1"];
const __VERSIONED_LEGACY_PREFIXES = ["de-rerum-gatta-"];
// versioning:end

// Cache cleanup: delete only older versions of THIS app's cache (same name
// stem, e.g. 'app-v1' -> 'app-v2'). Other PWAs share the origin
// (lucagandolfi77.github.io) and their caches must not be touched.
const CACHE_NAME = __VERSIONED_CACHE_NAME;
const urlsToCache = [
  './',
  './index.html',
  './style.css',
  './manifest.webmanifest',
  './js/data.js',
  './js/data-en.js',
  './js/i18n.js',
  './js/audio.js',
  './js/save.js',
  './js/minigames.js',
  './js/main.js',
  './monetization.js',
  './js/3d/index.js',
  './js/3d/assets.js',
  './js/3d/garden.js',
  './js/3d/portrait.js',
  './vendor/three.js',
  './models/garden.glb',
  './models/flowers.glb',
  './models/gatta.glb',
  './models/props.glb',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE_NAME).then(c => c.addAll(urlsToCache)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.filter(k => k !== CACHE_NAME && k.replace(/-[^-]*$/, '') === CACHE_NAME.replace(/-[^-]*$/, '')).map(k => caches.delete(k))
    ))
  );
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  e.respondWith(
    caches.match(e.request).then(r => r || fetch(e.request).then(resp => {
      if (!resp || resp.status !== 200) return resp;
      const clone = resp.clone();
      caches.open(CACHE_NAME).then(c => c.put(e.request, clone));
      return resp;
    }).catch(() => e.request.mode === 'navigate'
      ? caches.match('./index.html')
      : new Response('', { status: 504, statusText: 'Offline' })))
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
