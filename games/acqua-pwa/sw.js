// versioning:start
const __VERSIONED_APP_ID = "acqua-pwa";
const __VERSIONED_APP_VERSION = "0.2.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["acqua-pwa-v1"];
const __VERSIONED_LEGACY_PREFIXES = ["acqua-pwa-"];
// versioning:end

/* ACQUA — service worker: app shell offline */
"use strict";

const CACHE = __VERSIONED_CACHE_NAME;
const ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./manifest.json",
  "./arcade.js",
  "./game.js",
  "./js/hydraulics.js",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-192.svg",
  "./icons/icon-512.svg",
  "./assets/title.webp",
  "./assets/bld-fontana.webp",
  "./assets/bld-insula.webp",
  "./assets/bld-taverna.webp",
  "./assets/bld-terme.webp",
  "./assets/castellum.webp",
  "./assets/source.webp"
];

const OFFLINE_PAGE = `<!DOCTYPE html>
<html lang="it"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>ACQUA - Offline</title>
<style>
  body { font-family: -apple-system, "Segoe UI", sans-serif; background: #cfe3ea; color: #1e2a30;
    display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 20px; text-align: center; }
  .box { max-width: 380px; border: 2px solid #3a7ca8; border-radius: 16px; padding: 40px 28px; background: #f6f1e3; }
  h1 { font-size: 40px; letter-spacing: 8px; margin: 0 0 12px; font-weight: 400; }
  p { color: #5c5a52; margin-bottom: 22px; line-height: 1.6; }
  button { border: 1px solid #1e2a30; background: transparent; color: #1e2a30;
    font: inherit; font-size: 14px; padding: 12px 24px; border-radius: 10px; cursor: pointer; }
</style></head>
<body><div class="box"><h1>ACQUA</h1>
<p>Sei offline. L'acquedotto è già stato scaricato: ricarica la pagina per riprendere i lavori.</p>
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

self.addEventListener("message", (e) => {
  if (e.data && e.data.type === "SKIP_WAITING") self.skipWaiting();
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
