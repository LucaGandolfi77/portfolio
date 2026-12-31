import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const SHARED = resolve(APP, '..', '_shared');
const read = (file) => readFileSync(join(APP, file), 'utf8');
const exists = (p) => existsSync(p) && statSync(p).isFile();

const html = read('index.html');
const css = read('css/app.css');
const sw = read('sw.js');
const config = read('js/config.js');
const main = read('js/main.js');
const ui = read('js/ui.js');
const player = read('js/player.js');

function pngSize(file) {
  const buf = readFileSync(file);
  assert.equal(buf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', `PNG signature: ${file}`);
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}
function isWebp(file) {
  const buf = readFileSync(file);
  return buf.toString('utf8', 0, 4) === 'RIFF' && buf.toString('utf8', 8, 12) === 'WEBP';
}
function readGlb(file) {
  const buf = readFileSync(file);
  assert.equal(buf.toString('utf8', 0, 4), 'glTF', 'GLB magic');
  assert.equal(buf.readUInt32LE(4), 2, 'GLB version');
  const jsonLen = buf.readUInt32LE(12);
  return { size: buf.length, json: JSON.parse(buf.toString('utf8', 20, 20 + jsonLen)) };
}

/* ------------------------------------------------------------------ HTML / a11y */

test('index.html: meta, canonical, Open Graph, Project Shell and local assets', () => {
  assert.match(html, /^<!doctype html>/i);
  assert.match(html, /<html lang="en" data-skin="lab">/);
  assert.match(html, /name="viewport" content="[^"]*width=device-width[^"]*viewport-fit=cover/);
  assert.match(html, /<meta name="description" content="[^"]{60,}"/);
  assert.match(html, /<link rel="canonical" href="https:\/\/lucagandolfi77\.github\.io\/portfolio\/projects\/streaming\/">/);
  assert.match(html, /<meta property="og:title" content="Streaming — Liquid Glass Cinema">/);
  assert.match(html, /<meta property="og:image" content="https:\/\/lucagandolfi77\.github\.io\/portfolio\/projects\/streaming\/assets\/cinema\/og\.webp">/);
  assert.match(html, /<meta name="twitter:card" content="summary_large_image">/);
  assert.match(html, /<link rel="manifest" href="manifest\.webmanifest">/);
  assert.match(html, /<link rel="apple-touch-icon" href="icons\/apple-touch-icon\.png">/);
  assert.match(html, /<link rel="preload" href="\.\/fonts\/inter-latin\.woff2" as="font" type="font\/woff2" crossorigin>/);
  assert.match(html, /<link rel="preload" href="\.\/fonts\/cormorant-garamond-latin\.woff2" as="font" type="font\/woff2" crossorigin>/);
  assert.match(html, /<svg class="icon-defs"/);
  assert.match(html, /<symbol id="i-play"/);
  assert.match(html, /<link rel="stylesheet" href="\.\.\/_shared\/tokens\.css">/);
  assert.match(html, /<link rel="stylesheet" href="\.\.\/_shared\/shell\.css">/);
  assert.match(html, /<link rel="stylesheet" href="css\/app\.css">/);
  assert.match(html, /<header data-project-shell data-title="Streaming" data-id="streaming"/);
  assert.match(html, /data-back="\.\.\/\.\.\/projects\.html"/);
  assert.match(html, /data-home="\.\.\/\.\.\/index\.html"/);
  assert.match(html, /data-languages="en,it"/);
  assert.match(html, /data-heading="div"/);
  assert.match(html, /serviceWorker\.register\('\.\/sw\.js'\)/);
  assert.equal((html.match(/<h1\b/gi) || []).length, 1);
  assert.match(html, /id="cinemaStage"/);
  assert.match(html, /id="player"/);
  assert.match(html, /id="seekBar"/);
  assert.match(html, /id="modal"[^>]*aria-labelledby="modalTitle"/);
});

test('index.html: valid markup, unique ids, no inline handlers and typed buttons', () => {
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, 'duplicate ids in index.html');
  const idSet = new Set(ids);
  for (const m of html.matchAll(/aria-(?:controls|labelledby|describedby)="([^"]+)"/g)) {
    assert.ok(idSet.has(m[1]), `aria reference to missing id ${m[1]}`);
  }
  assert.doesNotMatch(html, /<[a-z][^>]*\son[a-z]+\s*=/i, 'inline event handlers are not allowed');
  assert.doesNotMatch(html, /javascript:/i, 'javascript: URLs are not allowed');
  for (const m of html.matchAll(/<button\b([^>]*)>/g)) {
    assert.match(m[1], /\btype="(?:button|submit)"/, `button without explicit type: ${m[0].slice(0, 80)}`);
  }
  for (const m of html.matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)) {
    assert.match(m[0], /rel="[^"]*noopener/, `target=_blank without noopener: ${m[0]}`);
  }
  for (const m of html.matchAll(/<img\b[^>]*>/g)) {
    assert.match(m[0], /\balt="/, `img without alt: ${m[0]}`);
  }
});

