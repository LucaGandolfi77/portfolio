// versioning:start
const __VERSIONED_APP_ID = "casa-lexel-sir";
const __VERSIONED_APP_VERSION = "0.1.7";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["casa-lexel-sir-v4"];
const __VERSIONED_LEGACY_PREFIXES = ["casa-lexel-sir-"];
// versioning:end

const CACHE = __VERSIONED_CACHE_NAME;
const FILES=['./','./index.html','./style.css','./manifest.webmanifest','./js/game.js','./js/minigames.js','./js/scene3d.js','./js/artwork-editor.js','./vendor/three.module.js','./vendor/addons/GLTFLoader.js','./vendor/addons/BufferGeometryUtils.js','./models/casa-scene.glb','./models/minigames-kit.glb'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('casa-lexel-sir-')&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{if(event.request.method!=='GET')return;event.respondWith(caches.match(event.request).then(cached=>cached||fetch(event.request).then(response=>{if(response.ok&&new URL(event.request.url).origin===location.origin){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(event.request,copy));}return response;})));});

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
