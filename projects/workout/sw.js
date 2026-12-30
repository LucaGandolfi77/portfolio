// versioning:start
const __VERSIONED_APP_ID = "bodyweight-timer";
const __VERSIONED_APP_VERSION = "0.2.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = ["bodyweight-timer-"];
// versioning:end

/* Pulse — Liquid Glass Training Club, offline shell + Blender assets + 30 GIF/JPG exercises */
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
  './js/storage.js',
  './js/audio.js',
  './js/timer.js',
  './js/exercises.js',
  './js/exercises-data.js',
  './js/glass.js',
  './js/turntable.js',
  './js/ui.js',
  './js/confetti.js',
  './js/main.js',
  './fonts/space-grotesk-latin.woff2',
  './fonts/inter-latin.woff2',
  './models/pulse-core.glb',
  './assets/workout/hero.webp',
  './assets/workout/og.webp',
  './assets/workout/icon-source.png',
  './assets/workout/state-ready.webp',
  './assets/workout/state-work.webp',
  './assets/workout/state-rest.webp',
  './assets/workout/state-complete.webp',
  './assets/workout/icons/all.webp',
  './assets/workout/icons/chest.webp',
  './assets/workout/icons/legs.webp',
  './assets/workout/icons/core.webp',
  './assets/workout/icons/back.webp',
  './assets/workout/icons/cardio.webp',
  './assets/exercises/exercises.json',
  './assets/exercises/NOTICE.md',
  './assets/exercises/LICENSE-dataset.txt',
  './assets/exercises/SOURCES.md',
  './assets/workout/turntable/pulse-00.webp',
  './assets/workout/turntable/pulse-01.webp',
  './assets/workout/turntable/pulse-02.webp',
  './assets/workout/turntable/pulse-03.webp',
  './assets/workout/turntable/pulse-04.webp',
  './assets/workout/turntable/pulse-05.webp',
  './assets/workout/turntable/pulse-06.webp',
  './assets/workout/turntable/pulse-07.webp',
  './assets/workout/turntable/pulse-08.webp',
  './assets/workout/turntable/pulse-09.webp',
  './assets/workout/turntable/pulse-10.webp',
  './assets/workout/turntable/pulse-11.webp',
  './assets/workout/turntable/pulse-12.webp',
  './assets/workout/turntable/pulse-13.webp',
  './assets/workout/turntable/pulse-14.webp',
  './assets/workout/turntable/pulse-15.webp',
  './assets/workout/turntable/pulse-16.webp',
  './assets/workout/turntable/pulse-17.webp',
  './assets/workout/turntable/pulse-18.webp',
  './assets/workout/turntable/pulse-19.webp',
  './assets/workout/turntable/pulse-20.webp',
  './assets/workout/turntable/pulse-21.webp',
  './assets/workout/turntable/pulse-22.webp',
  './assets/workout/turntable/pulse-23.webp',
  './assets/exercises/gifs/0662-I4hDWkc.gif',
  './assets/exercises/gifs/3211-ZOuKWir.gif',
  './assets/exercises/gifs/1311-JmMVpR3.gif',
  './assets/exercises/gifs/0283-soIB2rj.gif',
  './assets/exercises/gifs/0279-i5cEhka.gif',
  './assets/exercises/gifs/0493-B1EVP9F.gif',
  './assets/exercises/gifs/3543-wfotm7S.gif',
  './assets/exercises/gifs/3470-kMzUs9Y.gif',
  './assets/exercises/gifs/1460-IZVHb27.gif',
  './assets/exercises/gifs/0514-LIlE5Tn.gif',
  './assets/exercises/gifs/1373-bJYHBIN.gif',
  './assets/exercises/gifs/3013-u0cNiij.gif',
  './assets/exercises/gifs/0001-2gPfomN.gif',
  './assets/exercises/gifs/0003-1ZFqTDN.gif',
  './assets/exercises/gifs/0274-TFqbd8t.gif',
  './assets/exercises/gifs/0276-iny3m5y.gif',
  './assets/exercises/gifs/0464-CosupLu.gif',
  './assets/exercises/gifs/3544-5VXmnV5.gif',
  './assets/exercises/gifs/0652-lBDjFxJ.gif',
  './assets/exercises/gifs/0499-bZGHsAZ.gif',
  './assets/exercises/gifs/3166-wd4ds3s.gif',
  './assets/exercises/gifs/1326-T2mxWqc.gif',
  './assets/exercises/gifs/0489-zhMwOwE.gif',
  './assets/exercises/gifs/0688-uTBt1HV.gif',
  './assets/exercises/gifs/1160-dK9394r.gif',
  './assets/exercises/gifs/0630-RJgzwny.gif',
  './assets/exercises/gifs/3224-1g5bPpA.gif',
  './assets/exercises/gifs/3360-0Yz8WdV.gif',
  './assets/exercises/gifs/3361-zfNHMN9.gif',
  './assets/exercises/gifs/3223-HtfCpfi.gif',
  './assets/exercises/thumbs/0662-I4hDWkc.jpg',
  './assets/exercises/thumbs/3211-ZOuKWir.jpg',
  './assets/exercises/thumbs/1311-JmMVpR3.jpg',
  './assets/exercises/thumbs/0283-soIB2rj.jpg',
  './assets/exercises/thumbs/0279-i5cEhka.jpg',
  './assets/exercises/thumbs/0493-B1EVP9F.jpg',
  './assets/exercises/thumbs/3543-wfotm7S.jpg',
  './assets/exercises/thumbs/3470-kMzUs9Y.jpg',
  './assets/exercises/thumbs/1460-IZVHb27.jpg',
  './assets/exercises/thumbs/0514-LIlE5Tn.jpg',
  './assets/exercises/thumbs/1373-bJYHBIN.jpg',
  './assets/exercises/thumbs/3013-u0cNiij.jpg',
  './assets/exercises/thumbs/0001-2gPfomN.jpg',
  './assets/exercises/thumbs/0003-1ZFqTDN.jpg',
  './assets/exercises/thumbs/0274-TFqbd8t.jpg',
  './assets/exercises/thumbs/0276-iny3m5y.jpg',
  './assets/exercises/thumbs/0464-CosupLu.jpg',
  './assets/exercises/thumbs/3544-5VXmnV5.jpg',
  './assets/exercises/thumbs/0652-lBDjFxJ.jpg',
  './assets/exercises/thumbs/0499-bZGHsAZ.jpg',
  './assets/exercises/thumbs/3166-wd4ds3s.jpg',
  './assets/exercises/thumbs/1326-T2mxWqc.jpg',
  './assets/exercises/thumbs/0489-zhMwOwE.jpg',
  './assets/exercises/thumbs/0688-uTBt1HV.jpg',
  './assets/exercises/thumbs/1160-dK9394r.jpg',
  './assets/exercises/thumbs/0630-RJgzwny.jpg',
  './assets/exercises/thumbs/3224-1g5bPpA.jpg',
  './assets/exercises/thumbs/3360-0Yz8WdV.jpg',
  './assets/exercises/thumbs/3361-zfNHMN9.jpg',
  './assets/exercises/thumbs/3223-HtfCpfi.jpg'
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
