// versioning:start
const __VERSIONED_APP_ID = "royal-derby-sim";
const __VERSIONED_APP_VERSION = "0.3.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["pf-royal-derby-shell-v1"];
const __VERSIONED_LEGACY_PREFIXES = ["pf-royal-derby-shell-"];
// versioning:end

/* The Royal Derby — Liquid Glass Meeting, offline app shell + Blender assets + local Three.js r170 */
"use strict";

const CACHE = __VERSIONED_CACHE_NAME;

const ASSETS = [
  './',
  './index.html',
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
  './css/app.css',
  './js/config.js',
  './js/i18n.js',
  './js/coats.js',
  './js/sim.js',
  './js/storage.js',
  './js/audio.js',
  './js/glass.js',
  './js/turntable.js',
  './js/track.js',
  './js/finish3d.js',
  './js/ui.js',
  './js/main.js',
  './vendor/three/three.module.js',
  './vendor/three/addons/loaders/GLTFLoader.js',
  './vendor/three/addons/utils/BufferGeometryUtils.js',
  './vendor/three/addons/controls/OrbitControls.js',
  './vendor/three/addons/postprocessing/EffectComposer.js',
  './vendor/three/addons/postprocessing/Pass.js',
  './vendor/three/addons/postprocessing/RenderPass.js',
  './vendor/three/addons/postprocessing/ShaderPass.js',
  './vendor/three/addons/postprocessing/MaskPass.js',
  './vendor/three/addons/postprocessing/UnrealBloomPass.js',
  './vendor/three/addons/postprocessing/OutputPass.js',
  './vendor/three/addons/shaders/CopyShader.js',
  './vendor/three/addons/shaders/LuminosityHighPassShader.js',
  './vendor/three/addons/shaders/OutputShader.js',
  './models/royal-horse.glb',
  './assets/derby/hero.webp',
  './assets/derby/og.webp',
  './assets/derby/icon-source.png',
  './assets/derby/state-idle.webp',
  './assets/derby/state-racing.webp',
  './assets/derby/state-photo.webp',
  './assets/derby/state-verdict.webp',
  './assets/derby/bets/win.webp',
  './assets/derby/bets/place.webp',
  './assets/derby/bets/eachway.webp',
  './assets/derby/bets/forecast.webp',
  './assets/derby/weather/sun.webp',
  './assets/derby/weather/cloud.webp',
  './assets/derby/weather/rain.webp',
  './assets/derby/weather/wind.webp',
  './img/horses/portrait-bay.webp',
  './img/horses/portrait-chestnut.webp',
  './img/horses/portrait-black.webp',
  './img/horses/portrait-grey.webp',
  './fonts/cormorant-garamond-latin.woff2',
  './assets/derby/turntable/derby-00.webp',
  './assets/derby/turntable/derby-01.webp',
  './assets/derby/turntable/derby-02.webp',
  './assets/derby/turntable/derby-03.webp',
  './assets/derby/turntable/derby-04.webp',
  './assets/derby/turntable/derby-05.webp',
  './assets/derby/turntable/derby-06.webp',
  './assets/derby/turntable/derby-07.webp',
  './assets/derby/turntable/derby-08.webp',
  './assets/derby/turntable/derby-09.webp',
  './assets/derby/turntable/derby-10.webp',
  './assets/derby/turntable/derby-11.webp',
  './assets/derby/turntable/derby-12.webp',
  './assets/derby/turntable/derby-13.webp',
  './assets/derby/turntable/derby-14.webp',
  './assets/derby/turntable/derby-15.webp',
  './assets/derby/turntable/derby-16.webp',
  './assets/derby/turntable/derby-17.webp',
  './assets/derby/turntable/derby-18.webp',
  './assets/derby/turntable/derby-19.webp',
  './assets/derby/turntable/derby-20.webp',
  './assets/derby/turntable/derby-21.webp',
  './assets/derby/turntable/derby-22.webp',
  './assets/derby/turntable/derby-23.webp',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k.replace(/-[^-]*$/, '') === CACHE.replace(/-[^-]*$/, '')).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(async () => (await caches.match('./index.html')) || Response.error())
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((hit) => hit || fetch(request).then((response) => {
      if (response && response.ok) {
        const copy = response.clone();
        caches.open(CACHE).then((cache) => cache.put(request, copy));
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
