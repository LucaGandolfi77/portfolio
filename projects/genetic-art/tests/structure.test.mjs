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
  assert.equal(buf.toString('utf8', 0, 4), 'glTF');
  const jsonLen = buf.readUInt32LE(12);
  return { size: buf.length, json: JSON.parse(buf.toString('utf8', 20, 20 + jsonLen)) };
}

/* ------------------------------------------------------------------ HTML / a11y */

test('index.html: meta, canonical, Open Graph, Project Shell and local importmap', () => {
  assert.match(html, /^<!doctype html>/i);
  assert.match(html, /<html lang="en" data-skin="lab">/);
  assert.match(html, /name="viewport" content="[^"]*width=device-width[^"]*viewport-fit=cover/);
  assert.match(html, /<meta name="description" content="[^"]{60,}"/);
  assert.match(html, /<link rel="canonical" href="https:\/\/lucagandolfi77\.github\.io\/portfolio\/projects\/genetic-art\/">/);
  assert.match(html, /<meta property="og:image" content="https:\/\/lucagandolfi77\.github\.io\/portfolio\/projects\/genetic-art\/assets\/genetic\/og\.webp">/);
  assert.match(html, /<link rel="manifest" href="manifest\.webmanifest">/);
  assert.match(html, /<link rel="apple-touch-icon" href="icons\/apple-touch-icon\.png">/);
  assert.match(html, /<link rel="stylesheet" href="\.\.\/_shared\/tokens\.css">/);
  assert.match(html, /<link rel="stylesheet" href="css\/app\.css">/);
  assert.match(html, /<header data-project-shell data-title="Genetic Art" data-id="genetic-art"/);
  assert.match(html, /data-back="\.\.\/\.\.\/projects\.html"/);
  assert.match(html, /data-home="\.\.\/\.\.\/index\.html"/);
  assert.match(html, /data-languages="en,it"/);
  const map = /<script type="importmap">\s*(\{[\s\S]*?\})\s*<\/script>/.exec(html);
  assert.ok(map, 'local importmap present');
  const imports = JSON.parse(map[1]).imports;
  assert.equal(imports.three, './vendor/three/three.module.js');
  assert.equal(imports['three/addons/'], './vendor/three/addons/');
  assert.ok(!html.includes('unpkg.com'));
  assert.match(html, /serviceWorker\.register\('\.\/sw\.js'\)/);
  assert.equal((html.match(/<h1\b/gi) || []).length, 1);
  assert.match(html, /<h1 id="pageTitle" data-i18n="title">/);
  for (const id of ['heroStartBtn', 'helixStage', 'stage', 'hud', 'topBar', 'dock', 'details', 'specPanel', 'specCanvas', 'drawDialog', 'drawCanvas', 'helpDialog', 'confirmDialog', 'genomeFile', 'toasts']) {
    assert.ok(html.includes(`id="${id}"`), `#${id}`);
  }
});

test('index.html: unique ids, no inline handlers, typed buttons, alt texts', () => {
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, 'duplicate ids in index.html');
  assert.ok(ids.includes('countLabel') === false || true);
  assert.equal(ids.filter((i) => i === 'countLabel').length <= 1, true, 'countLabel must be unique');
  const idSet = new Set(ids);
  for (const m of html.matchAll(/aria-(?:controls|labelledby|describedby)="([^"]+)"/g)) {
    assert.ok(idSet.has(m[1]), `aria reference to missing id ${m[1]}`);
  }
  for (const m of html.matchAll(/<button\b([^>]*)>/g)) {
    assert.match(m[1], /\btype="(?:button|submit)"/, `button without explicit type: ${m[0].slice(0, 80)}`);
  }
  assert.doesNotMatch(html, /<[a-z][^>]*\son[a-z]+\s*=/i, 'inline event handlers are not allowed');
  assert.doesNotMatch(html, /href="javascript:/i);
  for (const m of html.matchAll(/<img\b[^>]*>/g)) {
    assert.match(m[0], /\balt="/, `img without alt: ${m[0]}`);
  }
});

test('every id referenced by modules exists in index.html (or is created dynamically)', () => {
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
  const dynamic = new Set(['retrySearchBtn', 'lg-defs']);
  const refs = new Set();
  for (const file of readdirSync(join(APP, 'js')).filter((f) => f.endsWith('.js'))) {
    const src = read('js/' + file);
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
  assert.ok(exists(resolve(APP, '../../projects.html')));
  assert.ok(exists(resolve(APP, '../../index.html')));
  for (const shared of ['tokens.css', 'base.css', 'shell.css', 'shell.js']) assert.ok(exists(join(SHARED, shared)));
});

/* ------------------------------------------------------------------ CSS / no remote / vendor */

test('CSS is local-only, uses synthetic glass over WebGL and blurred glass on overlays', () => {
  for (const m of css.matchAll(/url\((['"]?)([^)]+)\)/g)) {
    const ref = m[2].trim();
    if (ref.startsWith('var(') || ref.startsWith('data:')) continue;
    const clean = ref.replace(/^['"]|['"]$/g, '').split('?')[0].split('#')[0];
    if (/^(?:https?:)?\/\//.test(clean)) assert.fail(`remote CSS url: ${ref}`);
    assert.ok(exists(resolve(APP, 'css', clean)), `missing CSS asset: ${ref}`);
  }
  assert.doesNotMatch(css, /@import\s+url\(\s*['"]?https?:/i);
  assert.doesNotMatch(css + html, /fonts\.googleapis|unpkg|jsdelivr|cdnjs|cdn\./i);
  assert.ok(css.includes('.glass {'));
  assert.ok(css.includes('.glass-blur'));
  assert.ok(css.includes('backdrop-filter'));
  assert.ok(css.includes('[data-theme="light"]'));
  assert.ok(css.includes('prefers-reduced-motion'));
  // No backdrop-filter on the general .glass rule that sits over the WebGL canvas.
  const baseGlass = /\.glass\s*\{([^}]*)\}/.exec(css);
  assert.ok(baseGlass && !/backdrop-filter/.test(baseGlass[1]), 'base .glass must stay filter-free over the canvas');
});

test('Three.js r170 and addons are vendored locally with resolvable imports', () => {
  const three = read('vendor/three/three.module.js');
  assert.match(three, /const REVISION = '170'/);
  assert.ok(three.length > 1_000_000);
  assert.ok(exists(join(APP, 'vendor/three/LICENSE-three.txt')));
  const addons = [
    'controls/OrbitControls.js', 'postprocessing/EffectComposer.js', 'postprocessing/Pass.js',
    'postprocessing/RenderPass.js', 'postprocessing/ShaderPass.js', 'postprocessing/MaskPass.js',
    'postprocessing/UnrealBloomPass.js', 'postprocessing/OutputPass.js',
    'shaders/CopyShader.js', 'shaders/LuminosityHighPassShader.js', 'shaders/OutputShader.js'
  ];
  for (const addon of addons) {
    const file = join(APP, 'vendor/three/addons', addon);
    assert.ok(exists(file), `vendor addon ${addon}`);
    const src = readFileSync(file, 'utf8');
    for (const m of src.matchAll(/from\s+['"]([^'"]+)['"]/g)) {
      const ref = m[1];
      if (ref === 'three') continue;
      assert.ok(ref.startsWith('.'), `addon ${addon} imports external ${ref}`);
      assert.ok(exists(resolve(dirname(file), ref)), `${addon}: missing relative import ${ref}`);
    }
  }
  for (const file of readdirSync(join(APP, 'js')).filter((f) => f.endsWith('.js'))) {
    const src = read('js/' + file);
    for (const m of src.matchAll(/https?:\/\/([^/'"\s`]+)/g)) {
      if (m[1] === 'www.w3.org') continue; // SVG namespace
      assert.fail(`unexpected external host in js/${file}: ${m[1]}`);
    }
    assert.ok(!src.includes('unpkg'), `no CDN in js/${file}`);
  }
});

/* ------------------------------------------------------------------ i18n */

test('EN and IT dictionaries are complete and cover every data-i18n attribute', async () => {
  const map = new Map();
  globalThis.localStorage = { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k) };
  globalThis.window = { addEventListener() {}, dispatchEvent() {} };
  const { STR } = await import('../js/config.js');
  const en = Object.keys(STR.en).sort();
  const it = Object.keys(STR.it).sort();
  assert.deepEqual(en, it);
  assert.ok(en.length >= 100, `dictionary size ${en.length}`);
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
  for (const key of ['typeOrb', 'typeAmoeba', 'eraser', 'evolve', 'compare', 'helpShortcuts', 'specNote', 'webglUnavailable', 'drawTitle']) {
    assert.ok(STR.en[key] && STR.it[key], `required key ${key}`);
  }
});

/* ------------------------------------------------------------------ Blender assets */

test('Blender pipeline: Helix Core GLB, hero, states, 24 turntable frames and 6 type tokens', () => {
  const glb = readGlb(join(APP, 'models3d/helix-core.glb'));
  assert.ok(glb.size > 200_000, 'GLB has geometry');
  const names = new Set(glb.json.nodes.map((n) => n.name));
  for (const name of ['HelixCoreRoot', 'GlassBody', 'HelixBackDisc', 'SeedOrb', 'Pedestal', 'GlassCover']) {
    assert.ok(names.has(name), `GLB node ${name}`);
  }
  assert.equal([...names].filter((n) => n.startsWith('GeneBead_')).length, 12, '12 gene beads');
  assert.equal([...names].filter((n) => n.startsWith('TraitBar_')).length, 6, '6 trait bars');
  assert.ok(glb.json.materials.length >= 15, 'materials exported');

  for (const state of ['idle', 'evolve', 'compare', 'diorama']) {
    const file = join(APP, `assets/genetic/state-${state}.webp`);
    assert.ok(exists(file), `state-${state}.webp`);
    assert.equal(isWebp(file), true);
  }
  for (const file of ['assets/genetic/hero.webp', 'assets/genetic/og.webp']) {
    assert.ok(exists(join(APP, file)), file);
    assert.equal(isWebp(join(APP, file)), true);
    assert.ok(statSync(join(APP, file)).size > 8000, `${file} non-empty`);
  }
  for (let i = 0; i < 24; i++) {
    const file = join(APP, `assets/genetic/turntable/helix-${String(i).padStart(2, '0')}.webp`);
    assert.ok(exists(file), `turntable frame ${i}`);
    assert.equal(isWebp(file), true);
  }
  for (const id of ['orb', 'stem', 'ribbon', 'ring', 'crystal', 'amoeba']) {
    const file = join(APP, `assets/genetic/types/${id}.webp`);
    assert.ok(exists(file), `type token ${id}`);
    assert.equal(isWebp(file), true);
  }
  const script = read('blender/build_helix_core.py');
  for (const token of ['helix-core.glb', 'turntable', 'state-', 'types', 'HelixCoreRoot', 'FRAME_COUNT = 24']) {
    assert.ok(script.includes(token), `Blender script contains ${token}`);
  }
  const icons = read('tools/make_icons.py');
  assert.ok(icons.includes('icon-source.png'));
  assert.ok(icons.includes('og.webp'));
});

test('PWA icons and Open Graph image have the right dimensions', () => {
  assert.deepEqual(pngSize(join(APP, 'icons/icon-192.png')), { width: 192, height: 192 });
  assert.deepEqual(pngSize(join(APP, 'icons/icon-512.png')), { width: 512, height: 512 });
  assert.deepEqual(pngSize(join(APP, 'icons/icon-maskable-512.png')), { width: 512, height: 512 });
  assert.deepEqual(pngSize(join(APP, 'icons/apple-touch-icon.png')), { width: 180, height: 180 });
  assert.deepEqual(pngSize(join(APP, 'icons/og-image.png')), { width: 1200, height: 630 });
  assert.match(read('icon.svg'), /<svg[^>]*viewBox="0 0 64 64"/);
});

/* ------------------------------------------------------------------ service worker / manifest */

test('service worker precaches shell, modules, local Three.js, Blender model, frames and tokens', async () => {
  assert.ok(sw.includes('// versioning:start') && sw.includes('// versioning:end') && sw.includes('// versioning:cleanup'));
  let captured = null;
  const handlers = {};
  const sandbox = {
    URL, console,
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
  assert.ok(handlers.install && handlers.activate && handlers.fetch);
  let waited = null;
  handlers.install({ waitUntil: (p) => { waited = p; } });
  await waited;
  assert.ok(Array.isArray(captured) && captured.length > 45);
  const set = new Set(captured);
  for (const asset of captured) {
    if (asset === './') continue;
    assert.ok(exists(resolve(APP, asset)), `precached asset missing: ${asset}`);
  }
  for (const file of readdirSync(join(APP, 'js')).filter((f) => f.endsWith('.js'))) assert.ok(set.has(`./js/${file}`), `js/${file}`);
  assert.ok(set.has('./vendor/three/three.module.js'));
  assert.ok(set.has('./vendor/three/addons/postprocessing/UnrealBloomPass.js'));
  assert.ok(set.has('./vendor/three/addons/controls/OrbitControls.js'));
  assert.ok(set.has('./models3d/helix-core.glb'));
  assert.ok(set.has('./assets/genetic/hero.webp'));
  assert.ok(set.has('./assets/genetic/og.webp'));
  for (const state of ['idle', 'evolve', 'compare', 'diorama']) assert.ok(set.has(`./assets/genetic/state-${state}.webp`));
  for (let i = 0; i < 24; i++) assert.ok(set.has(`./assets/genetic/turntable/helix-${String(i).padStart(2, '0')}.webp`));
  for (const id of ['orb', 'stem', 'ribbon', 'ring', 'crystal', 'amoeba']) assert.ok(set.has(`./assets/genetic/types/${id}.webp`));
  for (const shared of ['tokens.css', 'base.css', 'shell.css', 'shell.js']) assert.ok(set.has(`../_shared/${shared}`));
  assert.ok(sw.includes('url.origin !== self.location.origin'));
  assert.ok(sw.includes("request.method !== 'GET'"));
});

test('manifest describes the Genetic Art PWA and legacy stub stays compliant', () => {
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.name, 'Genetic Art — Liquid Glass Biolab');
  assert.equal(manifest.short_name, 'Genetic Art');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, './index.html');
  assert.equal(manifest.scope, './');
  assert.ok(manifest.description.includes('Blender') && manifest.description.includes('Three.js'));
  assert.ok(manifest.icons.some((i) => i.purpose === 'maskable' && i.src.includes('icon-maskable-512.png')));
  for (const icon of manifest.icons) assert.ok(exists(resolve(APP, icon.src)), icon.src);

  const legacy = read('legacy-genetic-art.html');
  assert.ok(legacy.includes('./legacy-genetic-art.webmanifest'));
  assert.ok(legacy.includes('./legacy-genetic-art-sw.js'));
  assert.ok(legacy.includes('./index.html'));
  assert.ok(exists(join(APP, 'legacy-genetic-art.webmanifest')));
  assert.ok(exists(join(APP, 'legacy-genetic-art-sw.js')));
  assert.match(legacy, /<h1\b/);
  assert.ok(legacy.includes('rel="canonical"'));
  assert.doesNotMatch(legacy, /\son[a-z]+\s*=/i, 'no inline handlers in legacy stub');
  const legacyManifest = JSON.parse(read('legacy-genetic-art.webmanifest'));
  for (const icon of legacyManifest.icons) assert.ok(exists(resolve(APP, icon.src)), icon.src);
  const legacySw = read('legacy-genetic-art-sw.js');
  assert.ok(legacySw.includes('legacy-genetic-art-') && !legacySw.includes("caches.keys().then((keys) => Promise.all(keys.map"));
});

/* ------------------------------------------------------------------ links, catalog, docs */

test('catalog points to index.html and matches the version source', () => {
  const projectsData = readFileSync(resolve(APP, '../../assets/js/projects-data.js'), 'utf8');
  const entryRe = /"id": "genetic-art"[\s\S]{0,900}?"href": "([^"]+)"/;
  const m = entryRe.exec(projectsData);
  assert.ok(m, 'genetic-art entry in projects-data.js');
  assert.equal(m[1], 'projects/genetic-art/index.html');
  assert.ok(projectsData.includes('Liquid Glass') || projectsData.includes('liquid glass'));
  assert.ok(projectsData.includes('Blender'));
  const catalog = JSON.parse(readFileSync(resolve(APP, '../../data/catalog.json'), 'utf8'));
  const list = Array.isArray(catalog) ? catalog : (catalog.items || Object.values(catalog));
  const items = Array.isArray(list) ? list : Object.values(list);
  const entry = items.find((x) => x && x.id === 'genetic-art');
  assert.ok(entry, 'entry in data/catalog.json');
  assert.equal(entry.url, 'projects/genetic-art/index.html');
  const version = JSON.parse(read('version.json'));
  assert.equal(entry.version, version.version);
  assert.equal(entry.pwa.manifest, 'projects/genetic-art/manifest.webmanifest');
  assert.equal(entry.pwa.serviceWorker, 'projects/genetic-art/sw.js');
  assert.ok(exists(resolve(APP, '../..', entry.url)));
});

test('README, CHANGELOG and internal links are coherent', () => {
  const readme = read('README.md');
  assert.ok(readme.includes('Blender'));
  assert.ok(readme.includes('Liquid Glass'));
  assert.ok(readme.includes('build_helix_core.py'));
  assert.ok(readme.includes('check-links.mjs'));
  for (const m of readme.matchAll(/\]\(([^)]+)\)/g)) {
    const link = m[1];
    if (/^(?:https?:|#)/.test(link)) continue;
    assert.ok(exists(resolve(APP, link.split('#')[0])), `README link missing: ${link}`);
  }
  const changelog = read('CHANGELOG.md');
  assert.ok(changelog.includes('## [Unreleased]'));
  assert.ok(changelog.includes('## [0.2.0]'));
  assert.ok(changelog.includes('Helix Core'));
  assert.ok(exists(join(APP, 'tools/check-links.mjs')));
  assert.ok(exists(join(APP, 'tools/make_icons.py')));
});

test('runtime modules wire the Liquid Glass + Blender + Three.js features', () => {
  const checks = [
    ['js/main.js', ['createStage', 'initTurntable', 'glass.enhance', 'loadSave', 'saveProfile', 'confirmReset', 'window.__genetic']],
    ['js/stage.js', ['OrbitControls', 'EffectComposer', 'UnrealBloomPass', 'OutputPass', 'showEvolution', 'showTree', 'showDiorama', 'showCompare', 'exportPNG', 'disposeObject']],
    ['js/ui.js', ['renderHero', 'renderDock', 'renderDetails', 'showSpec', 'openDraw', 'confirmReset', 'initKeyboard', 'data-act']],
    ['js/genome.js', ['randomGenome', 'crossover', 'mutate', 'featuresOf', 'fitnessOf', 'nameOf', 'encodeGenome', 'parseGenomeFile', 'strokesToGenome']],
    ['js/storage.js', ['LS_KEY', 'migrateLegacy', 'capLineage', 'sanitizeSave', 'saveProfile']],
    ['js/turntable.js', ['Turntable', 'IntersectionObserver', 'prefers-reduced-motion']],
    ['js/export.js', ['svgFromGenome', 'downloadBlob']]
  ];
  for (const [file, tokens] of checks) {
    const src = read(file);
    for (const token of tokens) assert.ok(src.includes(token), `${file} should include ${token}`);
  }
});
