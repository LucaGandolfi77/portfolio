// versioning:start
const __VERSIONED_APP_ID = "petali-parametri";
const __VERSIONED_APP_VERSION = "0.2.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["petali-parametri-v1"];
const __VERSIONED_LEGACY_PREFIXES = ["petali-parametri-"];
// versioning:end

// Cache cleanup: delete only older versions of THIS app's cache (same name
// stem, e.g. 'app-v1' -> 'app-v2'). Other PWAs share the origin
// (lucagandolfi77.github.io) and their caches must not be touched.
const CACHE_NAME = __VERSIONED_CACHE_NAME;
const urlsToCache = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/style.css',
  './js/i18n.js',
  './js/math.js',
  './js/story.js',
  './js/concepts.js',
  './js/minigames.js',
  './js/garden.js',
  './js/main.js',
  './assets/hero.webp',
  './assets/musa.webp',
  './assets/primo.webp',
  './assets/primo-sad.webp',
  './assets/computer.webp',
  './assets/book.webp',
  './assets/petal.webp',
  './assets/flower-sakura.webp',
  './assets/flower-daisy.webp',
  './assets/flower-tulip.webp',
  './assets/flower-sunflower.webp',
  './assets/flower-rose.webp',
  './assets/flower-lotus.webp',
  './assets/flower-moon.webp',
  './assets/flower-crystal.webp',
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
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  const navigation = e.request.mode === 'navigate';
  e.respondWith(
    caches.open(CACHE_NAME).then(cache =>
      cache.match(e.request, { ignoreSearch: navigation }).then(hit => hit || fetch(e.request).then(resp => {
        if (resp && resp.status === 200) cache.put(e.request, resp.clone());
        return resp;
      }).catch(() => (navigation ? cache.match('./index.html') : Response.error()))))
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
