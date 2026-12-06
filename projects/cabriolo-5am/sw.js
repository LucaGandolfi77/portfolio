// versioning:start
const __VERSIONED_APP_ID = "cabriolo-5am";
const __VERSIONED_APP_VERSION = "0.2.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["cabriolo-v1"];
const __VERSIONED_LEGACY_PREFIXES = ["cabriolo-"];
// versioning:end

/* Cabriolo 5:00 — service worker.
   Il guscio dell'app è in cache all'installazione; i fondali dell'estate anche,
   gli altri si salvano la prima volta che servono (così l'installazione resta leggera).
   Cancella solo le vecchie cache di QUESTA app: le altre PWA dello stesso dominio non si toccano. */
"use strict";

const CACHE = __VERSIONED_CACHE_NAME;
const ASSETS = [
  "./",
  "./index.html",
  "./style.css",
  "./js/audio.js",
  "./js/scene.js",
  "./js/story.js",
  "./js/minigames.js",
  "./js/game.js",
  "./manifest.json",
  "./assets/scene/scene-meta.json",
  "./assets/scene/summer-far-port.webp",
  "./assets/scene/summer-hill-port.webp",
  "./assets/scene/summer-3-near-port.webp",
  "./assets/scene/summer-far-land.webp",
  "./assets/scene/summer-hill-land.webp",
  "./assets/scene/summer-3-near-land.webp",
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;
  e.respondWith(
    caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
      // i fondali delle altre stagioni restano disponibili offline dopo la prima volta
      if (res.ok && url.pathname.includes("/assets/scene/")) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
      }
      return res;
    }))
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
