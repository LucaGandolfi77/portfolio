// versioning:start
const __VERSIONED_APP_ID = "vola";
const __VERSIONED_APP_VERSION = "0.2.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["vola-v1"];
const __VERSIONED_LEGACY_PREFIXES = ["vola-"];
// versioning:end

/* Vola! — service worker. Offline-first: the whole game (code, Blender models, vendored three.js) is precached.
   Only the optional arms mode needs the network the first time: MediaPipe (bundle, wasm, model) is cached as it is fetched.
   Every PWA of the portfolio shares one origin, so only caches of this app (prefix "vola--" / legacy "vola-") are removed. */
"use strict";

const CACHE = __VERSIONED_CACHE_NAME;
const ASSETS = [
  "./", "./index.html", "./style.css", "./manifest.json",
  "./js/main.js", "./js/three.js", "./js/models.js", "./js/world.js", "./js/fx.js", "./js/audio.js", "./js/pose.js", "./js/input.js", "./js/ui.js",
  "./js/core/util.js", "./js/core/terrain.js", "./js/core/flight.js", "./js/core/course.js", "./js/core/thermals.js", "./js/core/score.js",
  "./js/core/trophies.js", "./js/core/save.js", "./js/core/control.js",
  "./models/bird.glb", "./models/props.glb",
  "../../games/_vendor/three.module.js", "../../games/_vendor/three-addons/GLTFLoader.js", "../../games/_vendor/three-addons/BufferGeometryUtils.js",
  "./icons/icon-192.png", "./icons/icon-512.png", "./icons/icon-maskable-512.png", "./icons/apple-touch-icon.png", "./icons/hero.png",
];
/* big and immutable: cache first, never re-downloaded in the background */
const HEAVY = /(three\.module\.js|GLTFLoader\.js|BufferGeometryUtils\.js|\.wasm|\.task)(\?|$)/;
/* the optional arms mode: fetched from these CDNs the first time, then served from the cache (offline) */
const CDN = /^https:\/\/(cdn\.jsdelivr\.net\/npm\/@mediapipe\/|storage\.googleapis\.com\/mediapipe-models\/)/;

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.all(ASSETS.map((a) => c.add(a).catch(() => { /* a missing optional file must not block the install */ }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (CDN.test(req.url)) {
    e.respondWith(caches.open(CACHE).then((c) => c.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) c.put(req, res.clone());
      return res;
    }))));
    return;
  }
  if (url.origin !== self.location.origin) return;

  if (req.mode === "navigate") {
    e.respondWith(fetch(req).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy));
      return res;
    }).catch(() => caches.match("./index.html").then((r) => r || caches.match("./"))));
    return;
  }
  if (HEAVY.test(req.url)) {
    e.respondWith(caches.open(CACHE).then((c) => c.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) c.put(req, res.clone());
      return res;
    }))));
    return;
  }
  /* the rest: stale-while-revalidate (instant from the cache, refreshed in the background) */
  e.respondWith(caches.open(CACHE).then((c) => c.match(req).then((hit) => {
    const fresh = fetch(req).then((res) => { if (res.ok) c.put(req, res.clone()); return res; }).catch(() => hit);
    return hit || fresh;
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
