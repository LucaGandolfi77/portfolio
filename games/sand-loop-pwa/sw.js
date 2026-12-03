// versioning:start
const __VERSIONED_APP_ID = "sand-loop-pwa";
const __VERSIONED_APP_VERSION = "0.1.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["sand-loop-pwa-v2"];
const __VERSIONED_LEGACY_PREFIXES = ["sand-loop-pwa-"];
// versioning:end

/* ===== Sand Loop PWA Service Worker =====
   Cache-first for the whole shell, including the ES modules. Uploaded photos
   never touch the cache: they are read locally and kept only in memory (and a
   small thumbnail in localStorage). */

const CACHE_NAME = __VERSIONED_CACHE_NAME;
const ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./manifest.json",
  "./src/main.js",
  "./src/quantize.js",
  "./src/board.js",
  "./src/engine.js",
  "./src/artworks.js",
  "./src/image-import.js",
  "./src/render.js",
  "../shared/arcade.js",
  "./icons/icon-192.svg",
  "./icons/icon-512.svg"
];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(event.request).then((response) => {
      return response || fetch(event.request);
    })
  );
});

// versioning:cleanup
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) =>
            !key.startsWith(__VERSIONED_CACHE_NAME) &&
            (key.startsWith(`${__VERSIONED_APP_ID}--`) ||
              __VERSIONED_LEGACY_NAMES.includes(key) ||
              __VERSIONED_LEGACY_PREFIXES.some((prefix) => key.startsWith(prefix)))
          )
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});
