// versioning:start
const __VERSIONED_APP_ID = "rpg-game";
const __VERSIONED_APP_VERSION = "0.2.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["pf-rpg-game-shell-v2"];
const __VERSIONED_LEGACY_PREFIXES = ["pf-rpg-game-shell-"];
// versioning:end

const CACHE = __VERSIONED_CACHE_NAME;
const ASSETS = [
  './', './index.html', './manifest.webmanifest', './icon.svg',
  './icons/icon-192.png', './icons/icon-512.png',
  '../../projects/_shared/tokens.css', '../../projects/_shared/base.css', '../../projects/_shared/shell.css', '../../projects/_shared/shell.js',
  './css/app.css',
  './assets/bg-grove.webp', './assets/bg-dunes.webp', './assets/bg-crypt.webp',
  './assets/player.webp', './assets/slime.webp', './assets/boar.webp', './assets/scorpion.webp',
  './assets/bandit.webp', './assets/sentry.webp', './assets/wraith.webp',
  './assets/npc-elder.webp', './assets/npc-merchant.webp', './assets/npc-cartographer.webp',
  './js/config.js', './js/i18n.js', './js/storage.js', './js/glass.js',
  './js/audio.js', './js/input.js', './js/render.js', './js/ui.js', './js/main.js',
  './js/core/entities.js', './js/core/progression.js', './js/core/combat.js'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(k => k.indexOf('pf-rpg-game-') === 0 && k !== CACHE).map(k => caches.delete(k))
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
