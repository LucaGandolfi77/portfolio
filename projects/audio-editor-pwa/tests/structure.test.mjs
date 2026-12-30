import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const read = (file) => readFileSync(resolve(APP, file), 'utf8');
const APP_DIR = resolve(APP, '..');

function asset(ref) {
  if (!ref || /^(?:[a-z]+:|\/\/|#|data:)/i.test(ref)) return null;
  const clean = ref.split('?')[0].split('#')[0];
  return resolve(APP, clean);
}

function pngSize(file) {
  const buffer = readFileSync(file);
  assert.equal(buffer.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', `non è un PNG: ${file}`);
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

const html = read('index.html');
const app = read('js/app.js');
const css = read('style.css');
const sw = read('sw.js');

test('index.html: meta, Project Shell, accessibilità e asset locali', () => {
  assert.match(html, /^<!doctype html>/i);
  assert.match(html, /<html lang="en" data-skin="lab">/);
  assert.match(html, /name="viewport" content="[^"]*width=device-width[^"]*viewport-fit=cover/);
  assert.match(html, /<meta name="description" content="[^"]{40,}"/);
  assert.match(html, /<link rel="canonical" href="https:\/\/lucagandolfi77\.github\.io\/portfolio\/projects\/audio-editor-pwa\/">/);
  assert.match(html, /<meta property="og:image" content="[^"]+assets\/audio\/og\.webp">/);
  assert.match(html, /<link rel="manifest" href="manifest\.webmanifest">/);
  assert.match(html, /<link rel="apple-touch-icon" href="icons\/apple-touch-icon\.png">/);
  assert.match(html, /<link rel="stylesheet" href="\.\.\/_shared\/tokens\.css">/);
  assert.match(html, /<link rel="stylesheet" href="\.\.\/_shared\/shell\.css">/);

  assert.equal((html.match(/<h1\b/gi) || []).length, 1);
  assert.match(html, /<header\s+data-project-shell/);
  assert.match(html, /data-id="audio-editor-pwa"/);
  assert.match(html, /data-languages="en,it"/);
  assert.match(html, /data-heading="div"/);
  assert.match(html, /serviceWorker\.register\('\.\/sw\.js'\)/);
  assert.match(html, /id="emptyStage"/);
  assert.match(html, /id="stageModel"/);
  assert.match(html, /id="stageFrame"/);
  assert.match(html, /id="emptyDemoBtn"/);
  assert.match(html, /data-i18n="demoMix"/);
  assert.match(html, /id="deckModel"/);
  assert.match(html, /id="exportDialog"[^>]*role="dialog"[^>]*aria-modal="true"/);

  for (const [, raw] of html.matchAll(/<button\b([^>]*)>/g)) {
    assert.match(raw, /\btype="button"/, `bottone senza type: ${raw.trim()}`);
  }
  assert.doesNotMatch(html, /\son[a-z]+\s*=/i, 'handler inline non ammessi');

  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  assert.equal(new Set(ids).size, ids.length, 'id duplicati');
  const idSet = new Set(ids);
  for (const m of html.matchAll(/aria-(?:controls|labelledby|describedby)="([^"]+)"/g)) {
    assert.ok(idSet.has(m[1]), `ARIA verso id inesistente: ${m[1]}`);
  }
  const refs = new Set();
  for (const m of app.matchAll(/\$\('#([\w-]+)'\)/g)) refs.add(m[1]);
  for (const m of app.matchAll(/getElementById\('([\w-]+)'\)/g)) refs.add(m[1]);
  const missing = [...refs].filter(id => !idSet.has(id));
  assert.deepEqual(missing, [], `id usati da app.js ma assenti: ${missing.join(', ')}`);

  for (const [, tag, raw] of html.matchAll(/<(script|link)\b([^>]*)>/g)) {
    const src = /\bsrc="([^"]+)"/.exec(raw);
    const href = /\bhref="([^"]+)"/.exec(raw);
    if (tag === 'link' && !href) continue;
    const ref = tag === 'script' ? src && src[1] : href && href[1];
    if (!ref) continue;
    if (tag === 'link' && /\brel="(?:canonical|alternate)"/.test(raw)) continue;
    const file = asset(ref);
    assert.ok(file, `asset remoto non consentito: ${ref}`);
    assert.ok(existsSync(file) && statSync(file).isFile(), `asset mancante: ${ref}`);
  }
});

