// versioning:start
const __VERSIONED_APP_ID = "after-bell";
const __VERSIONED_APP_VERSION = "0.10.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = ["after-bell-"];
// versioning:end

// After Bell service worker. __BUILD_ID__ becomes the commit SHA at deploy (scripts/build-site.mjs);
// only caches with our own prefix are removed, because every PWA of the portfolio shares one origin.
const PREFIX = 'after-bell-';
const CACHE = __VERSIONED_CACHE_NAME;
const ASSETS = [
  './', './index.html', './styles.css', '../_kit/a11y.css',
  '../_kit/i18n.js', '../_kit/pwa.js', './manifest.webmanifest', './icons/icon-192.png',
  './icons/icon-512.png', './icons/icon-maskable-512.png', './js/battle.js', './js/book.js',
  './js/calendar.js', './js/combat.js', './js/daily.js', './js/dungeon.js',
  './js/explore.js', './js/fusion.js', './js/main.js', './js/music.js',
  './js/padnav.js', './js/panels.js', './js/party.js', './js/rhythm-core.js',
  './js/rhythm.js', './js/rng.js', './js/save.js', './js/sim.js',
  './js/snap.js', './js/story-it.js', './js/strings-rpg.js', './js/strings.js',
  './js/tutorial.js', './js/ui.js', './js/view3d.js', './js/data/activities.js',
  './js/data/beats.js', './js/data/cast.js', './js/data/chats.js', './js/data/clues.js',
  './js/data/dungeons.js', './js/data/echoes.js', './js/data/items.js', './js/data/quiz.js',
  './js/data/skills.js', './js/data/stats.js', './js/data/story-extra.js', '../_vendor/three.module.js',
  '../_vendor/three-addons/GLTFLoader.js', '../_vendor/three-addons/SkeletonUtils.js', '../_vendor/three-addons/BufferGeometryUtils.js', './models/amara.glb',
  './models/e_bigman.glb', './models/e_blank_canvas.glb', './models/e_bleacher_brute.glb', './models/e_book_cart.glb',
  './models/e_bullhorn.glb', './models/e_bus_ghost.glb', './models/e_card_catalog.glb', './models/e_cleat_crawler.glb',
  './models/e_cone_head.glb', './models/e_curtain_cat.glb', './models/e_cut_paste_kid.glb', './models/e_deep_end.glb',
  './models/e_diva.glb', './models/e_dodgeling.glb', './models/e_drain_eel.glb', './models/e_drum_major.glb',
  './models/e_easel_stand.glb', './models/e_final_draft.glb', './models/e_footnote_fury.glb', './models/e_griot.glb',
  './models/e_hall_monitor.glb', './models/e_heckler.glb', './models/e_honor_roll.glb', './models/e_kickboard.glb',
  './models/e_lane_rope.glb', './models/e_last_bell.glb', './models/e_letterjack.glb', './models/e_lifeguard_chair.glb',
  './models/e_lunch_bell.glb', './models/e_mannequin.glb', './models/e_mascot_mimic.glb', './models/e_milk_carton.glb',
  './models/e_mixtape_muse.glb', './models/e_mystery_meat.glb', './models/e_overdue_notice.glb', './models/e_overtime.glb',
  './models/e_paint_tube.glb', './models/e_pendulum.glb', './models/e_pep_squad.glb', './models/e_pop_quiz.glb',
  './models/e_prefect_clock.glb', './models/e_prompter.glb', './models/e_rim_rat.glb', './models/e_scoreboard_spectre.glb',
  './models/e_shush_ghost.glb', './models/e_sir_rally.glb', './models/e_sloppy_giant.glb', './models/e_smudge.glb',
  './models/e_spotlight_moth.glb', './models/e_stagehand_golem.glb', './models/e_sticky_note.glb', './models/e_stone_bobcat.glb',
  './models/e_table_king.glb', './models/e_tray_troll.glb', './models/e_whistle_wraith.glb', './models/e_yard_marker.glb',
  './models/kit_aud.glb', './models/kit_cafe.glb', './models/kit_field.glb', './models/kit_gym.glb',
  './models/kit_hall.glb', './models/kit_pool.glb', './models/kit_stacks.glb', './models/kit_studio.glb',
  './models/kit_tower.glb', './models/me.glb', './models/priya.glb', './models/raven.glb',
  './models/scrap.glb', './models/tank.glb', './art/portraits/abe.png', './art/portraits/amara.png',
  './art/portraits/bea.png', './art/portraits/brock.png', './art/portraits/coach.png', './art/portraits/crane.png',
  './art/portraits/dani.png', './art/portraits/dunbar.png', './art/portraits/hale.png', './art/portraits/me.png',
  './art/portraits/mom.png', './art/portraits/ortega.png', './art/portraits/priya.png', './art/portraits/raven.png',
  './art/portraits/scrap.png', './art/portraits/tank.png', './art/portraits/theo.png', './art/portraits/vivian.png'
];
const HEAVY = /\.(glb|png|webp|jpg)(\?|$)/;
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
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
  if (HEAVY.test(e.request.url)) { // models and art are immutable per build: cache first
    e.respondWith(caches.open(CACHE).then((c) => c.match(e.request).then((hit) => hit || fetch(e.request).then((r) => {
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
