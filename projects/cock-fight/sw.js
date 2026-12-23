// versioning:start
const __VERSIONED_APP_ID = "cockpit-arena";
const __VERSIONED_APP_VERSION = "2.0.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["pf-cockpit-shell-v1"];
const __VERSIONED_LEGACY_PREFIXES = ["pf-cockpit-shell-"];
// versioning:end

/* Precache everything the game needs (generated list: node tools/sw-assets.mjs), cache-first for assets,
   network-first for the page so a new version shows up when online. */
const CACHE = __VERSIONED_CACHE_NAME;
const ASSETS = [
  './', './index.html', './manifest.webmanifest', './icon.svg',
  './css/app.css', '../_shared/tokens.css', '../_shared/base.css', '../_shared/shell.css',
  '../_shared/shell.js', './js/app.js', './js/content/roosters.js', './js/content/story.js',
  './js/content/strings.js', './js/game/career.js', './js/game/daily.js', './js/game/minigames.js',
  './js/game/save.js', './js/game/tutorial.js', './js/main.js', './js/sim/ai.js',
  './js/sim/fight.js', './js/sim/rng.js', './js/ui/audio.js', './js/ui/fight-screen.js',
  './js/ui/input.js', './js/ui/stage-factory.js', './js/view/poses.js', './js/view/rooster-glb.js',
  './js/view/rooster-proc.js', './js/view/stage2d.js', './js/view/stage3d.js', './vendor/meshopt_decoder.mjs',
  '../../games/_vendor/three.module.js', '../../games/_vendor/three-addons/GLTFLoader.js', '../../games/_vendor/three-addons/SkeletonUtils.js', '../../games/_vendor/three-addons/BufferGeometryUtils.js',
  './models/a_barn.glb', './models/a_hill.glb', './models/a_square.glb', './models/anims.glb',
  './models/r_bruno.glb', './models/r_corona.glb', './models/r_duchessa.glb', './models/r_kiki.glb',
  './models/r_nebbia.glb', './models/r_ovidio.glb', './models/r_pepe.glb', './models/r_rocco.glb',
  './art/portraits/bruno.webp', './art/portraits/corona.webp', './art/portraits/duchessa.webp', './art/portraits/kiki.webp',
  './art/portraits/nebbia.webp', './art/portraits/ovidio.webp', './art/portraits/pepe.webp', './art/portraits/rocco.webp',
  './art/story_barn.webp', './art/story_end.webp', './art/story_intro.webp', './art/story_square.webp',
  './art/title.webp', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png'
];
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (event.request.mode === 'navigate') {
    const cached = () => caches.match('./index.html', { ignoreSearch: true });
    event.respondWith(fetch(event.request).then((r) => {
      if (r && r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put('./index.html', copy)); return r; }
      return cached().then((hit) => hit || r);   // server error: prefer the cached page
    }).catch(cached));
    return;
  }
  event.respondWith(caches.match(event.request, { ignoreSearch: true }).then((hit) => hit || fetch(event.request).then((r) => {
    if (r && r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(event.request, copy)); }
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
