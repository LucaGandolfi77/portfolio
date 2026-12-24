// versioning:start
const __VERSIONED_APP_ID = "aetherstorm-dominion";
const __VERSIONED_APP_VERSION = "1.0.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = ["aetherstorm-"];
// versioning:end

/* Aetherstorm: The Stormweaver — offline app shell */
"use strict";

const CACHE = __VERSIONED_CACHE_NAME;
const ASSETS = [
  "./",
  "./index.html",
  "./style.css",
  "./manifest.webmanifest",
  "./js/main.js",
  "./js/data.js",
  "./js/sim.js",
  "./js/geom.js",
  "./js/rng.js",
  "./js/bots.js",
  "./js/render.js",
  "./js/input.js",
  "./js/audio.js",
  "./js/strings.js",
  "./js/save.js",
  "../_kit/i18n.js",
  "../_vendor/three.module.js",
  "../_vendor/three-addons/GLTFLoader.js",
  "../_vendor/three-addons/BufferGeometryUtils.js",
  "./models/beacon.glb",
  "./models/bell.glb",
  "./models/gemmule.glb",
  "./models/insulated.glb",
  "./models/island.glb",
  "./models/leaper.glb",
  "./models/leech.glb",
  "./models/mist.glb",
  "./models/pylon.glb",
  "./models/rock.glb",
  "./models/serpent_head.glb",
  "./models/serpent_seg.glb",
  "./models/silencer.glb",
  "./models/spore.glb",
  "./models/veil.glb",
  "./icons/favicon.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/maskable-192.png",
  "./icons/maskable-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request)
        .then((response) => { const copy = response.clone(); caches.open(CACHE).then((c) => c.put(event.request, copy)); return response; })
        .catch(() => caches.match("./index.html").then((hit) => hit || Response.error()))
    );
    return;
  }
  event.respondWith(caches.match(event.request).then((hit) => hit || fetch(event.request)));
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
