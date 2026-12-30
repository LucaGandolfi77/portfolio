// versioning:start
const __VERSIONED_APP_ID = "arena-royale-2";
const __VERSIONED_APP_VERSION = "0.2.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["arena-v4"];
const __VERSIONED_LEGACY_PREFIXES = ["arena-"];
// versioning:end

// Cache cleanup: delete only older versions of THIS app's cache (same name
// stem, e.g. 'app-v1' -> 'app-v2'). Other PWAs share the origin
// (lucagandolfi77.github.io) and their caches must not be touched.
/* Arena Royale 2.4 — Blender arena shooter, offline app shell */
"use strict";

const CACHE = __VERSIONED_CACHE_NAME;
const ASSETS = [
  "./",
  "./index.html",
  "./style.css",
  "./manifest.json",
  "./js/main.js",
  "./js/config.js",
  "./js/state.js",
  "./js/store.js",
  "./js/i18n.js",
  "./js/audio.js",
  "./js/dispose.js",
  "./js/effects.js",
  "./js/events.js",
  "./js/missions.js",
  "./js/models.js",
  "./js/rng.js",
  "./js/secrets.js",
  "./js/world.js",
  "./js/entities.js",
  "./js/combat.js",
  "./js/storm.js",
  "./js/input.js",
  "./js/ui.js",
  "../_vendor/three.module.js",
  "../_vendor/three-addons/GLTFLoader.js",
  "../_vendor/three-addons/BufferGeometryUtils.js",
  "./models/hero.glb",
  "./models/enemies.glb",
  "./models/weapons.glb",
  "./models/props.glb",
  "./art/hero.webp",
  "./art/og.webp",
  "./art/duck.webp",
  "./art/icon-hero.webp",
  "./art/icon-hero.png",
  "./art/enemies/runner.webp",
  "./art/enemies/bruiser.webp",
  "./art/enemies/sniper.webp",
  "./art/enemies/bomber.webp",
  "./art/enemies/warden.webp",
  "./art/enemies/captain.webp",
  "./art/weapons/fists.webp",
  "./art/weapons/peacemaker.webp",
  "./art/weapons/ar.webp",
  "./art/weapons/smg.webp",
  "./art/weapons/shotgun.webp",
  "./art/weapons/sniper.webp",
  "./art/weapons/dbs.webp",
  "./art/weapons/scar.webp",
  "./art/weapons/kar99.webp",
  "./art/weapons/minigun.webp",
  "./art/weapons/bazooka.webp",
  "./art/weapons/quadzooka.webp",
  "./art/weapons/revolver.webp",
  "./art/weapons/burst.webp",
  "./art/weapons/crossbow.webp",
  "./art/weapons/flame.webp",
  "./art/weapons/launcher.webp",
  "./art/weapons/laser.webp",
  "./art/weapons/frost.webp",
  "./art/weapons/plasma.webp",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE && k.replace(/-[^-]*$/, '') === CACHE.replace(/-[^-]*$/, '')).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request)
        .then(response => {
          const copy = response.clone();
          caches.open(CACHE).then(cache => cache.put(event.request, copy));
          return response;
        })
        .catch(() => caches.match("./index.html").then(hit => hit || Response.error()))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then(hit => hit || fetch(event.request).then(response => {
      if (response && response.ok) {
        const copy = response.clone();
        caches.open(CACHE).then(cache => cache.put(event.request, copy));
      }
      return response;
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
