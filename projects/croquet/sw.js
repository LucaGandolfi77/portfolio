// versioning:start
const __VERSIONED_APP_ID = "crochet-simulator";
const __VERSIONED_APP_VERSION = "0.2.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["croquet-pwa-v1"];
const __VERSIONED_LEGACY_PREFIXES = ["crochet-simulator-", "croquet-pwa-"];
// versioning:end

/* ===================================================
   Crochet Studio 3D — Service Worker
   Network-first per la shell e gli asset locali; precache di moduli,
   Three.js vendor, modello GLB Blender, preview e asset condivisi.
   =================================================== */
'use strict';
const CACHE = __VERSIONED_CACHE_NAME;
const BASE = new URL('./', self.location.href).href;
const STATIC = [
  './index.html',
  './css/app.css',
  './js/app.js',
  './js/i18n.js',
  './js/stitches.js',
  './js/game.js',
  './js/storage.js',
  './js/audio.js',
  './js/glass.js',
  './js/renderer3d.js',
  './js/fallback2d.js',
  './vendor/three.module.js',
  './vendor/three-addons/GLTFLoader.js',
  './vendor/three-addons/BufferGeometryUtils.js',
  './vendor/LICENSE-three.txt',
  './models/crochet.glb',
  './assets/hero.webp',
  './assets/stitches/knot.webp',
  './assets/stitches/chain.webp',
  './assets/stitches/slst.webp',
  './assets/stitches/sc.webp',
  './assets/stitches/hdc.webp',
  './assets/stitches/dc.webp',
  './assets/stitches/magic.webp',
  './manifest.webmanifest',
  './icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/og-image.png',
  '../_shared/tokens.css',
  '../_shared/base.css',
  '../_shared/shell.css',
  '../_shared/shell.js'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(STATIC.map((path) => new URL(path, BASE).href)))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key !== CACHE && key.startsWith(`${__VERSIONED_APP_ID}--`))
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith(new URL('.', BASE).pathname) && !url.pathname.startsWith('/projects/_shared/')) return;

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(async () => (await caches.match(req)) || (await caches.match(new URL('./index.html', BASE).href)) || Response.error())
    );
    return;
  }

  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy));
        }
        return res;
      })
      .catch(async () => {
        const hit = await caches.match(req);
        if (hit) return hit;
        if (req.destination === 'document') {
          const fallback = await caches.match(new URL('./index.html', BASE).href);
          if (fallback) return fallback;
        }
        return Response.error();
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