test('manifest, icone PWA e Open Graph', () => {
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, './index.html');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.theme_color, '#05141d');
  assert.match(manifest.description, /audio/i);
  assert.match(manifest.name, /Prism Studio/);
  const sizes = new Set();
  for (const icon of manifest.icons) {
    const file = asset(icon.src);
    assert.ok(file && existsSync(file), `icona mancante: ${icon.src}`);
    const { width, height } = pngSize(file);
    sizes.add(`${width}x${height}`);
    assert.equal(icon.sizes, `${width}x${height}`);
    if (icon.purpose === 'maskable') assert.equal(manifest.icons.filter(i => i.purpose === 'maskable').length, 1);
  }
  assert.ok(sizes.has('192x192'));
  assert.ok(sizes.has('512x512'));
  const apple = pngSize(resolve(APP, 'icons/apple-touch-icon.png'));
  assert.deepEqual(apple, { width: 180, height: 180 });
  const ogImage = pngSize(resolve(APP, 'icons/og-image.png'));
  assert.deepEqual(ogImage, { width: 1200, height: 630 });
  assert.match(read('icon.svg'), /<svg[\s>]/);
});

test('asset Blender: GLB nominato, 36 frame turntable, 4 still, dettagli, hero e OG', () => {
  const glb = readFileSync(resolve(APP, 'models3d/audio-prism.glb'));
  assert.equal(glb.subarray(0, 4).toString('ascii'), 'glTF');
  assert.ok(glb.length > 100000, 'GLB troppo piccolo');
  assert.ok(glb.length < 2000000, 'GLB oltre il budget di 2 MB');
  const jsonLen = glb.readUInt32LE(12);
  const model = JSON.parse(glb.subarray(20, 20 + jsonLen).toString('utf8'));
  const nodeNames = new Set(model.nodes.map(n => n.name));
  for (const name of ['AudioPrismRoot', 'EQ_Bar_00', 'EQ_Bar_35', 'PlayheadBeam', 'PlayheadMarker', 'MasterKnob', 'FaderKnob_A', 'Meter_L_00', 'TrackCardA']) {
    assert.ok(nodeNames.has(name), `nodo GLB mancante: ${name}`);
  }
  const mats = new Set(model.materials.map(m => m.name));
  for (const name of ['BarCyan', 'BarMint', 'BarAmber', 'BarCoral', 'GlassDeck', 'PrismCore', 'KnobRing']) {
    assert.ok(mats.has(name), `materiale GLB mancante: ${name}`);
  }
  for (const name of ['hero.webp', 'og.webp', 'state-idle.webp', 'state-playing.webp', 'state-rendering.webp', 'state-error.webp', 'detail-wave.webp', 'detail-knob.webp', 'detail-meter.webp']) {
    const file = resolve(APP, 'assets/audio', name);
    assert.ok(existsSync(file), `asset mancante: ${name}`);
    const buf = readFileSync(file);
    assert.equal(buf.subarray(0, 4).toString('ascii'), 'RIFF', `${name} non è WebP`);
    assert.equal(buf.subarray(8, 12).toString('ascii'), 'WEBP', `${name} non è WebP`);
    assert.ok(buf.length > 2000, `${name} troppo piccolo`);
  }
  for (let i = 0; i < 36; i++) {
    const file = resolve(APP, `assets/audio/turntable/audio-prism-${String(i).padStart(2, '0')}.webp`);
    assert.ok(existsSync(file), `frame mancante: ${i}`);
    const buf = readFileSync(file);
    assert.equal(buf.subarray(0, 4).toString('ascii'), 'RIFF');
    assert.equal(buf.subarray(8, 12).toString('ascii'), 'WEBP');
    assert.ok(buf.length > 1000);
  }
  const script = read('blender/build_audio_prism.py');
  assert.match(script, /CYCLES/);
  assert.match(script, /export_scene\.gltf/);
  assert.match(script, /audio-prism\.glb/);
  assert.match(script, /--quick/);
  assert.match(script, /--only/);
  assert.match(script, /AudioPrismRoot/);
  assert.match(script, /EQ_Bar_/);
  assert.match(script, /PlayheadBeam/);
  assert.ok(existsSync(resolve(APP, 'tools/make_icons.py')));
});

