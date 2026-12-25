// versioning:start
const __VERSIONED_APP_ID = "ombra-fidenza";
const __VERSIONED_APP_VERSION = "0.1.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = [];
// versioning:end

/* Ombra di Fidenza — service worker: page and data offline.
   Only this app's older caches are removed: other PWAs share the origin. */
"use strict";

const CACHE = __VERSIONED_CACHE_NAME;
const ASSETS = [
  "./",
  "./index.html",
  "./style.css",
  "./js/app.js",
  "./manifest.json",
  "./icon.svg",
  "./data/stats.json",
  "./data/cells.json",
  "./data/streets.json",
  "./data/places.json",
  "./data/base.json",
  "./data/heat.png",
  "./data/canopy.png",
  "../_shared/tokens.css",
  "../_shared/base.css",
  "../_shared/shell.css",
  "../_shared/shell.js",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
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

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request)));
});
