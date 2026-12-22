// versioning:start
const __VERSIONED_APP_ID = "vetralia";
const __VERSIONED_APP_VERSION = "0.2.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = [];
// versioning:end

const CACHE = __VERSIONED_CACHE_NAME;
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './js/ai.js',
  './js/audio.js',
  './js/config.js',
  './js/i18n.js',
  './js/input.js',
  './js/main.js',
  './js/map.js',
  './js/render.js',
  './js/sim.js',
  './js/store.js',
  './models/cardano.glb',
  './models/ghisa.glb',
  './models/ottavia.glb',
  './models/pinna.glb',
  './models/props.glb',
  './models/silfo.glb',
  './models/soffiotto.glb',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  '../_vendor/three.module.js',
  '../_vendor/three-addons/GLTFLoader.js',
  '../_vendor/three-addons/BufferGeometryUtils.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).catch(() => caches.open(CACHE).then((c) => c.match('./index.html'))));
    return;
  }
  event.respondWith(caches.open(CACHE).then((c) => c.match(event.request, { ignoreSearch: true })).then((hit) => hit || fetch(event.request)));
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
