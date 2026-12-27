"use strict";
// versioning:start
const __VERSIONED_APP_ID = "opis-film";
const __VERSIONED_APP_VERSION = "0.3.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = [];
// versioning:end

// OPIS' film — service worker. Offline-first: the whole film (code, 3D models, vendored three.js) is precached,
// so once opened it plays with no network. Scope: this folder only.
const CACHE = __VERSIONED_CACHE_NAME;
const ASSETS = [
  "./", "./index.html", "./manifest.webmanifest",
  "./js/main.js", "./js/engine.js", "./js/film.js", "./js/rigs.js", "./js/sheet.js", "./js/sound.js",
  "./vendor/three.module.js", "./vendor/three-addons/GLTFLoader.js", "./vendor/three-addons/BufferGeometryUtils.js",
  "./models/kitchen.glb", "./models/frontroom.glb", "./models/yard.glb", "./models/props.glb",
  "./models/lyudmila.glb", "./models/oleg.glb", "./models/timofei.glb", "./models/zoya.glb",
  "./models/arkady.glb", "./models/arkady_stand.glb", "./models/arkady_bed.glb",
  "./icons/icon.svg", "./icons/icon-192.png", "./icons/icon-512.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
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

// cache keys ignore the query string (?v=..., ?offline=...), so one entry serves every variant of a file
const keyOf = (url) => { const u = new URL(url); u.search = ""; u.hash = ""; return u.toString(); };

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  // network first (always the current film when online), cache when offline
  e.respondWith((async () => {
    const cache = await caches.open(CACHE); // only this film's current cache, never another app's or an older one
    try {
      const res = await fetch(req, { cache: "no-cache" }); // revalidate, so a new film never mixes with old files
      if (res.ok) e.waitUntil(cache.put(keyOf(req.url), res.clone()));
      return res;
    } catch (_) {
      return (await cache.match(keyOf(req.url))) || (req.mode === "navigate" ? cache.match(keyOf(new URL("./index.html", self.registration.scope))) : Response.error());
    }
  })());
});