test('every id referenced by the modules exists in index.html (or is created dynamically)', () => {
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
  const dynamic = new Set(['retrySearchBtn', 'streamVideo', 'lg-defs', 'playerTitle']);
  const refs = new Set();
  for (const file of ['js/main.js', 'js/ui.js', 'js/player.js', 'js/cinema.js', 'js/glass.js', 'js/stage.js']) {
    const src = read(file);
    for (const m of src.matchAll(/\$\(\s*'([\w-]+)'\s*\)/g)) refs.add(m[1]);
    for (const m of src.matchAll(/getElementById\(\s*'([\w-]+)'\s*\)/g)) refs.add(m[1]);
  }
  const missing = [...refs].filter((id) => !ids.has(id) && !dynamic.has(id));
  assert.deepEqual(missing, [], `ids used by JS but missing in HTML: ${missing.join(', ')}`);
});

test('HTML assets and links resolve locally', () => {
  for (const m of html.matchAll(/<(?:link|script|img)\b([^>]*)>/g)) {
    const raw = m[1];
    const attr = /\b(?:href|src)="([^"]+)"/.exec(raw);
    if (!attr) continue;
    const ref = attr[1];
    if (/rel="(?:canonical|alternate)"/.test(raw)) continue;
    if (/^(?:https?:|data:|#)/.test(ref)) assert.fail(`remote or inline asset not allowed: ${ref}`);
    const file = resolve(APP, ref.split('?')[0].split('#')[0]);
    assert.ok(exists(file), `missing referenced asset: ${ref}`);
  }
  assert.ok(exists(resolve(APP, '../../projects.html')), 'projects.html back link target');
  assert.ok(exists(resolve(APP, '../../index.html')), 'index.html home link target');
  for (const shared of ['tokens.css', 'base.css', 'shell.css', 'shell.js']) {
    assert.ok(exists(join(SHARED, shared)), `shared ${shared}`);
  }
});

/* ------------------------------------------------------------------ CSS / no remote */

