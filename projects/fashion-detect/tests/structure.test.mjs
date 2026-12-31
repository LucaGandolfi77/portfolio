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
const stage = read('js/stage.js');
const viewer = read('js/viewer3d.js');
const worker = read('js/vision-worker.js');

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
  assert.match(html, /<html lang="it" data-skin="lab">/);
  assert.match(html, /name="viewport" content="[^"]*width=device-width[^"]*viewport-fit=cover/);
  assert.match(html, /<meta name="description" content="[^"]{60,}"/);
  assert.match(html, /<link rel="canonical" href="https:\/\/lucagandolfi77\.github\.io\/portfolio\/projects\/fashion-detect\/">/);
  assert.match(html, /<meta property="og:title" content="Fashion Detect — Liquid Glass Atelier">/);
  assert.match(html, /<meta property="og:image" content="https:\/\/lucagandolfi77\.github\.io\/portfolio\/projects\/fashion-detect\/assets\/fashion\/og\.webp">/);
  assert.match(html, /<meta name="twitter:card" content="summary_large_image">/);
  assert.match(html, /<link rel="manifest" href="manifest\.webmanifest">/);
  assert.match(html, /<link rel="apple-touch-icon" href="icons\/apple-touch-icon\.png">/);
  assert.match(html, /<link rel="preload" href="\.\/fonts\/inter-latin\.woff2" as="font" type="font\/woff2" crossorigin>/);
  assert.match(html, /<link rel="stylesheet" href="\.\.\/_shared\/tokens\.css">/);
  assert.match(html, /<link rel="stylesheet" href="\.\.\/_shared\/shell\.css">/);
  assert.match(html, /<link rel="stylesheet" href="css\/app\.css">/);
  assert.match(html, /<svg class="icon-defs"/);
  assert.match(html, /<symbol id="i-scan"/);
  assert.match(html, /<header\s+data-project-shell\s+data-title="Fashion Detect"\s+data-id="fashion-detector"/);
  assert.match(html, /data-back="\.\.\/\.\.\/projects\.html"/);
  assert.match(html, /data-home="\.\.\/\.\.\/index\.html"/);
  assert.match(html, /data-languages="it,en"/);
  assert.match(html, /data-heading="div"/);
  assert.match(html, /serviceWorker\.register\('\.\/sw\.js'\)/);
  assert.equal((html.match(/<h1\b/gi) || []).length, 1);
  assert.match(html, /id="atelierStage"/);
  assert.match(html, /id="atelierModel"/);
  assert.match(html, /id="analyzeBtn"/);
  assert.match(html, /id="labelsInput"/);
  assert.match(html, /id="historyList"/);
  assert.match(html, /<dialog id="modal"[^>]*aria-labelledby="modalTitle"/);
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
  const dynamic = new Set(['lg-defs', 'streamVideo']);
  const refs = new Set();
  for (const file of ['js/main.js', 'js/ui.js', 'js/stage.js', 'js/glass.js']) {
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

/* ------------------------------------------------------------------ CSS / remote policy */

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
  assert.match(css, /@font-face\s*\{[^}]*font-family: "Inter Local"/);
  assert.match(css, /@font-face\s*\{[^}]*font-family: "Cormorant Local"/);
  assert.ok(css.includes('.glass'));
  assert.ok(css.includes('.is-refracting'));
  assert.ok(css.includes('html[data-theme="light"]'));
  assert.ok(css.includes('prefers-reduced-motion'));
  assert.ok(css.includes('.hidden'));
});

