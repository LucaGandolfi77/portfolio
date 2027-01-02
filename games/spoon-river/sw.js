// versioning:start
const __VERSIONED_APP_ID = "spoon-river";
const __VERSIONED_APP_VERSION = "1.4.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = ["spoon-river-"];
// versioning:end

const CACHE = __VERSIONED_CACHE_NAME;
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable.png',
  './icons/icon.svg',
  './src/main.js',
  './src/data/anthology.js',
  './src/data/poems-data.js',
  './src/world/layout.js',
  './src/world/state.js',
  './src/data/spirits.js',
  './src/data/villagers.js',
  './src/world/clock.js',
  './src/world/vigil.js',
  './src/world/weather.js',
  './src/render/assets.js',
  './src/render/epitaphs.js',
  './src/render/film.js',
  './src/render/ground.js',
  './src/render/lights.js',
  './src/render/post.js',
  './src/render/river.js',
  './src/render/surface.js',
  './src/render/textures.js',
  './src/render/weather-fx.js',
  './src/audio/soundscape.js',
  './src/ui/dialogue.js',
  './src/ui/i18n.js',
  './src/ui/photo.js',
  './src/ui/photo-filters.js',
  './src/ui/settings.js',
  './src/ui/whispers.js',
  './src/render/atmosphere.js',
  './src/render/scene.js',
  './src/audio/sound.js',
  './src/ui/input.js',
  './src/ui/reader.js',
  './src/ui/journal.js',
  './models/walker.glb',
  './models/spirit.glb',
  './models/spirit_man.glb',
  './models/spirit_woman.glb',
  './models/raven.glb',
  './models/sexton.glb',
  './models/widow.glb',
  './models/boy.glb',
  './models/tombs.glb',
  './models/props.glb',
  './textures/bark_color.webp',
  './textures/bark_normal.webp',
  './textures/boy_normal.webp',
  './textures/boy_orm.webp',
  './textures/foliage_alpha.webp',
  './textures/foliage_color.webp',
  './textures/gravel_color.webp',
  './textures/gravel_normal.webp',
  './textures/props_color.webp',
  './textures/props_normal.webp',
  './textures/props_orm.webp',
  './textures/raven_normal.webp',
  './textures/raven_orm.webp',
  './textures/sexton_normal.webp',
  './textures/sexton_orm.webp',
  './textures/stone_detail.webp',
  './textures/tombs_color.webp',
  './textures/tombs_normal.webp',
  './textures/tombs_orm.webp',
  './textures/turf_color.webp',
  './textures/turf_normal.webp',
  './textures/walker_normal.webp',
  './textures/walker_orm.webp',
  './textures/widow_normal.webp',
  './textures/widow_orm.webp',
  './vendor/three.js',
  '../_kit/i18n.js',
  '../_kit/pwa.js',
  '../_kit/storage.js',
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()),
  );
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.open(CACHE).then(c => c.match('./index.html'))));
    return;
  }
  event.respondWith(
    caches.open(CACHE).then(c =>
      c.match(request).then(hit => hit || fetch(request).then(res => {
        if (res.ok) c.put(request, res.clone());
        return res;
      })),
    ),
  );
});

// versioning:cleanup
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(names =>
      Promise.all(
        names
          .filter(name =>
            !name.startsWith(__VERSIONED_CACHE_NAME) &&
            (name.startsWith(`${__VERSIONED_APP_ID}--`) ||
              __VERSIONED_LEGACY_NAMES.includes(name) ||
              __VERSIONED_LEGACY_PREFIXES.some(prefix => name.startsWith(prefix))),
          )
          .map(name => caches.delete(name)),
      ),
    ).then(() => self.clients.claim()),
  );
});