test('CSS references only local assets and no remote fonts/CDNs', () => {
  for (const m of css.matchAll(/url\((['"]?)([^)]+)\)/g)) {
    const ref = m[2].trim();
    if (ref.startsWith('var(') || ref.startsWith('data:')) continue;
    const clean = ref.replace(/^['"]|['"]$/g, '').split('?')[0].split('#')[0];
    if (/^(?:https?:)?\/\//.test(clean)) assert.fail(`remote CSS url: ${ref}`);
    assert.ok(exists(resolve(APP, 'css', clean)), `missing CSS asset: ${ref}`);
  }
  assert.doesNotMatch(css, /@import\s+url\(\s*['"]?https?:/i);
  assert.doesNotMatch(css + html, /fonts\.googleapis|unpkg|jsdelivr|cdnjs|cdn\./i);
  assert.ok(css.includes('.glass'));
  assert.ok(css.includes('.is-refracting'));
  assert.ok(css.includes('[data-theme="light"]'));
  assert.ok(css.includes('prefers-reduced-motion'));
  assert.match(css, /@font-face\s*\{[^}]*font-family: "Inter Local"/);
  assert.match(css, /@font-face\s*\{[^}]*font-family: "Cormorant Local"/);
  assert.ok(css.includes('body.is-theater'));
});

test('JS modules use only allowed external hosts', () => {
  const allowed = new Set(['archive.org', 'www.youtube-nocookie.com', 'i.ytimg.com']);
  for (const file of readdirSync(join(APP, 'js')).filter((f) => f.endsWith('.js'))) {
    const src = read('js/' + file);
    for (const m of src.matchAll(/https?:\/\/([^/'"\s`]+)/g)) {
      if (m[1] === 'www.w3.org') continue; // SVG namespace
      assert.ok(allowed.has(m[1]), `unexpected host in js/${file}: ${m[1]}`);
    }
  }
  assert.match(config, /https:\/\/archive\.org\/advancedsearch\.php/);
  assert.match(config, /https:\/\/www\.youtube-nocookie\.com\/embed\//);
  assert.doesNotMatch(main + ui + player, /fonts\.googleapis|eval\(|new Function\(/);
});

/* ------------------------------------------------------------------ i18n */

test('EN and IT dictionaries are complete and cover every attribute in index.html', async () => {
  const map = new Map();
  globalThis.localStorage = { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k) };
  globalThis.window = { addEventListener() {}, dispatchEvent() {} };
  const { STR } = await import('../js/config.js');
  const en = Object.keys(STR.en).sort();
  const it = Object.keys(STR.it).sort();
  assert.deepEqual(en, it);
  assert.ok(en.length >= 85, `dictionary size ${en.length}`);
  for (const key of en) {
    assert.ok(STR.en[key].trim().length > 0, `empty en.${key}`);
    assert.ok(STR.it[key].trim().length > 0, `empty it.${key}`);
  }
  const used = new Set();
  for (const m of html.matchAll(/data-i18n(?:-placeholder|-title|-aria|-html)?="([^"]+)"/g)) used.add(m[1]);
  for (const key of used) {
    assert.ok(STR.en[key], `missing en translation for data-i18n="${key}"`);
    assert.ok(STR.it[key], `missing it translation for data-i18n="${key}"`);
  }
});

/* ------------------------------------------------------------------ Blender assets */

test('Blender pipeline Mk II: GLB model, hero, 5 states, 3 details, 36 turntable frames and 11 category tokens', () => {
  const glb = readGlb(join(APP, 'models3d/cinema-prism.glb'));
  assert.ok(glb.size > 200_000, 'GLB has geometry');
  const names = new Set(glb.json.nodes.map((n) => n.name));
  for (const name of ['CinemaPrismRoot', 'GlassBody', 'ScreenGlass', 'PlayGlyph', 'ReelRim', 'ReelHub', 'LensCore', 'ProjectorBeam', 'FilmCard_0', 'FilmCard_2', 'Ticket_0', 'Ticket_2', 'DustMote_0', 'DustMote_15', 'ReelSpoke_5']) {
    assert.ok(names.has(name), `GLB node ${name}`);
  }
  assert.equal([...names].filter((n) => n.startsWith('Marquee_')).length, 11, 'marquee bulbs');
  assert.equal([...names].filter((n) => n.startsWith('ReelSpoke_')).length, 6, 'reel spokes');
  assert.equal([...names].filter((n) => n.startsWith('DustMote_')).length, 16, 'dust motes');
  assert.ok(glb.json.materials.length >= 15, 'materials exported');
  for (const mat of ['BeamCyan', 'TicketIce', 'DustMote']) {
    assert.ok(glb.json.materials.some((m) => m.name === mat), `material ${mat}`);
  }

  for (const state of ['idle', 'searching', 'playing', 'paused', 'error']) {
    const file = join(APP, `assets/cinema/state-${state}.webp`);
    assert.ok(exists(file), `state-${state}.webp`);
    assert.equal(isWebp(file), true);
  }
  for (const detail of ['reel', 'lens', 'marquee']) {
    const file = join(APP, `assets/cinema/detail-${detail}.webp`);
    assert.ok(exists(file), `detail-${detail}.webp`);
    assert.equal(isWebp(file), true);
  }
  for (const file of ['assets/cinema/hero.webp', 'assets/cinema/og.webp']) {
    assert.ok(exists(join(APP, file)), file);
    assert.equal(isWebp(join(APP, file)), true);
    assert.ok(statSync(join(APP, file)).size > 8000, `${file} non-empty`);
  }
  for (let i = 0; i < 36; i++) {
    const file = join(APP, `assets/cinema/turntable/cinema-${String(i).padStart(2, '0')}.webp`);
    assert.ok(exists(file), `turntable frame ${i}`);
    assert.equal(isWebp(file), true);
  }
  for (const id of ['popular', 'documentary', 'prelinger', 'feature', 'cartoons', 'nasa', 'news', 'concerts', 'science', 'silent', 'italy']) {
    const file = join(APP, `assets/cinema/categories/${id}.webp`);
    assert.ok(exists(file), `category art ${id}`);
    assert.equal(isWebp(file), true);
  }
  assert.ok(exists(join(APP, 'blender/build_cinema_prism.py')));
  const script = read('blender/build_cinema_prism.py');
  for (const token of ['cinema-prism.glb', 'turntable', 'state-', 'detail-', 'categories', 'CinemaPrismRoot', 'FRAME_COUNT = 36', 'ProjectorBeam', '--quick', '--icons-only', '--og-only']) {
    assert.ok(script.includes(token), `Blender script contains ${token}`);
  }
  for (const vendored of ['vendor/three.module.js', 'vendor/three-addons/GLTFLoader.js', 'vendor/three-addons/BufferGeometryUtils.js', 'vendor/LICENSE-three.txt', 'fonts/inter-latin.woff2', 'fonts/cormorant-garamond-latin.woff2']) {
    assert.ok(exists(join(APP, vendored)), `vendored asset ${vendored}`);
  }
  assert.ok(exists(join(APP, 'tools/make_icons.py')));
  const iconsScript = read('tools/make_icons.py');
  assert.ok(iconsScript.includes('icon-source.png'));
  assert.ok(iconsScript.includes('og.webp'));
});

test('PWA icons and Open Graph image have the right dimensions', () => {
  assert.deepEqual(pngSize(join(APP, 'icons/icon-192.png')), { width: 192, height: 192 });
  assert.deepEqual(pngSize(join(APP, 'icons/icon-512.png')), { width: 512, height: 512 });
  assert.deepEqual(pngSize(join(APP, 'icons/icon-maskable-512.png')), { width: 512, height: 512 });
  assert.deepEqual(pngSize(join(APP, 'icons/apple-touch-icon.png')), { width: 180, height: 180 });
  assert.deepEqual(pngSize(join(APP, 'icons/og-image.png')), { width: 1200, height: 630 });
  assert.ok(exists(join(APP, 'icon.svg')));
  assert.match(read('icon.svg'), /<svg[^>]*viewBox="0 0 64 64"/);
});

/* ------------------------------------------------------------------ service worker / manifest */

test('service worker precaches the whole shell, Blender model, stills, turntable and category tokens', async () => {
  assert.ok(sw.includes('// versioning:start') && sw.includes('// versioning:end') && sw.includes('// versioning:cleanup'));
  assert.ok(sw.includes('const __VERSIONED_APP_ID = "streaming";'));
  assert.ok(sw.includes('const __VERSIONED_APP_VERSION = "0.3.0";'));
  let captured = null;
  const handlers = {};
  const sandbox = {
    URL,
    console,
    self: {
      location: { origin: 'https://lucagandolfi77.github.io' },
      addEventListener: (type, fn) => { handlers[type] = fn; },
      skipWaiting: async () => {},
      clients: { claim: async () => {} }
    },
    caches: {
      open: async () => ({ addAll: async (list) => { captured = list; }, put: async () => {} }),
      keys: async () => [],
      delete: async () => {},
      match: async () => null
    },
    fetch: async () => ({ ok: true, clone: () => ({}) }),
    Response: { error: () => ({}) },
    Promise, Set, Array, Map, String
  };
  vm.runInNewContext(sw, sandbox, { filename: 'sw.js' });
  assert.ok(handlers.install && handlers.activate && handlers.fetch, 'SW handlers registered');
  let waited = null;
  handlers.install({ waitUntil: (p) => { waited = p; } });
  await waited;
  assert.ok(Array.isArray(captured) && captured.length > 40, 'asset list captured');
  const set = new Set(captured);
  for (const asset of captured) {
    if (asset === './') continue;
    const file = resolve(APP, asset);
    assert.ok(exists(file), `precached asset missing: ${asset}`);
  }
  for (const file of readdirSync(join(APP, 'js')).filter((f) => f.endsWith('.js'))) {
    assert.ok(set.has(`./js/${file}`), `js/${file} precached`);
  }
  assert.ok(set.has('./models3d/cinema-prism.glb'));
  assert.ok(set.has('./assets/cinema/hero.webp'));
  assert.ok(set.has('./assets/cinema/og.webp'));
  for (const state of ['idle', 'searching', 'playing', 'paused', 'error']) assert.ok(set.has(`./assets/cinema/state-${state}.webp`));
  for (const detail of ['reel', 'lens', 'marquee']) assert.ok(set.has(`./assets/cinema/detail-${detail}.webp`));
  for (let i = 0; i < 36; i++) assert.ok(set.has(`./assets/cinema/turntable/cinema-${String(i).padStart(2, '0')}.webp`));
  for (const asset of ['./vendor/three.module.js', './vendor/three-addons/GLTFLoader.js', './vendor/three-addons/BufferGeometryUtils.js', './fonts/inter-latin.woff2', './fonts/cormorant-garamond-latin.woff2', './js/stage.js', './js/viewer3d.js']) {
    assert.ok(set.has(asset), `${asset} precached`);
  }
  for (const id of ['popular', 'documentary', 'prelinger', 'feature', 'cartoons', 'nasa', 'news', 'concerts', 'science', 'silent', 'italy']) {
    assert.ok(set.has(`./assets/cinema/categories/${id}.webp`), `category ${id} precached`);
  }
  for (const shared of ['tokens.css', 'base.css', 'shell.css', 'shell.js']) assert.ok(set.has(`../_shared/${shared}`));
  assert.ok(sw.includes("request.method !== 'GET'"));
  assert.ok(sw.includes('url.origin !== self.location.origin'));
});

test('manifest describes the Liquid Glass cinema PWA', () => {
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.name, 'Streaming — Liquid Glass Cinema');
  assert.equal(manifest.short_name, 'Streaming');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, './index.html');
  assert.equal(manifest.scope, './');
  assert.ok(manifest.description.includes('Liquid Glass') && manifest.description.includes('Blender'));
  assert.deepEqual(manifest.categories, ['video', 'entertainment', 'education']);
  const purposes = manifest.icons.map((i) => i.purpose);
  assert.ok(purposes.includes('any') && purposes.includes('maskable'));
  for (const icon of manifest.icons) {
    assert.ok(exists(resolve(APP, icon.src)), `manifest icon ${icon.src}`);
  }
  assert.ok(manifest.icons.some((i) => i.src.includes('icon-maskable-512.png') && i.sizes === '512x512'));
});

/* ------------------------------------------------------------------ links & catalog */

test('README, CHANGELOG and catalog links resolve', () => {
  const readme = read('README.md');
  assert.ok(readme.includes('Blender'));
  assert.ok(readme.includes('Liquid Glass'));
  assert.ok(readme.includes('build_cinema_prism.py'));
  assert.ok(readme.includes('Mk II') || readme.includes('Cinema Prism Mk II'));
  for (const m of readme.matchAll(/\]\(([^)]+)\)/g)) {
    const link = m[1];
    if (/^(?:https?:|#)/.test(link)) continue;
    assert.ok(exists(resolve(APP, link.split('#')[0])), `README link missing: ${link}`);
  }
  const changelog = read('CHANGELOG.md');
  assert.ok(changelog.includes('## [Unreleased]'));
  assert.ok(changelog.includes('[0.1.0]'));

  const projectsData = readFileSync(resolve(APP, '../../assets/js/projects-data.js'), 'utf8');
  assert.ok(projectsData.includes('"id": "streaming"'));
  assert.ok(projectsData.includes('"href": "projects/streaming/index.html"'));
  assert.ok(projectsData.includes('Liquid Glass') || projectsData.includes('liquid glass'));
  assert.ok(exists(resolve(APP, '../../assets/js/projects-data.js')));

  const catalog = JSON.parse(readFileSync(resolve(APP, '../../data/catalog.json'), 'utf8'));
  const list = Array.isArray(catalog) ? catalog : (catalog.items || Object.values(catalog));
  const items = Array.isArray(list) ? list : Object.values(list);
  const entry = (items || []).find((x) => x && x.id === 'streaming');
  assert.ok(entry, 'streaming entry in data/catalog.json');
  assert.equal(entry.url, 'projects/streaming/index.html');
  assert.ok(exists(resolve(APP, '../..', entry.url)));
  const version = JSON.parse(read('version.json'));
  assert.equal(entry.version, version.version, 'catalog version matches version.json');
  assert.equal(entry.pwa.manifest, 'projects/streaming/manifest.webmanifest');
  assert.equal(entry.pwa.serviceWorker, 'projects/streaming/sw.js');
  assert.ok(exists(resolve(APP, '../..', entry.pwa.manifest)));
  assert.ok(exists(resolve(APP, '../..', entry.pwa.serviceWorker)));
});

test('runtime modules wire the Liquid Glass + Blender features', () => {
  const tokens = [
    ['js/main.js', ['createCinemaStage', 'glass.enhance', 'apiSearch', 'getVideo', 'cacheGet', 'cachePut', 'ytIdOf', 'isDirectVideo', 'replaceState', 'window.__streaming', 'addRecent', 'clearRecent', 'onVisual', 'autoplay']],
    ['js/ui.js', ['renderResults', 'renderQueue', 'renderLibrary', 'renderContinue', 'renderRecent', 'modalConfirm', 'showModal', 'CATEGORY_ART', 'STATE_ART', 'aria-pressed', 'play-label', 'ArrowRight', 'Home', 'End']],
    ['js/player.js', ['mediaSession', 'setPositionState', 'seekto', 'requestPictureInPicture', 'requestFullscreen', 'youtubeEmbedUrl', 'loadedmetadata', 'timeupdate', 'retryBtn', 'SPEEDS', 'setSource', 'setTheater', 'resumeChip', 'autoplay']],
    ['js/cinema.js', ['Turntable', 'IntersectionObserver', 'pointerdown', 'ArrowLeft', 'prefers-reduced-motion', 'frameUrl', 'pauseAuto', 'resumeAuto']],
    ['js/stage.js', ['createCinemaStage', 'WEBGL_debug_renderer_info', 'viewer3d', 'Turntable', 'stageHint', 'saveData', 'prefers-reduced-motion']],
    ['js/viewer3d.js', ['three.module.js', 'GLTFLoader', 'WebGLRenderer', 'setState', 'setActive', 'rotateBy', 'dispose']],
    ['js/glass.js', ['feImage', 'feDisplacementMap', 'ResizeObserver', 'prefers-reduced-motion']],
    ['js/storage.js', ['pf.streaming.save.v3', 'pf.streaming.save.v2', 'pf.streaming.save.v1', 'pruneCache', 'max', 'cacheGet', 'addRecent', 'clearRecent']],
    ['js/api.js', ['buildQuery', 'searchUrl', 'cleanText', 'selectVideo', 'selectVideos', 'parseDuration', 'formatTime', 'getVideo', 'youtubeEmbedUrl']]
  ];
  for (const [file, list] of tokens) {
    const src = read(file);
    for (const token of list) assert.ok(src.includes(token), `${file} should include ${token}`);
  }
});
