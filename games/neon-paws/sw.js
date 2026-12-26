// versioning:start
const __VERSIONED_APP_ID = "neon-paws";
const __VERSIONED_APP_VERSION = "1.10.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = ["neon-paws-"];
// versioning:end

// Neon Paws service worker. __BUILD_ID__ becomes the commit SHA at deploy (scripts/build-site.mjs);
// only caches with our own prefix are removed, because every PWA of the portfolio shares one origin.
const PREFIX = 'neon-paws-';
const CACHE = __VERSIONED_CACHE_NAME;
const ASSETS = [
  './', './index.html', './styles.css', '../_kit/a11y.css', './manifest.webmanifest',
  './js/main.js', './js/input.js', './js/move.js', './js/world.js', './js/surface.js', './js/sound.js', './js/strings.js',
  './js/level-data.js', './js/interact.js', './js/knock.js', './js/story.js', './js/inventory.js', './js/save.js', './js/dot.js', './js/dialogue.js', './js/collars.js', './js/memories.js', './js/mites.js', './js/fans.js', './js/cutscene.js', './js/achievements.js', './js/keymap.js', './js/perf.js', './js/particles.js', './js/fx.js', './js/juice.js', './js/score.js', './js/look.js', './js/epilogue.js', './js/purr.js', './js/weather.js', './js/dreams.js', './js/extras.js', './js/photo.js', './js/nook.js', './js/nookart.js', './js/minigames.js', './js/gameui.js', './js/critters.js', './js/critterview.js', './js/naturalist.js', './js/natart.js', './js/notebook.js', './js/poetry.js', './js/fridge.js', './js/mail.js', './js/mailbox.js', './js/diary.js', './js/diaryui.js', './js/fables.js', './js/memory.js', './js/memoryart.js', './js/memoryui.js', './js/catalog.js', './js/catalogart.js', './js/catalogui.js', './js/tea.js', './js/teaui.js', './js/roomlook.js', './js/breaks.js', './js/letters.js', './js/letterui.js', './js/radio.js', './js/radioui.js', './js/sill.js', './js/sillart.js', './js/sillui.js', './js/riddles.js', './js/riddleui.js', './js/fortune.js', './js/jarui.js', './js/share.js', './js/visitui.js', './js/mystery.js', './js/mysteryui.js', './js/concert.js', './js/concertui.js', './js/theatre.js', './js/theatreui.js', './js/sky.js', './js/skyui.js', './js/bedtime.js', './js/bedtimeui.js', './js/season.js', './js/dreamart.js', './js/book.js', './js/meows.js', './js/catview.js', './js/closet.js', './js/icons.js',
  '../_kit/pwa.js', '../_kit/storage.js', '../_kit/progression.js', '../_vendor/three.module.js', '../_vendor/three-addons/GLTFLoader.js', '../_vendor/three-addons/SkeletonUtils.js', '../_vendor/three-addons/BufferGeometryUtils.js',
  './models/pip.glb', './models/dot.glb', './models/level-rooftop.glb', './models/level-alley.glb', './models/level-market.glb', './models/tinkers.glb', './models/level-undercroft.glb', './models/rustmite.glb', './models/level-tower.glb', './models/level-garden.glb', './models/level-cafe.glb', './models/level-bakery.glb', './models/level-library.glb', './models/level-canal.glb',
  './textures/surfaces.webp', './textures/signs.webp', './textures/title.webp', './textures/light-rooftop.webp', './textures/light-alley.webp', './textures/light-market.webp', './textures/light-undercroft.webp', './textures/light-tower.webp', './textures/light-garden.webp', './textures/light-cafe.webp', './textures/light-bakery.webp', './textures/light-library.webp', './textures/light-canal.webp',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png'
];
const HEAVY = /\.(wasm|task|glb|webp|tflite)(\?|$)/;
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)));   // no skipWaiting: a page still open on the last version keeps its own files until it is closed, or it would be handed art it cannot read
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k.startsWith(PREFIX)).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then((r) => {
      const copy = r.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy));
      return r;
    }).catch(() => caches.match('./index.html')));
    return;
  }
  if (HEAVY.test(e.request.url)) { // big and immutable: cache first, never re-download in the background
    e.respondWith(caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request).then((r) => {
      if (r.ok) c.put(e.request, r.clone());
      return r;
    }))));
    return;
  }
  // Stale-while-revalidate for the rest: instant from the cache, refreshed in the background.
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request).then((hit) => {
    const fresh = fetch(e.request).then((r) => {
      if (r.ok) c.put(e.request, r.clone());
      return r;
    }).catch(() => hit);
    return hit || fresh;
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
