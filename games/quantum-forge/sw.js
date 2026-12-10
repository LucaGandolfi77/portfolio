// versioning:start
const __VERSIONED_APP_ID = "quantum-forge";
const __VERSIONED_APP_VERSION = "0.1.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = ["quantum-forge-"];
// versioning:end

// QUANTUM FORGE — offline service worker (portfolio PWA kit). __BUILD_ID__ becomes the
// commit SHA at deploy; only caches with this game's prefix are removed.
const PREFIX = 'quantum-forge-';
const CACHE = __VERSIONED_CACHE_NAME;
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  '../../top_buttons.js',
  './js/data.js',
  './js/minigames.js',
  './js/test.js',
  './assets/atom.png',
  './assets/boson-gluon.png',
  './assets/boson-higgs.png',
  './assets/boson-photon.png',
  './assets/electron.png',
  './assets/fusion-star.png',
  './assets/meson.png',
  './assets/neutron.png',
  './assets/nucleus.png',
  './assets/proton.png',
  './assets/quark-b.png',
  './assets/quark-c.png',
  './assets/quark-d.png',
  './assets/quark-s.png',
  './assets/quark-t.png',
  './assets/quark-u.png'
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k.startsWith(PREFIX)).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; })
      .catch(() => caches.match(e.request).then((hit) => hit || caches.match('./index.html'))));
    return;
  }
  // stale-while-revalidate: what was seen once works offline afterwards
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request).then((hit) => {
    const fresh = fetch(e.request).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => hit);
    return hit || fresh;
  })));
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
