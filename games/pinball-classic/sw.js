// versioning:start
const __VERSIONED_APP_ID = "pinball";
const __VERSIONED_APP_VERSION = "0.2.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["pinball-classic-pwa-v1"];
const __VERSIONED_LEGACY_PREFIXES = ["pinball-classic-pwa-"];
// versioning:end

/* ===================================================
   Pinball Classic 3D — Service Worker
   Network-first con fallback cache per shell, moduli, Three.js,
   modelli GLB Blender, preview e asset condivisi.
   =================================================== */
'use strict';
const CACHE = __VERSIONED_CACHE_NAME;
const BASE = new URL('./', self.location.href).href;
const STATIC = [
  './index.html',
  './css/app.css',
  './js/app.js',
  './js/i18n.js',
  './js/tables.js',
  './js/physics.js',
  './js/rules.js',
  './js/storage.js',
  './js/audio.js',
  './js/renderer3d.js',
  './js/glass.js',
  '../_vendor/three.module.js',
  '../_vendor/three-addons/GLTFLoader.js',
  '../_vendor/three-addons/BufferGeometryUtils.js',
  './models/orbital.glb',
  './models/clockwork.glb',
  './models/abyssal.glb',
  './models/vinyl.glb',
  './assets/orbital.webp',
  './assets/clockwork.webp',
  './assets/abyssal.webp',
  './assets/vinyl.webp',
  './assets/hero.webp',
  './assets/og.webp',
  './manifest.webmanifest',
  './icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  '../../projects/_shared/tokens.css',
  '../../projects/_shared/base.css',
  '../../projects/_shared/shell.css',
  '../../projects/_shared/shell.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(STATIC.map((path) => new URL(path, BASE).href)))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key !== CACHE && key.startsWith(`${__VERSIONED_APP_ID}--`))
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;
  const scopePath = new URL('.', BASE).pathname;
  if (!url.pathname.startsWith(scopePath)
    && !url.pathname.startsWith('/games/_vendor/')
    && !url.pathname.startsWith('/projects/_shared/')) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(async () => (await caches.match(req))
          || (await caches.match(new URL('./index.html', BASE).href))
          || Response.error())
    );
    return;
  }

  event.respondWith(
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
