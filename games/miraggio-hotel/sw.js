// versioning:start
const __VERSIONED_APP_ID = "miraggio-hotel";
const __VERSIONED_APP_VERSION = "0.3.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["miraggio-v2"];
const __VERSIONED_LEGACY_PREFIXES = [];
// versioning:end

// Cache cleanup: delete only older versions of THIS app's cache (same name
// stem, e.g. 'app-v1' -> 'app-v2'). Other PWAs share the origin
// (lucagandolfi77.github.io) and their caches must not be touched.
/* Miraggio Hotel — service worker: tutto in cache al primo avvio, poi funziona offline. */
var CACHE = __VERSIONED_CACHE_NAME;
var CORE = [
  './',
  './index.html',
  './css/app.css',
  './manifest.webmanifest',
  './icon.svg',
  './js/content/badges.js',
  './js/content/chapters.js',
  './js/content/guests.js',
  './js/content/items.js',
  './js/content/rooms.js',
  './js/content/story-data.js',
  './js/content/wishes.js',
  './js/sim/game.js',
  './js/sim/path.js',
  './js/sim/save.js',
  './js/sim/sharecode.js',
  './js/sim/state.js',
  './js/sim/story.js',
  './js/render/camera.js',
  './js/render/chars.js',
  './js/render/iso.js',
  './js/render/view.js',
  './js/ui/audio.js',
  './js/ui/games.js',
  './js/ui/panels.js',
  './js/ui/ui.js',
  './js/main.js',
  './assets/v2/rooms/atrio_day.webp',
  './assets/v2/rooms/atrio_night.webp',
  './assets/v2/rooms/bar_day.webp',
  './assets/v2/rooms/bar_night.webp',
  './assets/v2/rooms/camera_day.webp',
  './assets/v2/rooms/camera_night.webp',
  './assets/v2/rooms/cucina_day.webp',
  './assets/v2/rooms/cucina_night.webp',
  './assets/v2/rooms/discoteca_day.webp',
  './assets/v2/rooms/discoteca_night.webp',
  './assets/v2/rooms/faro_day.webp',
  './assets/v2/rooms/faro_night.webp',
  './assets/v2/rooms/giardino_day.webp',
  './assets/v2/rooms/giardino_night.webp',
  './assets/v2/rooms/piazzale_day.webp',
  './assets/v2/rooms/piazzale_night.webp',
  './assets/v2/rooms/piscina_day.webp',
  './assets/v2/rooms/piscina_night.webp',
  './assets/v2/rooms/registro_day.webp',
  './assets/v2/rooms/registro_night.webp',
  './assets/v2/rooms/rooms.json',
  './assets/v2/rooms/sala_giochi_day.webp',
  './assets/v2/rooms/sala_giochi_night.webp',
  './assets/v2/rooms/spiaggia_day.webp',
  './assets/v2/rooms/spiaggia_night.webp',
  './assets/v2/rooms/terrazza_day.webp',
  './assets/v2/rooms/terrazza_night.webp',
  './assets/v2/props/props.webp',
  './assets/v2/props/props.json',
  './assets/v2/chars/meta.json',
  './assets/v2/chars/acc_bowtie.webp',
  './assets/v2/chars/acc_bunny_ears.webp',
  './assets/v2/chars/acc_cap.webp',
  './assets/v2/chars/acc_crown.webp',
  './assets/v2/chars/acc_glasses.webp',
  './assets/v2/chars/acc_hat.webp',
  './assets/v2/chars/acc_headphones.webp',
  './assets/v2/chars/acc_monocle.webp',
  './assets/v2/chars/acc_santa_hat.webp',
  './assets/v2/chars/acc_visor.webp',
  './assets/v2/chars/fixed.webp',
  './assets/v2/chars/hair_curly.webp',
  './assets/v2/chars/hair_long.webp',
  './assets/v2/chars/hair_puff.webp',
  './assets/v2/chars/hair_short.webp',
  './assets/v2/chars/pants.webp',
  './assets/v2/chars/skin.webp',
  './assets/v2/chars/top.webp'
];

self.addEventListener('install', function (event) {
  event.waitUntil(caches.open(CACHE).then(function (cache) {
    return cache.addAll(CORE);
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (event) {
  event.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE && k.replace(/-[^-]*$/, '') === CACHE.replace(/-[^-]*$/, ''); }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET' || req.url.indexOf('http') !== 0) return;
  event.respondWith(
    caches.match(req, { ignoreSearch: req.mode === 'navigate' }).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        var copy = res.clone();
        if (res && res.ok && (req.url.indexOf(self.location.origin) === 0)) {
          caches.open(CACHE).then(function (cache) { cache.put(req, copy); }).catch(function () {});
        }
        return res;
      });
    }).catch(function () {
      if (req.mode === 'navigate') return caches.match('./index.html');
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
