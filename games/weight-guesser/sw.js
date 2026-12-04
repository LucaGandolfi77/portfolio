/* Peso Massimo — service worker.
 *
 * Strategia:
 *  - navigazioni: network-first → index.html in cache → offline.html
 *  - icone e sprite: cache-first (immutabili, nomi stabili)
 *  - JS/CSS/font/art: stale-while-revalidate (prima la copia, poi l'aggiornamento)
 *
 * Il prefisso `pm-` e lo spazio cache `${id}--${version}--${build}` evitano di
 * toccare le altre PWA che vivono sullo stesso origin GitHub Pages.
 */
// versioning:start
const __VERSIONED_APP_ID = "weight-guesser";
const __VERSIONED_APP_VERSION = "1.0.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = ["pm-"];
// versioning:end

'use strict';

const PREFIX = 'pm-';
const CACHE = __VERSIONED_CACHE_NAME;

const APP_SHELL = [
  './',
  './index.html',
  './offline.html',
  './manifest.webmanifest',
  './css/style.css',
  './js/app.js',
  './js/audio.js',
  './js/data.js',
  './js/engine.js',
  './js/pwa.js',
  './js/store.js',
  './js/ticket.js',
  './fonts/fraunces.woff2',
  './fonts/oswald.woff2',
  './fonts/worksans.woff2',
  './art/booth-portrait.webp',
  './art/booth-wide.webp',
  './art/og.webp',
  './art/icon.png',
  './icons/icon-72.png',
  './icons/icon-96.png',
  './icons/icon-128.png',
  './icons/icon-144.png',
  './icons/icon-152.png',
  './icons/apple-touch-icon-180.png',
  './icons/icon-192.png',
  './icons/icon-256.png',
  './icons/icon-384.png',
  './icons/icon-512.png',
  './icons/maskable-192.png',
  './icons/maskable-512.png',
  './icons/screenshot-narrow.png',
  './icons/screenshot-wide.png',
  './art/sprites/lucciole.webp',
  './art/sprites/orologio.webp',
  './art/sprites/teiera.webp',
  './art/sprites/sfera.webp',
  './art/sprites/nave.webp',
  './art/sprites/zucca.webp',
  './art/sprites/elmo.webp',
  './art/sprites/incudine.webp',
  './art/sprites/cuore.webp',
  './art/sprites/uovo.webp',
  './art/sprites/meteorite.webp',
  './art/sprites/pianoforte.webp',
  './art/sprites/campana.webp',
  './art/sprites/risate.webp',
  './art/sprites/piuma.webp',
  './art/sprites/chiave.webp',
  './art/sprites/teschio.webp',
  './art/sprites/pergamena.webp',
  './art/sprites/cassa.webp',
  './art/sprites/occhio.webp',
  './art/sprites/scarpa.webp',
  './art/sprites/bilancia.webp',
  './art/sprites/fungo.webp',
  './art/sprites/valigia.webp',
  './art/sprites/corvo.webp',
  './art/sprites/conchiglia.webp',
  './art/sprites/clessidra.webp',
  './art/sprites/bomba.webp',
  './art/sprites/giradischi.webp',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(APP_SHELL);
    await self.skipWaiting();
  })());
});

// versioning:cleanup
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.map((key) => (
      key !== CACHE && (
        key.startsWith(`${__VERSIONED_APP_ID}--`) ||
        key.startsWith(PREFIX) ||
        __VERSIONED_LEGACY_NAMES.includes(key) ||
        __VERSIONED_LEGACY_PREFIXES.some((prefix) => key.startsWith(prefix))
      )
    ) ? caches.delete(key) : null));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

const isImmutable = (url) => url.pathname.includes('/icons/') || url.pathname.includes('/art/sprites/');

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(request);
        const cache = await caches.open(CACHE);
        cache.put('./index.html', fresh.clone());
        return fresh;
      } catch {
        return (await caches.match('./index.html'))
          || (await caches.match('./offline.html'))
          || new Response('Offline', { status: 503, headers: { 'content-type': 'text/plain; charset=utf-8' } });
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(request);

    if (isImmutable(url) && hit) return hit;

    const network = fetch(request).then((response) => {
      if (response && response.ok && response.type === 'basic') cache.put(request, response.clone());
      return response;
    }).catch(() => null);

    if (hit) {
      network;
      return hit;
    }
    const fresh = await network;
    if (fresh) return fresh;
    return new Response('', { status: 504, statusText: 'Offline e non in cache' });
  })());
});
