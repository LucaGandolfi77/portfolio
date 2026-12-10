// versioning:start
const __VERSIONED_APP_ID = "grimm-cenere-e-briciole";
const __VERSIONED_APP_VERSION = "1.0.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = ["grimm-cenere-e-briciole-"];
// versioning:end

/* GRIMM - service worker: app shell offline */
"use strict";

const CACHE = __VERSIONED_CACHE_NAME;
const ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./css/fonts.css",
  "./css/tailwind.css",
  "./css/grimm.css",
  "./js/core.js",
  "./js/renderer3d.js",
  "./js/game.js",
  "../_vendor/three.module.js",
  "../_vendor/three-addons/GLTFLoader.js",
  "../_vendor/three-addons/BufferGeometryUtils.js",
  "./fonts/cinzel-latin-400-normal.woff2",
  "./fonts/cinzel-latin-600-normal.woff2",
  "./fonts/cinzel-latin-700-normal.woff2",
  "./fonts/cinzel-latin-900-normal.woff2",
  "./fonts/cormorant-garamond-latin-400-normal.woff2",
  "./fonts/cormorant-garamond-latin-600-normal.woff2",
  "./fonts/cormorant-garamond-latin-400-italic.woff2",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./assets/title.webp",
  "./assets/player.webp",
  "./assets/hound.webp",
  "./assets/puppet.webp",
  "./assets/crow.webp",
  "./assets/wolf.webp",
  "./assets/tree.webp",
  "./assets/lantern.webp",
  "./assets/hut.webp",
  "./assets/fern.webp",
  "./assets/stone.webp",
  "./assets/briar.webp",
  "./assets/models/player.glb",
  "./assets/models/hound.glb",
  "./assets/models/puppet.glb",
  "./assets/models/crow.glb",
  "./assets/models/wolf.glb",
  "./assets/models/tree.glb",
  "./assets/models/lantern.glb",
  "./assets/models/hut.glb",
  "./assets/models/fern.glb",
  "./assets/models/stone.glb",
  "./assets/models/briar.glb",
  "./assets/models/weapon_axe.glb",
  "./assets/models/weapon_shears.glb",
  "./assets/models/weapon_bell.glb",
  "./assets/models/witch.glb",
  "./assets/models/cinder.glb",
  "./assets/models/woodcutter.glb",
  "./assets/models/brazier.glb"
];

const OFFLINE_PAGE = `<!DOCTYPE html>
<html lang="it"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>GRIMM - Offline</title>
<style>
  body { font-family: Georgia, serif; background: #0c0b0e; color: #e8dec8;
    display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 20px; text-align: center; }
  .box { max-width: 380px; border: 1px solid #c9a24b; padding: 40px 28px; }
  h1 { font-size: 34px; letter-spacing: 8px; margin: 0 0 12px; font-weight: 400; }
  p { color: #a0998f; margin-bottom: 22px; line-height: 1.6; }
  button { border: 1px solid #c9a24b; background: transparent; color: #e8dec8;
    font: inherit; font-size: 14px; padding: 12px 24px; cursor: pointer; }
</style></head>
<body><div class="box"><h1>GRIMM</h1>
<p>Sei offline. La foresta e' gia stata scaricata: ricarica la pagina per riprendere la favola.</p>
<button onclick="location.reload()">Riprova</button></div></body></html>`;

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(ASSETS).then(() =>
        c.put("./offline.html", new Response(OFFLINE_PAGE, { headers: { "Content-Type": "text/html; charset=utf-8" } }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;
  if (e.request.method !== "GET") return;
  e.respondWith(
    caches.match(e.request).then((cached) => {
      if (cached) return cached;
      return fetch(e.request).then((response) => {
        if (!response || response.status !== 200 || response.type !== "basic") return response;
        const copy = response.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return response;
      }).catch(() => {
        if (e.request.destination === "document") return caches.match("./offline.html");
        return new Response("Offline", { status: 503 });
      });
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
