// versioning:start
const __VERSIONED_APP_ID = "fantapanchina";
const __VERSIONED_APP_VERSION = "0.1.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["fantapanchina-v4"];
const __VERSIONED_LEGACY_PREFIXES = ["fantapanchina-"];
// versioning:end

/* FantaPanchina — service worker v2: app shell offline + cache versionata */
"use strict";

const CACHE = __VERSIONED_CACHE_NAME;
const ASSETS = [
  "./",
  "./index.html",
  "./style.css",
  "./manifest.json",
  "./src/main.js",
  "./src/config.js",
  "./src/catalog.js",
  "./src/state.js",
  "./src/sim.js",
  "./src/persistence.js",
  "./src/audio.js",
  "./src/views/util.js",
  "./src/views/hud.js",
  "./src/views/squadra.js",
  "./src/views/mercato.js",
  "./src/views/collezione.js",
  "./src/views/strutture.js",
  "./src/views/classifica.js",
  "./src/views/quest.js",
  "./src/views/match.js",
  "./icons/icon.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png"
];

self.addEventListener("install", e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(k => k.indexOf("fantapanchina-") === 0 && k !== CACHE).map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;
  if (e.request.method !== "GET") return;
  e.respondWith(
    caches.match(e.request).then(hit => {
      if (hit) return hit;
      return fetch(e.request).then(res => {
        if (res && res.status === 200 && res.type === "basic") {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, copy));
        }
        return res;
      }).catch(() => caches.match("./index.html"));
    })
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
