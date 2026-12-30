import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, posix, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const require = createRequire(import.meta.url);
const read = (file) => readFileSync(join(APP, file), 'utf8');
const pkgVersion = JSON.parse(read('version.json'));
const version = pkgVersion.version;

const html = read('index.html');
const css = read('style.css');
const sharedCss = [
  read('../_shared/tokens.css'),
  read('../_shared/base.css'),
  read('../_shared/shell.css')
].join('\n');
const allCss = `${sharedCss}\n${css}`;

function attrs(source) {
  const out = {};
  for (const match of source.matchAll(/([A-Za-z_:][\w:.-]*)="([^"]*)"/g)) out[match[1]] = match[2];
  return out;
}

function localAsset(ref) {
  if (!ref || /^(?:[a-z]+:|\/\/|#)/i.test(ref)) return null;
  const clean = ref.split('?')[0].split('#')[0];
  return clean ? resolve(APP, clean) : null;
}

function normRel(ref) {
  return posix.normalize(String(ref).replace(/^\.\//, ''));
}

function pngSize(file) {
  const buffer = readFileSync(file);
  assert.equal(buffer.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

function assertWebp(file, minBytes = 1000) {
  const buffer = readFileSync(file);
  assert.equal(buffer.subarray(0, 4).toString('ascii'), 'RIFF', `${file} non è WebP`);
  assert.equal(buffer.subarray(8, 12).toString('ascii'), 'WEBP', `${file} non è WebP`);
  assert.ok(buffer.length >= minBytes, `${file} troppo piccolo (${buffer.length})`);
  return buffer;
}

const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]));

test('index.html: struttura, meta, accessibilità e Project Shell', () => {
  assert.match(html, /^<!doctype html>/i);
  assert.match(html, /<html lang="it" data-skin="lab">/);
  assert.match(html, /name="viewport" content="[^"]*width=device-width[^"]*viewport-fit=cover/);
  assert.doesNotMatch(html, /user-scalable=no|maximum-scale=1/i);
  assert.match(html, /<meta name="theme-color" content="#060a14">/);
  assert.match(html, /<link rel="canonical" href="https:\/\/lucagandolfi77\.github\.io\/portfolio\/projects\/due-lumi\/">/);
  assert.match(html, /<meta property="og:image" content="[^"]*assets\/blender\/og\.webp">/);
  assert.match(html, /<link rel="manifest" href="manifest\.webmanifest">/);
  assert.match(html, /<link rel="apple-touch-icon" href="icons\/apple-touch-icon\.png">/);
  assert.match(html, /<noscript>/);
  assert.match(html, /<header\s+data-project-shell/);
  assert.match(html, /data-id="due-lumi"/);
  assert.match(html, /data-heading="div"/);
  assert.match(html, /data-languages="it,en"/);
  assert.equal((html.match(/<h1\b/gi) || []).length, 1);
  assert.doesNotMatch(html, /fonts\.googleapis|fonts\.gstatic|unpkg\.com|cdnjs|top_buttons\.js/i);

  for (const [, raw] of html.matchAll(/<button\b([^>]*)>/g)) {
    assert.match(raw, /\btype="button"|type="submit"/, `button senza type: ${raw.trim()}`);
  }
  for (const [raw] of html.matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)) {
    assert.match(raw, /\brel="[^"]*noopener/, `target blank senza noopener: ${raw}`);
  }
  assert.doesNotMatch(html, /\son[a-z]+\s*=/i, 'handler inline non ammessi');
  assert.match(html, /id="titleScreen"/);
  assert.match(html, /id="gameShell"[^>]*hidden/);
  assert.match(html, /id="touch"/);
  assert.match(html, /id="menu"[^>]*hidden/);
  assert.match(html, /serviceWorker\.register\('\.\/sw\.js'\)/);
  assert.doesNotMatch(html, /\son[a-z]+\s*=/i);
});

test('index.html: id unici, riferimenti JS e ARIA validi', () => {
  const all = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(new Set(all).size, all.length, 'id duplicati');
  const refs = new Set();
  for (const file of readdirSync(join(APP, 'js'))) {
    if (!file.endsWith('.js')) continue;
    const source = read(`js/${file}`);
    for (const match of source.matchAll(/getElementById\(\s*'([\w-]+)'\s*\)/g)) refs.add(match[1]);
    for (const match of source.matchAll(/querySelector\(\s*'#([\w-]+)'\s*\)/g)) refs.add(match[1]);
  }
  const missing = [...refs].filter((id) => !ids.has(id)).sort();
  assert.deepEqual(missing, [], `id usati da JS ma assenti in HTML: ${missing.join(', ')}`);
  for (const match of html.matchAll(/aria-(?:controls|labelledby|describedby)="([^"]+)"/g)) {
    for (const ref of match[1].split(/\s+/)) {
      assert.ok(ids.has(ref), `riferimento ARIA mancante: ${ref}`);
    }
  }
});

test('asset locali: nessuna CDN e tutte le risorse esistono', () => {
  for (const [, tag, raw] of html.matchAll(/<(script|link|img)\b([^>]*)>/g)) {
    const map = attrs(raw);
    let ref = null;
    if (tag === 'script') ref = map.src;
    else if (tag === 'img') ref = map.src;
    else if (map.rel && /stylesheet|manifest|icon|apple-touch-icon|preload/.test(map.rel)) ref = map.href;
    if (!ref) continue;
    assert.ok(!/^(?:https?:)?\/\//i.test(ref), `asset remoto non ammesso: ${ref}`);
    const file = localAsset(ref);
    assert.ok(file && existsSync(file) && statSync(file).isFile(), `asset mancante: ${ref}`);
  }
  for (const font of ['fonts/inter-latin.woff2', 'fonts/cormorant-garamond-latin.woff2']) {
    assert.ok(existsSync(join(APP, font)), font);
  }
  for (const lic of ['LICENSE-three.txt', 'OFL-Inter.txt', 'OFL-Cormorant-Garamond.txt']) {
    const file = lic.includes('three') ? `vendor/${lic}` : `fonts/${lic}`;
    assert.ok(existsSync(join(APP, file)) && read(file).length > 200, file);
  }
});

test('manifest PWA, icone e Open Graph', () => {
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.id, './');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, './index.html');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.theme_color, '#060a14');
  assert.equal(manifest.background_color, '#060a14');
  assert.match(manifest.name, /I Due Lumi/);
  assert.match(manifest.description, /Due Lumi/i);
  const sizes = new Set();
  for (const icon of manifest.icons.filter((entry) => entry.type === 'image/png')) {
    const file = localAsset(icon.src);
    assert.ok(file && existsSync(file), `icona mancante: ${icon.src}`);
    const { width, height } = pngSize(file);
    assert.equal(`${width}x${height}`, icon.sizes);
    sizes.add(icon.sizes);
  }
  assert.ok(sizes.has('192x192'));
  assert.ok(sizes.has('512x512'));
  assert.ok(manifest.icons.some((icon) => icon.purpose === 'maskable' && icon.sizes === '512x512'));
  assert.ok(manifest.icons.some((icon) => icon.type === 'image/svg+xml'));
  assert.match(read('icon.svg'), /viewBox="0 0 512 512"/);
  const apple = pngSize(join(APP, 'icons/apple-touch-icon.png'));
  assert.deepEqual(apple, { width: 180, height: 180 });
  const og = pngSize(join(APP, 'icons/og-image.png'));
  assert.deepEqual(og, { width: 1200, height: 630 });
});

