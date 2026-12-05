// versioning:start
const __VERSIONED_APP_ID = "regno-di-moneta";
const __VERSIONED_APP_VERSION = "0.1.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["rdm-v1"];
const __VERSIONED_LEGACY_PREFIXES = ["rdm-"];
// versioning:end

// Cache cleanup: delete only older versions of THIS app's cache (same name
// stem, e.g. 'app-v1' -> 'app-v2'). Other PWAs share the origin
// (lucagandolfi77.github.io) and their caches must not be touched.
// sw.js — Service Worker per Il Regno di Moneta PWA
const CACHE = __VERSIONED_CACHE_NAME;
const SHELL = [
  './',
  './index.html',
  './js/story.js',
  './js/save.js',
  './js/minigames.js',
  './js/empire.js',
  './js/main.js',
  './js/sounds.js',
  './js/achievements.js',
  './js/share.js',
  './js/onboarding.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-512-maskable.png',
  './icons/apple-touch-icon.png',
  './icons/icon-96.png',
  './assets/chars/lia.png',
  './assets/chars/lia_happy.png',
  './assets/chars/bartolo.png',
  './assets/chars/contabilia.png',
  './assets/chars/tizio.png',
  './assets/chars/inflazion.png',
  './assets/chars/inflazion_sheet.png',
  './assets/props/coin_spin.png',
  './assets/envs/kingdom.png',
  './assets/envs/market.png',
  './assets/envs/forest.png',
  './assets/envs/alley.png',
  './assets/envs/citadel.png'
];

// Install — precache app shell
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.allSettled(SHELL.map(url =>
        c.add(url).catch(err => console.warn('Skip cache:', url, err.message))
      )))
      .then(() => self.skipWaiting())
  );
});

// Activate — pulisci vecchie cache
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(k => k !== CACHE && k.replace(/-[^-]*$/, '') === CACHE.replace(/-[^-]*$/, '')).map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

// Fetch — strategie differenziate
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;

  // Navigazione HTML: network-first con cache fallback
  if (req.mode === 'navigate' || req.destination === 'document') {
    e.respondWith(
      fetch(req)
        .then(r => {
          const clone = r.clone();
          caches.open(CACHE).then(c => c.put(req, clone));
          return r;
        })
        .catch(() => caches.match(req).then(r => r || caches.match('./index.html')))
    );
    return;
  }

  // Assets statici: cache-first
  e.respondWith(
    caches.match(req)
      .then(r => r || fetch(req).then(resp => {
        if (resp && resp.status === 200 && resp.type === 'basic') {
          const clone = resp.clone();
          caches.open(CACHE).then(c => c.put(req, clone));
        }
        return resp;
      }).catch(() => new Response('', { status: 504, statusText: 'Offline' })))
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