test('service worker: versioning, precache shell+Blender e network-first', () => {
  assert.match(sw, /__VERSIONED_APP_ID = "audio-editor-pwa"/);
  assert.match(sw, /__VERSIONED_CACHE_NAME/);
  assert.match(sw, /versioning:cleanup/);
  for (const item of [
    "./index.html",
    "./style.css",
    "./js/app.js",
    "./js/i18n.js",
    "./js/glass.js",
    "./js/stage.js",
    "./js/viewer3d.js",
    "./js/demo.js",
    "./fonts/inter-latin.woff2",
    "./vendor/three.module.js",
    "./vendor/three-addons/GLTFLoader.js",
    "./vendor/three-addons/BufferGeometryUtils.js",
    "../_shared/tokens.css",
    "../_shared/shell.js",
    "./models3d/audio-prism.glb",
    "./assets/audio/state-idle.webp",
    "./assets/audio/state-playing.webp",
    "./assets/audio/state-rendering.webp",
    "./assets/audio/state-error.webp",
    "./assets/audio/detail-wave.webp",
    "./assets/audio/detail-knob.webp",
    "./assets/audio/detail-meter.webp",
    "./assets/audio/turntable/audio-prism-",
    "./vendor/lame.min.js",
    "./vendor/soundtouch.min.js"
  ]) {
    assert.ok(sw.includes(item), `precache mancante: ${item}`);
  }
  assert.match(sw, /fetch\(req\)/);
  assert.match(sw, /cache\.addAll\(ASSETS\)/);
  assert.match(sw, /caches\.match\('\.\/index\.html'\)/);
});

test('legacy entry: requisiti audit e nessun CDN', () => {
  const legacy = read('legacy-audio-editor-pwa.html');
  assert.match(legacy, /<meta name="description"/);
  assert.match(legacy, /<link rel="canonical"/);
  assert.match(legacy, /<h1[\s>]/);
  assert.doesNotMatch(legacy, /\son[a-z]+\s*=/i);
  assert.doesNotMatch(legacy, /unpkg\.com|cdn\.jsdelivr|three@/i);
  assert.match(legacy, /href="\.\/index\.html"/);
  assert.match(legacy, /<img[^>]+assets\/audio\/state-idle\.webp/);
});

test('CSS liquid glass, responsive, accessibilità e nessun CDN', () => {
  assert.match(css, /--ae-glass-bg/);
  assert.match(css, /backdrop-filter:\s*blur/);
  assert.match(css, /html\[data-theme="light"\]/);
  assert.match(css, /\.glass::before/);
  assert.match(css, /@media \(max-width: 980px\)/);
  assert.match(css, /@media \(max-width: 760px\)/);
  assert.match(css, /pointer: coarse/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /@font-face/);
  assert.match(css, /\.ae-viewer-canvas/);
  assert.match(css, /--ae-mint/);
  assert.match(css, /min-height:\s*44px/);
  assert.match(css, /touch-action:\s*none/);
  assert.match(css, /font-size:\s*16px/);
  assert.match(css, /\.clip\.selected/);
  assert.match(css, /\.ae-playhead/);
  assert.match(css, /\.ae-deck__eq/);
  assert.match(css, /\.ae-stage__badge/);
  assert.match(css, /\.ae-desk/);
  for (const [file, source] of [['index.html', html], ['style.css', css], ['js/app.js', app], ['js/i18n.js', read('js/i18n.js')], ['sw.js', sw]]) {
    assert.doesNotMatch(source, /unpkg\.com|cdn\.jsdelivr|fonts\.googleapis|cdnjs/i, `CDN in ${file}`);
  }
});

test('Blender stage e app: moduli collegati e patch regressioni', () => {
  const stage = read('js/stage.js');
  assert.match(stage, /audio-prism-/);
  assert.match(stage, /state-idle\.webp/);
  assert.match(stage, /createStage/);
  assert.match(stage, /FRAME_COUNT = 36/);
  assert.match(stage, /viewer3d\.js/);
  const viewer = read('js/viewer3d.js');
  assert.match(viewer, /GLTFLoader/);
  assert.match(viewer, /three\.module\.js/);
  assert.match(viewer, /setEnergy/);
  const demo = read('js/demo.js');
  assert.match(demo, /createDemoMix/);
  assert.match(app, /loadDemo/);
  assert.match(app, /createDemoMix/);
  const audio = read('audio.js');
  assert.match(audio, /createAnalyser/);
  assert.match(audio, /processedBuffer/);
  assert.match(audio, /anySolo/);
  assert.match(audio, /isProcessed/);
  assert.match(app, /eventTime/);
  assert.match(app, /clientX - rect\.left/);
  assert.doesNotMatch(app, /clientX - rect\.left \+ el\.timelineScroll\.scrollLeft/);
  assert.match(app, /Project\.normalizeProject/);
  assert.match(app, /encodeMp3Async/);
  assert.match(app, /undoStack/);
});
