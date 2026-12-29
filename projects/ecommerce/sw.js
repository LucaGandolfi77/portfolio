// versioning:start
const __VERSIONED_APP_ID = "e-commerce-platform";
const __VERSIONED_APP_VERSION = "0.2.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = ["e-commerce-platform-"];
// versioning:end

/* Service Worker — Matcha Gacha offline shell */
const CACHE = __VERSIONED_CACHE_NAME;
const ASSETS = [
  './', './index.html', './manifest.webmanifest', './icon.svg',
  './icons/icon-192.png', './icons/icon-512.png',
  '../_shared/tokens.css', '../_shared/base.css', '../_shared/shell.css', '../_shared/shell.js',
  './css/app.css',
  './js/catalog.js', './js/i18n.js', './js/rng.js', './js/economy.js', './js/storage.js',
  './js/ui.js', './js/main.js',
  './assets/blender/hero.webp', './assets/blender/og.webp',
  './assets/blender/chests/bamboo-closed.webp', './assets/blender/chests/bamboo-open.webp',
  './assets/blender/chests/ceramic-closed.webp', './assets/blender/chests/ceramic-open.webp',
  './assets/blender/chests/jade-closed.webp', './assets/blender/chests/jade-open.webp',
  './assets/blender/chests/golden-closed.webp', './assets/blender/chests/golden-open.webp',
  './assets/blender/chests/chaos-closed.webp', './assets/blender/chests/chaos-open.webp',
  './assets/blender/items/item-chawan.webp', './assets/blender/items/item-chasen.webp',
  './assets/blender/items/item-boba.webp', './assets/blender/items/item-dorayaki.webp',
  './assets/blender/items/item-teapot.webp', './assets/blender/items/item-luckycat.webp',
  './assets/blender/items/item-lantern.webp', './assets/blender/items/item-bonsai.webp',
  './assets/blender/items/item-planet.webp', './assets/blender/items/item-multiverse.webp',
  './assets/blender/turntable/chest-00.webp', './assets/blender/turntable/chest-01.webp',
  './assets/blender/turntable/chest-02.webp', './assets/blender/turntable/chest-03.webp',
  './assets/blender/turntable/chest-04.webp', './assets/blender/turntable/chest-05.webp',
  './assets/blender/turntable/chest-06.webp', './assets/blender/turntable/chest-07.webp',
  './assets/blender/turntable/chest-08.webp', './assets/blender/turntable/chest-09.webp',
  './assets/blender/turntable/chest-10.webp', './assets/blender/turntable/chest-11.webp'
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => (key === 'ecommerce-pwa-v1' || key.indexOf('pf-matcha-') === 0 || key.startsWith('e-commerce-platform-')) && key !== CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).then(response => {
      const copy = response.clone();
      caches.open(CACHE).then(cache => cache.put(event.request, copy));
      return response;
    }).catch(() => caches.match('./index.html')));
    return;
  }
  event.respondWith(caches.match(event.request).then(hit => hit || fetch(event.request).then(response => {
    if (response && response.ok) {
      const copy = response.clone();
      caches.open(CACHE).then(cache => cache.put(event.request, copy));
    }
    return response;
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
