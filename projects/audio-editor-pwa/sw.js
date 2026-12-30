// versioning:start
const __VERSIONED_APP_ID = "audio-editor-pwa";
const __VERSIONED_APP_VERSION = "0.3.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["audio-editor-v1"];
const __VERSIONED_LEGACY_PREFIXES = ["audio-editor-"];
// versioning:end

/* ===================================================
   Audio Editor PWA — Service Worker
   Network-first per la shell (così un deploy non lascia
   JS/CSS vecchi in cache), fallback alla copia precache
   per l'uso offline. L'audio dell'utente vive in IndexedDB.
   =================================================== */
const CACHE = __VERSIONED_CACHE_NAME;
const TURNTABLE = Array.from(
  { length: 36 },
  (_, i) => `./assets/audio/turntable/audio-prism-${String(i).padStart(2, '0')}.webp`
);
const ASSETS = [
  './',
  './index.html',
  './style.css',
  './fonts/inter-latin.woff2',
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
  '../_shared/shell.js',
  './js/i18n.js',
  './js/glass.js',
  './js/stage.js',
  './js/app.js',
  './js/viewer3d.js',
  './js/demo.js',
  './project.js',
  './wav.js',
  './mp3.js',
  './audio.js',
  './waveform.js',
  './store.js',
  './st-global.js',
  './vendor/lame.min.js',
  './vendor/soundtouch.min.js',
  './vendor/three.module.js',
  './vendor/three-addons/GLTFLoader.js',
  './vendor/three-addons/BufferGeometryUtils.js',
  './models3d/audio-prism.glb',
  './assets/audio/hero.webp',
  './assets/audio/og.webp',
  './assets/audio/state-idle.webp',
  './assets/audio/state-playing.webp',
  './assets/audio/state-rendering.webp',
  './assets/audio/state-error.webp',
  './assets/audio/detail-wave.webp',
  './assets/audio/detail-knob.webp',
  './assets/audio/detail-meter.webp',
  ...TURNTABLE,
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((k) => k !== CACHE && k.startsWith(`${__VERSIONED_APP_ID}--`))
          .map((k) => caches.delete(k))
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
        .catch(async () => (await caches.match('./index.html')) || (await caches.match(req)) || Response.error())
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
          const fallback = await caches.match('./index.html');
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
