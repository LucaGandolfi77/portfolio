// versioning:start
const __VERSIONED_APP_ID = "stanza9";
const __VERSIONED_APP_VERSION = "0.1.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["stanza9-pwa-v2"];
const __VERSIONED_LEGACY_PREFIXES = ["stanza9-pwa-"];
// versioning:end

// Cache cleanup: delete only older versions of THIS app's cache (same name
// stem, e.g. 'app-v1' -> 'app-v2'). Other PWAs share the origin
// (lucagandolfi77.github.io) and their caches must not be touched.
const CACHE = __VERSIONED_CACHE_NAME;
const ASSETS = [
  './index.html',
  '../../top_buttons.js',
  '../_kit/a11y.css',
  '../_kit/storage.js',
  '../_kit/progression.js',
  '../_kit/meta-layer.js',
  '../miraggio-pass/js/bridge.js',
  './js/core.js',
  './js/data.js',
  './assets/cover_hotel.png',
  './assets/props/fountain.png',
  './assets/props/tree.png',
  './assets/props/plant.png',
  './assets/props/bike.png',
  './assets/props/hotel_locked.png',
  './assets/props/hotel_open.png',
  './assets/props/bar_counter.png',
  './assets/props/jukebox.png',
  './assets/props/chair.png',
  './assets/props/tv.png',
  './assets/props/clinic_bed.png',
  './assets/props/monitor.png',
  './assets/props/bookshelf.png',
  './assets/props/cabinet.png',
  './assets/props/clock.png',
  './assets/props/server_rack.png',
  './assets/props/sofa.png',
  './assets/props/van.png',
  './assets/props/crates.png',
  './assets/props/moon_lamp.png',
  './assets/props/tin_box.png',
  './assets/props/radio.png',
  './assets/props/stanza_window.png'
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k.replace(/-[^-]*$/, '') === CACHE.replace(/-[^-]*$/, '')).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).then(r => {
      const copy = r.clone(); caches.open(CACHE).then(c => c.put(event.request, copy)); return r;
    }).catch(() => caches.match('./index.html')));
    return;
  }
  event.respondWith(caches.match(event.request).then(hit => hit || fetch(event.request)));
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
