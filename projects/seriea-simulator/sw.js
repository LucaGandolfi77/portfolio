// versioning:start
const __VERSIONED_APP_ID = "serie-a-simulator";
const __VERSIONED_APP_VERSION = "0.2.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = ["serie-a-simulator-"];
// versioning:end

/* Everything the game needs is stored at install: if one file is missing the
   installation fails, so an incomplete copy can never pass for an offline game. */
const CACHE = __VERSIONED_CACHE_NAME;
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/app.css',
  './js/audio/sound.js',
  './js/data/clubs.js',
  './js/data/events.js',
  './js/data/looks.js',
  './js/data/names.js',
  './js/data/text-game.js',
  './js/data/text-match.js',
  './js/engine/gesture.js',
  './js/engine/levels.js',
  './js/engine/match.js',
  './js/engine/moment.js',
  './js/engine/people.js',
  './js/engine/policy.js',
  './js/engine/rng.js',
  './js/engine/tactics.js',
  './js/main.js',
  './js/match/hud.js',
  './js/match/play.js',
  './js/match/record.js',
  './js/match/story.js',
  './js/quick.js',
  './js/render/ambient.js',
  './js/render/footballers.js',
  './js/render/ground.js',
  './js/render/stage.js',
  './js/season/calendar.js',
  './js/season/save.js',
  './js/season/season.js',
  './js/ui/crest.js',
  './js/ui/face.js',
  './js/ui/glass.js',
  './js/ui/i18n.js',
  './js/ui/screens.js',
  './js/ui/sheet.js',
  './js/ui/tactics.js',
  './assets/arena.glb',
  './assets/borgo.glb',
  './assets/kit.glb',
  './assets/player.glb',
  './assets/porto.glb',
  './assets/scene-arena.webp',
  './assets/scene-borgo.webp',
  './assets/scene-porto.webp',
  './icons/icon.svg',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-512-maskable.png',
  '../../games/_vendor/three.module.js',
  '../../games/_vendor/three-addons/GLTFLoader.js',
  '../../games/_vendor/three-addons/BufferGeometryUtils.js',
];
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(ASSETS.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    // The page and its modules must come from the same version: cached copy first.
    event.respondWith(caches.open(CACHE).then((c) => c.match('./index.html')).then((hit) => hit || fetch(req)));
    return;
  }
  event.respondWith(caches.open(CACHE).then((c) => c.match(req, { ignoreSearch: true })).then((hit) => hit || fetch(req)));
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