test('JS modules use only allowed external hosts', () => {
  const allowed = new Set(['cdn.jsdelivr.net']);
  for (const file of readdirSync(join(APP, 'js')).filter((f) => f.endsWith('.js'))) {
    const src = read('js/' + file);
    for (const m of src.matchAll(/https?:\/\/([^/'"\s`]+)/g)) {
      if (m[1] === 'www.w3.org') continue; // SVG namespace
      if (m[1] === 'cdn.jsdelivr.net' && file === 'vision-worker.js') continue;
      assert.fail(`unexpected host in js/${file}: ${m[1]}`);
    }
  }
  assert.match(worker, /@huggingface\/transformers@3\.3\.1/);
  assert.match(worker, /Xenova\/clip-vit-base-patch32/);
  assert.match(config, /Xenova\/clip-vit-base-patch32/);
  assert.doesNotMatch(main + ui + stage + worker, /eval\(|new Function\(/);
  assert.doesNotMatch(main + ui + worker, /api-inference\.huggingface\.co|hf_token|sessionStorage\.getItem\('hf_token'\)/);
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
  assert.ok(en.length >= 80, `dictionary size ${en.length}`);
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

test('Blender pipeline: Atelier Prism GLB, hero, OG, 5 states, 3 details, 36 frames and 6 product illustrations', () => {
  const glb = readGlb(join(APP, 'models3d/fashion-prism.glb'));
  assert.ok(glb.size > 200_000, 'GLB has geometry');
  const names = new Set(glb.json.nodes.map((n) => n.name));
  for (const name of ['AtelierRoot', 'GlassForm', 'FormCore', 'LensCore', 'FocusCore', 'HaloRing', 'ScanRing', 'ScanRing2', 'LightRing', 'WaistTape', 'FloorTape', 'Swatch_0', 'Swatch_2', 'Tag_0', 'Tag_2', 'DustMote_0', 'DustMote_13', 'FocusGem_0', 'FocusGem_3', 'FormNeck']) {
    assert.ok(names.has(name), `GLB node ${name}`);
  }
  for (const mat of ['GlassForm', 'FormCore', 'GlassBase', 'TapeGlow', 'FocusCore', 'HaloGlass', 'GlowCyan', 'GlowPink', 'GlowGold', 'FabricPink', 'FabricCyan', 'FabricGold', 'TagGlass', 'PlaqueGlass', 'Mote', 'Brass']) {
    assert.ok(glb.json.materials.some((m) => m.name === mat), `material ${mat}`);
  }
  assert.ok(glb.json.materials.length >= 15, 'materials exported');

  for (const state of ['idle', 'scanning', 'analyzing', 'result', 'error']) {
    const file = join(APP, `assets/fashion/state-${state}.webp`);
    assert.ok(exists(file), `state-${state}.webp`);
    assert.equal(isWebp(file), true);
  }
  for (const detail of ['form', 'swatches', 'focus']) {
    const file = join(APP, `assets/fashion/detail-${detail}.webp`);
    assert.ok(exists(file), `detail-${detail}.webp`);
    assert.equal(isWebp(file), true);
  }
  for (const file of ['assets/fashion/hero.webp', 'assets/fashion/og.webp']) {
    assert.ok(exists(join(APP, file)), file);
    assert.equal(isWebp(join(APP, file)), true);
    assert.ok(statSync(join(APP, file)).size > 8000, `${file} non-empty`);
  }
  for (let i = 0; i < 36; i++) {
    const file = join(APP, `assets/fashion/turntable/fashion-${String(i).padStart(2, '0')}.webp`);
    assert.ok(exists(file), `turntable frame ${i}`);
    assert.equal(isWebp(file), true);
  }
  for (const id of ['sneakers', 'boots', 'dress', 'jeans', 'jacket', 'heels']) {
    const file = join(APP, `assets/fashion/products/${id}.webp`);
    assert.ok(exists(file), `product art ${id}`);
    assert.equal(isWebp(file), true);
  }
  assert.ok(exists(join(APP, 'assets/fashion/icon-source.png')));
  assert.ok(exists(join(APP, 'blender/build_fashion_prism.py')));
  const script = read('blender/build_fashion_prism.py');
  for (const token of ['fashion-prism.glb', 'turntable', 'state-', 'detail-', 'AtelierRoot', 'GlassForm', 'FocusCore', 'HaloRing', 'ScanRing', 'Swatch_', 'DustMote_', 'arg_value(\'--frames\', \'36\')', '--quick', '--og-only']) {
    assert.ok(script.includes(token), `Blender script contains ${token}`);
  }
  for (const vendored of ['vendor/three.module.js', 'vendor/three-addons/GLTFLoader.js', 'vendor/three-addons/BufferGeometryUtils.js', 'vendor/LICENSE-three.txt', 'fonts/inter-latin.woff2', 'fonts/cormorant-garamond-latin.woff2']) {
    assert.ok(exists(join(APP, vendored)), `vendored asset ${vendored}`);
  }
  assert.ok(exists(join(APP, 'tools/make_icons.py')));
  const iconsScript = read('tools/make_icons.py');
  assert.ok(iconsScript.includes('icon-source.png'));
  assert.ok(iconsScript.includes('og.webp'));
  assert.ok(exists(join(APP, 'tools/make_art.py')));
});

test('PWA icons and Open Graph image have the right dimensions', () => {
  assert.deepEqual(pngSize(join(APP, 'icons/icon-192.png')), { width: 192, height: 192 });
  assert.deepEqual(pngSize(join(APP, 'icons/icon-512.png')), { width: 512, height: 512 });
  assert.deepEqual(pngSize(join(APP, 'icons/icon-maskable-512.png')), { width: 512, height: 512 });
  assert.deepEqual(pngSize(join(APP, 'icons/apple-touch-icon.png')), { width: 180, height: 180 });
  assert.deepEqual(pngSize(join(APP, 'icons/og-image.png')), { width: 1200, height: 630 });
  assert.ok(exists(join(APP, 'icon.svg')));
  assert.match(read('icon.svg'), /<svg[^>]*viewBox="0 0 64 64"/);
  assert.match(read('icon.svg'), /Fashion Detect/);
});

/* ------------------------------------------------------------------ service worker / manifest */

test('service worker precaches the whole shell, Blender model, stills, details, 36 frames, products, fonts and vendor', async () => {
  assert.ok(sw.includes('// versioning:start') && sw.includes('// versioning:end') && sw.includes('// versioning:cleanup'));
  assert.ok(sw.includes('const __VERSIONED_APP_ID = "fashion-detector";'));
  assert.ok(sw.includes('const __VERSIONED_APP_VERSION = "0.2.0";'));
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
  assert.ok(Array.isArray(captured) && captured.length > 60, 'asset list captured');
  const set = new Set(captured);
  for (const asset of captured) {
    if (asset === './') continue;
    const file = resolve(APP, asset);
    assert.ok(exists(file), `precached asset missing: ${asset}`);
  }
  for (const file of readdirSync(join(APP, 'js')).filter((f) => f.endsWith('.js'))) {
    assert.ok(set.has(`./js/${file}`), `js/${file} precached`);
  }
  for (const asset of [
    './models3d/fashion-prism.glb', './assets/fashion/hero.webp', './assets/fashion/og.webp',
    './assets/fashion/icon-source.png', './fonts/inter-latin.woff2', './fonts/cormorant-garamond-latin.woff2',
    './vendor/three.module.js', './vendor/three-addons/GLTFLoader.js', './assets/fashion/products/dress.webp',
    '../_shared/tokens.css', '../_shared/base.css', '../_shared/shell.css', '../_shared/shell.js'
  ]) assert.ok(set.has(asset), `${asset} precached`);
  for (const state of ['idle', 'scanning', 'analyzing', 'result', 'error']) assert.ok(set.has(`./assets/fashion/state-${state}.webp`));
  for (const detail of ['form', 'swatches', 'focus']) assert.ok(set.has(`./assets/fashion/detail-${detail}.webp`));
  for (let i = 0; i < 36; i++) assert.ok(set.has(`./assets/fashion/turntable/fashion-${String(i).padStart(2, '0')}.webp`));
  assert.ok(sw.includes("request.method !== 'GET'"));
  assert.ok(sw.includes('url.origin !== self.location.origin'));
});

test('manifest describes the Liquid Glass Atelier PWA', () => {
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.name, 'Fashion Detect — Liquid Glass Atelier');
  assert.equal(manifest.short_name, 'Fashion Detect');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, './index.html');
  assert.equal(manifest.scope, './');
  assert.ok(manifest.description.includes('Liquid Glass') && manifest.description.includes('CLIP'));
  assert.deepEqual(manifest.categories, ['fashion', 'utilities', 'graphics']);
  const purposes = manifest.icons.map((i) => i.purpose);
  assert.ok(purposes.includes('any') && purposes.includes('maskable'));
  for (const icon of manifest.icons) {
    assert.ok(exists(resolve(APP, icon.src)), `manifest icon ${icon.src}`);
  }
  assert.ok(manifest.icons.some((i) => i.src.includes('icon-maskable-512.png') && i.sizes === '512x512'));
});

/* ------------------------------------------------------------------ links & catalog */

test('README, CHANGELOG, catalog and projects-data links resolve', () => {
  const readme = read('README.md');
  for (const token of ['Blender', 'Liquid Glass', 'CLIP', 'build_fashion_prism.py', 'Atelier Prism']) {
    assert.ok(readme.includes(token), `README contains ${token}`);
  }
  for (const m of readme.matchAll(/\]\(([^)]+)\)/g)) {
    const link = m[1];
    if (/^(?:https?:|#)/.test(link)) continue;
    assert.ok(exists(resolve(APP, link.split('#')[0])), `README link missing: ${link}`);
  }
  const changelog = read('CHANGELOG.md');
  assert.ok(changelog.includes('## [Unreleased]'));
  assert.ok(changelog.includes('## [0.2.0] - 2026-12-30'));
  assert.ok(changelog.includes('[0.1.0]'));

  const projectsData = readFileSync(resolve(APP, '../../assets/js/projects-data.js'), 'utf8');
  assert.ok(projectsData.includes('"id": "fashion-detector"'));
  assert.ok(projectsData.includes('"href": "projects/fashion-detect/index.html"'));
  assert.ok(projectsData.includes('Fashion Detect — Liquid Glass Atelier'));
  assert.ok(projectsData.includes('CLIP zero-shot'));

  const catalog = JSON.parse(readFileSync(resolve(APP, '../../data/catalog.json'), 'utf8'));
  const list = Array.isArray(catalog) ? catalog : (catalog.items || Object.values(catalog));
  const items = Array.isArray(list) ? list : Object.values(list);
  const entry = (items || []).find((x) => x && x.id === 'fashion-detector');
  assert.ok(entry, 'fashion-detector entry in data/catalog.json');
  assert.equal(entry.url, 'projects/fashion-detect/index.html');
  assert.equal(entry.title, 'Fashion Detect — Liquid Glass Atelier');
  assert.ok(exists(resolve(APP, '../..', entry.url)));
  const version = JSON.parse(read('version.json'));
  assert.equal(version.id, 'fashion-detector');
  assert.equal(version.version, '0.2.0');
  assert.equal(entry.version, version.version, 'catalog version matches version.json');
  assert.equal(entry.pwa.manifest, 'projects/fashion-detect/manifest.webmanifest');
  assert.equal(entry.pwa.serviceWorker, 'projects/fashion-detect/sw.js');
  assert.ok(exists(resolve(APP, '../..', entry.pwa.manifest)));
  assert.ok(exists(resolve(APP, '../..', entry.pwa.serviceWorker)));
});

test('runtime modules wire the Liquid Glass + Blender + local vision features', () => {
  const tokens = [
    ['js/main.js', ['createAtelierStage', 'createVisionClient', 'parseAnalysis', 'paletteFromImage', 'addScan', 'removeScan', 'clearHistory', 'glass.enhance', 'fashiondetect:langchange', 'window.__fashion']],
    ['js/ui.js', ['renderResults', 'renderSavedScan', 'renderHistory', 'modalConfirm', 'setProgress', 'setModelStatus', 'data-view-scan', 'data-remove-scan']],
    ['js/stage.js', ['createAtelierStage', 'FRAME_COUNT = 36', 'viewer3d.js', 'hasHardwareWebGL', 'prefers-reduced-motion', 'saveData', 'fashion-prism.glb']],
    ['js/viewer3d.js', ['three.module.js', 'GLTFLoader', 'WebGLRenderer', 'setState', 'setActive', 'rotateBy', 'Swatch_', 'DustMote_']],
    ['js/labels.js', ['normalizeLabels', 'parseAnalysis', 'confidenceTier', 'buildRequestLabels', 'displayLabel']],
    ['js/palette.js', ['quantizePalette', 'rgbToHex', 'colorName', 'paletteFromImage']],
    ['js/vision-worker.js', ['pipeline', 'zero-shot-image-classification', 'Xenova/clip-vit-base-patch32', 'progress_callback', 'q8', 'wasm']],
    ['js/vision.js', ['createVisionClient', 'new Worker', 'vision-worker.js', 'progress', 'classify']],
    ['js/storage.js', ['pf.fashionDetect.save.v1', 'addScan', 'removeScan', 'clearHistory', 'sanitizeProfile', 'localStorage.setItem']],
    ['js/config.js', ['MODEL_ID', 'DEFAULT_LABELS', 'LABEL_PRESETS', 'PRODUCTS', 'TURNTABLE_COUNT = 36', 'STATE_ART', 'DETAIL_ART']],
    ['js/glass.js', ['feImage', 'feDisplacementMap', 'ResizeObserver', 'prefers-reduced-motion']]
  ];
  for (const [file, list] of tokens) {
    const src = read(file);
    for (const token of list) assert.ok(src.includes(token), `${file} should include ${token}`);
  }
});
