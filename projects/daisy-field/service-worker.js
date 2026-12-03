// versioning:start
const __VERSIONED_APP_ID = "daisy-field";
const __VERSIONED_APP_VERSION = "0.1.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["daisy-field-v1"];
const __VERSIONED_LEGACY_PREFIXES = ["daisy-field-"];
// versioning:end

/* ============================================================
   Daisy Field — Service Worker
   Cache-first strategy for full offline capability.
   ============================================================ */

const CACHE_NAME = __VERSIONED_CACHE_NAME;

const ASSETS = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './daisy.js',
  './confetti.js',
  './manifest.json'
];

/* ---- Install: pre-cache all shell assets ---- */
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

/* ---- Activate: purge old caches ---- */
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== CACHE_NAME && (k.startsWith(__VERSIONED_APP_ID + '-') || __VERSIONED_LEGACY_PREFIXES.some((prefix) => k.startsWith(prefix))))
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

/* ---- Fetch: cache-first, fall back to network ---- */
self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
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
