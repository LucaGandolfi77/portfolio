// versioning:start
const __VERSIONED_APP_ID = "anime-fishing";
const __VERSIONED_APP_VERSION = "0.1.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = ["anime-fishing-"];
// versioning:end

/* ===== Sakura Tide — Anime Fishing Service Worker =====
   Cache-first offline shell for the self-contained anime fishing PWA. */

const CACHE_NAME = __VERSIONED_CACHE_NAME;
const ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./game.js",
  "./manifest.json",
  "./version.json",
  "./icons/icon.svg"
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
