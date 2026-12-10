// versioning:start
const __VERSIONED_APP_ID = "pinball-game";
const __VERSIONED_APP_VERSION = "0.1.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["pf-pinball-shell-v1"];
const __VERSIONED_LEGACY_PREFIXES = ["pf-pinball-shell-"];
// versioning:end

const CACHE = __VERSIONED_CACHE_NAME;
const ASSETS = [
  './', './index.html', './manifest.webmanifest', './icon.svg',
  './icons/icon-192.png', './icons/icon-512.png',
  '../../projects/_shared/tokens.css', '../../projects/_shared/base.css',
  '../../projects/_shared/shell.css', '../../projects/_shared/shell.js',
  './css/app.css',
  './js/config.js', './js/i18n.js', './js/storage.js', './js/glass.js', './js/ui.js', './js/main.js',
  './js/engine/core.js', './js/engine/physics.js', './js/engine/tables.js', './js/engine/scoring.js',
  './assets/ball_chrome.png', './assets/ball_gold.png', './assets/ball_plasma.png', './assets/ball_emerald.png',
  './assets/bumper_neon.png', './assets/bumper_gold.png', './assets/bumper_magma.png', './assets/bumper_sakura.png',
  './assets/bumper_cyber.png', './assets/bumper_ice.png',
  './assets/flipper_3d.png', './assets/star_3d.png', './assets/portal_3d.png',
  './assets/cannon_3d.png', './assets/vortex_3d.png', './assets/boss_3d.png',
  './assets/board_space.webp', './assets/board_rome.webp', './assets/board_egypt.webp',
  './assets/board_vikings.webp', './assets/board_nautilus.webp', './assets/board_gothic.webp',
  './assets/board_cinema.webp', './assets/board_jungle.webp', './assets/board_cyber.webp',
  './assets/board_olympus.webp'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(k => k.indexOf('pf-pinball-') === 0 && k !== CACHE).map(k => caches.delete(k))
  )).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then(r => {
      const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r;
    }).catch(() => caches.match('./index.html')));
    return;
  }
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => {
    if (r && r.ok && new URL(e.request.url).origin === self.location.origin) {
      const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c));
    }
    return r;
  })));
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
