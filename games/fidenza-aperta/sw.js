// versioning:start
const __VERSIONED_APP_ID = "fidenza-aperta";
const __VERSIONED_APP_VERSION = "0.1.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = ["fidenza-aperta-"];
// versioning:end

// FIDENZA APERTA service worker. __BUILD_ID__ becomes the commit SHA at deploy
// (scripts/build-site.mjs); only caches with our own prefix are removed,
// because every PWA of the portfolio shares one origin. The town's model
// comes from Fidenza 3D (../../projects/fidenza-3d/models/).
const PREFIX = 'fidenza-aperta-';
const CACHE = __VERSIONED_CACHE_NAME;
const CITY = '../../projects/fidenza-3d/models/';
const ASSETS = [
  './', './index.html', './styles.css', './manifest.webmanifest', './vendor/three.js', './data/world.json',
  './js/main.js', './js/logic.js', './js/engine.js', './js/world.js', './js/assets.js', './js/input.js', './js/player.js',
  './js/vehicles.js', './js/parked.js', './js/traffic.js', './js/interiors.js', './js/missions.js', './js/events.js',
  './js/hud.js', './js/phone.js', './js/audio.js', './js/minigames.js',
  './models/personaggi-uomini.glb', './models/personaggi-donne.glb', './models/animazioni.glb', './models/veicoli.glb', './models/interni.glb',
  CITY + 'fidenza.glb', CITY + 'fidenza-periferia.glb',
  './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png'
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k.startsWith(PREFIX)).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then((r) => {
      const copy = r.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy));
      return r;
    }).catch(() => caches.match('./index.html')));
    return;
  }
  // Code: network first, so an update is never half old and half new.
  // Models and data: answer from the cache at once and refresh it in the background.
  const url = new URL(e.request.url);
  const heavy = /\.(glb|json)$/.test(url.pathname) || url.pathname.endsWith('/vendor/three.js');
  if (heavy) {
    e.respondWith(caches.open(CACHE).then((c) => c.match(e.request).then((hit) => {
      const fresh = fetch(e.request).then((r) => {
        if (r.ok && url.origin === location.origin) c.put(e.request, r.clone());
        return r;
      }).catch(() => hit);
      return hit || fresh;
    })));
    return;
  }
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok && url.origin === location.origin) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request)));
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