test('service worker: versione, cache e grafo completo dei moduli', () => {
  const sw = read('sw.js');
  assert.match(sw, /const __VERSIONED_APP_ID = "due-lumi"/);
  assert.match(sw, new RegExp(`const __VERSIONED_APP_VERSION = "${version.replace(/\./g, '\\.')}"`));
  assert.match(sw, /__VERSIONED_BUILD_ID = "__BUILD_ID__"/);
  assert.match(sw, /const __VERSIONED_CACHE_NAME = `\$\{__VERSIONED_APP_ID\}--\$\{__VERSIONED_APP_VERSION\}--\$\{__VERSIONED_BUILD_ID\}`/);
  assert.match(sw, /var CACHE = __VERSIONED_CACHE_NAME/);
  assert.match(sw, /due-lumi-legacy-v1/);
  assert.match(sw, /\/\/ versioning:cleanup/);
  assert.match(sw, /__VERSIONED_LEGACY_PREFIXES\.some/);
  for (const event of ['install', 'activate', 'fetch']) {
    assert.match(sw, new RegExp(`addEventListener\\('${event}'`));
  }
  assert.match(sw, /skipWaiting\(\)/);
  assert.match(sw, /clients\.claim\(\)/);
  assert.match(sw, /cache\.addAll\(CORE\)/);
  assert.match(sw, /response\.status === 200/);
  assert.match(sw, /CORE = \[/);

  const sandbox = { self: { addEventListener() {} }, console, URL, Response: {} };
  vm.createContext(sandbox);
  vm.runInContext(sw, sandbox);
  const core = vm.runInContext('CORE', sandbox).map((entry) => normRel(entry));
  const coreSet = new Set(core);
  assert.ok(core.length >= 75, `CORE troppo corto: ${core.length}`);

  const expected = new Set();
  for (const [, tag, raw] of html.matchAll(/<(script|link)\b([^>]*)>/g)) {
    const map = attrs(raw);
    const ref = tag === 'script' ? map.src : map.href;
    if (!ref) continue;
    if (tag === 'link' && map.rel && !/stylesheet|manifest|icon|apple-touch-icon|preload/.test(map.rel)) continue;
    expected.add(normRel(ref));
  }
  const modules = ['js/main.js'];
  const seen = new Set();
  while (modules.length) {
    const rel = modules.pop();
    if (seen.has(rel)) continue;
    seen.add(rel);
    expected.add(rel);
    const source = read(rel);
    for (const match of source.matchAll(/from\s+['"](\.\.?\/[^'"]+)['"]/g)) {
      modules.push(normRel(posix.join(posix.dirname(rel), match[1])));
    }
    for (const match of source.matchAll(/import\(\s*['"](\.\.?\/[^'"]+)['"]\s*\)/g)) {
      modules.push(normRel(posix.join(posix.dirname(rel), match[1])));
    }
  }
  for (const extra of [
    'models3d/due-lumi.glb',
    'assets/blender/hero.webp',
    'assets/blender/og.webp',
    'assets/blender/state-title.webp',
    'assets/blender/state-explore.webp',
    'assets/blender/state-battle.webp',
    'assets/blender/state-finale.webp',
    'assets/blender/detail-milo.webp',
    'assets/blender/detail-tito.webp',
    'assets/blender/detail-lantern.webp',
    'assets/blender/portrait-milo.webp',
    'assets/blender/portrait-tito.webp',
    'icons/og-image.png',
    'icons/icon-192.png',
    'icons/icon-512.png',
    'icons/icon-maskable-512.png',
    'icons/apple-touch-icon.png'
  ]) expected.add(extra);
  for (let i = 0; i < 36; i += 1) expected.add(`assets/blender/turntable/due-lumi-${String(i).padStart(2, '0')}.webp`);

  for (const asset of expected) {
    assert.ok(coreSet.has(asset), `asset mancante da SW CORE: ${asset}`);
    const file = localAsset(`./${asset}`);
    assert.ok(file && existsSync(file), `asset SW inesistente: ${asset}`);
  }
  for (const entry of core) {
    if (entry === '.' || entry === '') continue;
    const file = localAsset(entry.startsWith('.') ? entry : `./${entry}`);
    assert.ok(file && existsSync(file), `voce SW CORE inesistente: ${entry}`);
  }
});

test('CSS: copertura classi, Liquid Glass, temi, safe-area e tap target', () => {
  const classes = new Set();
  const collect = (src) => {
    for (const match of src.matchAll(/class="([^"]*)"/g)) {
      for (const token of match[1].split(/\s+/)) if (/^[A-Za-z][\w-]*$/.test(token)) classes.add(token);
    }
    for (const match of src.matchAll(/classList\.(?:add|remove|toggle)\(\s*['"]([\w-]+)['"]/g)) classes.add(match[1]);
    for (const match of src.matchAll(/className\s*=\s*['"]([^'"]+)['"]/g)) {
      for (const token of match[1].split(/\s+/)) if (/^[A-Za-z][\w-]*$/.test(token)) classes.add(token);
    }
  };
  collect(html);
  for (const file of readdirSync(join(APP, 'js'))) {
    if (file.endsWith('.js')) collect(read(`js/${file}`));
  }
  const missing = [];
  for (const cls of classes) {
    const escaped = cls.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (!new RegExp(`\\.${escaped}(?![\\w-])`).test(allCss)) missing.push(cls);
  }
  assert.deepEqual(missing.sort(), [], `classi senza CSS: ${missing.join(', ')}`);

  for (const cls of [
    'lumi-title', 'lumi-stage', 'lumi-game', 'lumi-topbar', 'lumi-workspace', 'lumi-stage-card',
    'lumi-dialogue', 'lumi-memory', 'is-found', 'lumi-menu', 'lumi-menu__box', 'lumi-tab',
    'lumi-toggle', 'lumi-lang__btn', 'lumi-confirm', 'lumi-toast', 'is-visible', 'is-pressed',
    'is-muted', 'is-open', 'has-viewer', 'is-dragging', 'lumi-touch', 'lumi-inv__item'
  ]) {
    assert.match(allCss, new RegExp(`\\.${cls.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w-])`), cls);
  }
  assert.match(css, /@font-face/);
  assert.match(css, /min-height:\s*100dvh/);
  assert.match(css, /min-height:\s*44px/);
  assert.match(css, /font-size:\s*16px/);
  assert.match(css, /env\(safe-area-inset-bottom/);
  assert.match(css, /html\[data-theme="light"\]/);
  assert.match(css, /backdrop-filter:\s*blur/);
  assert.doesNotMatch(css, /@import|https?:\/\//i);
});

test('Blender: GLB nominato, 36 frame, still, dettagli, ritratti e script', () => {
  const glb = readFileSync(join(APP, 'models3d/due-lumi.glb'));
  assert.equal(glb.subarray(0, 4).toString('ascii'), 'glTF');
  assert.equal(glb.readUInt32LE(4), 2);
  assert.equal(glb.readUInt32LE(8), glb.length);
  assert.ok(glb.length > 300000, 'GLB troppo piccolo');
  assert.ok(glb.length < 2200000, 'GLB oltre il budget');
  const jsonLen = glb.readUInt32LE(12);
  assert.equal(glb.subarray(16, 20).toString('ascii'), 'JSON');
  const model = JSON.parse(glb.subarray(20, 20 + jsonLen).toString('utf8'));
  const nodes = new Set(model.nodes.map((node) => node.name));
  for (const name of [
    'DueLumiRoot', 'DioramaBase', 'ForestFloor', 'BrassRim', 'LanternHalo', 'LanternHandle',
    'Plaque', 'PlaqueText', 'Pond', 'MiloSpirit', 'TitoSpirit', 'MiloCore', 'TitoCore',
    'MiloBody', 'TitoBody', 'MiloWingL', 'TitoWingR', 'TreeATrunk', 'TreeHTrunk',
    'MemoryOrb_0', 'MemoryOrb_5', 'MemoryOrb_11', 'Firefly_0', 'Firefly_11'
  ]) {
    assert.ok(nodes.has(name), `nodo GLB mancante: ${name}`);
  }
  assert.ok(model.nodes.length >= 80);
  const materials = new Set(model.materials.map((mat) => mat.name));
  for (const name of [
    'MiloCore', 'TitoCore', 'MiloGlass', 'TitoGlass', 'MiloWing', 'TitoWing', 'MemoryOrb',
    'Firefly', 'GlassBase', 'Brass', 'LabelInk', 'HaloGlass', 'ForestFloor', 'PondWater', 'MushroomCap'
  ]) {
    assert.ok(materials.has(name), `materiale GLB mancante: ${name}`);
  }
  assert.ok(model.materials.length >= 18);

  for (const [name, min] of [
    ['hero.webp', 20000], ['og.webp', 12000], ['state-title.webp', 10000], ['state-explore.webp', 10000],
    ['state-battle.webp', 10000], ['state-finale.webp', 10000], ['detail-milo.webp', 5000],
    ['detail-tito.webp', 5000], ['detail-lantern.webp', 5000], ['portrait-milo.webp', 5000],
    ['portrait-tito.webp', 5000]
  ]) {
    assertWebp(join(APP, 'assets/blender', name), min);
  }
  for (let i = 0; i < 36; i += 1) {
    assertWebp(join(APP, `assets/blender/turntable/due-lumi-${String(i).padStart(2, '0')}.webp`), 3000);
  }
  assert.equal(readdirSync(join(APP, 'assets/blender/turntable')).filter((f) => /^due-lumi-\d\d\.webp$/.test(f)).length, 36);

  const script = read('blender/build_due_lumi.py');
  for (const token of ['--quick', '--only', '--og-only', 'DueLumiRoot', 'MemoryOrb_', 'Firefly_', 'Spirit', "'Milo'", "'Tito'", 'export_scene.gltf', 'cwebp']) {
    assert.ok(script.includes(token), `script Blender senza ${token}`);
  }
  const viewer = read('js/viewer3d.js');
  for (const token of ['three.module.js', 'GLTFLoader', 'MemoryOrb_', 'Firefly_', 'MiloSpirit', 'TitoSpirit', 'setState', 'setActive', 'rotateBy', 'dispose']) {
    assert.ok(viewer.includes(token), `viewer senza ${token}`);
  }
  const stage = read('js/stage.js');
  for (const token of ['FRAME_COUNT = 36', 'turntable/due-lumi-', 'state-title.webp', 'prefers-reduced-motion', 'saveData', 'pointer: fine', 'onMode']) {
    assert.ok(stage.includes(token), `stage senza ${token}`);
  }
});

test('legacy: pagina vetro locale, manifest e service worker coerenti', () => {
  const legacy = read('legacy-due-lumi.html');
  assert.match(legacy, /<h1>Lanterne di Vetro<\/h1>/);
  assert.match(legacy, /<link rel="canonical"/);
  assert.match(legacy, /<meta name="description"/);
  assert.match(legacy, /\.\/legacy-due-lumi\.webmanifest/);
  assert.match(legacy, /\.\/legacy-due-lumi-sw\.js/);
  assert.match(legacy, /\.\/index\.html/);
  assert.doesNotMatch(legacy, /unpkg\.com|cdn\.|three@|onclick\s*=|onload\s*=/i);
  assert.ok(!/https?:\/\/(?!lucagandolfi77\.github\.io)/.test(legacy), 'risorsa remota nella pagina legacy');
  const manifest = JSON.parse(read('legacy-due-lumi.webmanifest'));
  assert.equal(manifest.start_url, './legacy-due-lumi.html');
  assert.equal(manifest.display, 'standalone');
  for (const icon of manifest.icons) assert.ok(existsSync(resolve(APP, icon.src)), `icona legacy mancante: ${icon.src}`);
  const sw = read('legacy-due-lumi-sw.js');
  assert.match(sw, /due-lumi-legacy-v1/);
  assert.match(sw, /indexOf\('due-lumi-legacy-'\)/);
  const served = legacy.match(/register\('\.\/legacy-due-lumi-sw\.js'/);
  assert.ok(served, 'registrazione legacy SW mancante');
});

test('versione, README e CHANGELOG allineati', () => {
  const versionJson = JSON.parse(read('version.json'));
  assert.equal(versionJson.id, 'due-lumi');
  assert.equal(versionJson.version, version);
  assert.match(version, /^0\.\d+\.\d+$/);
  const readme = read('README.md');
  assert.match(readme, /<!-- versioning:start -->/);
  assert.ok(readme.includes('`' + version + '`'));
  assert.match(readme, /Lanterne di Vetro/);
  assert.match(readme, /Blender/);
  const changelog = read('CHANGELOG.md');
  assert.ok(changelog.includes(`## [${version}]`));
  const sw = read('sw.js');
  assert.ok(sw.includes(`__VERSIONED_APP_VERSION = "${version}"`));
});
