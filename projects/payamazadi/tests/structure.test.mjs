import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const read = file => readFileSync(resolve(APP, file), 'utf8');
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
const css = read('css/app.css');
const sw = read('sw.js');

test('index.html: meta, Project Shell, accessibilità, asset locali e niente inline handler', () => {
  assert.match(html, /^<!doctype html>/i);
  assert.match(html, /<html lang="en" data-skin="lab" dir="ltr">/);
  assert.match(html, /name="viewport" content="[^"]*width=device-width[^"]*viewport-fit=cover/);
  assert.match(html, /<meta name="description" content="[^"]{60,}"/);
  assert.match(html, /<link rel="canonical" href="https:\/\/lucagandolfi77\.github\.io\/portfolio\/projects\/payamazadi\/">/);
  assert.match(html, /<meta property="og:image" content="[^"]+assets\/payam\/og\.webp">/);
  assert.match(html, /<link rel="manifest" href="manifest\.webmanifest">/);
  assert.match(html, /<link rel="apple-touch-icon" href="icons\/apple-touch-icon\.png">/);
  assert.match(html, /<link rel="stylesheet" href="\.\.\/_shared\/tokens\.css">/);
  assert.match(html, /<link rel="stylesheet" href="\.\.\/_shared\/shell\.css">/);

  assert.equal((html.match(/<h1\b/gi) || []).length, 1);
  assert.match(html, /<header\s+data-project-shell/);
  assert.match(html, /data-id="payamazadi-mesh-p2p"/);
  assert.match(html, /data-languages="en,it,fa"/);
  assert.match(html, /data-heading="div"/);
  assert.match(html, /serviceWorker\.register\('\.\/sw\.js'\)/);
  assert.match(html, /id="iranianToggle"/);
  assert.match(html, /id="rtcPanel"/);
  assert.match(html, /id="roomPanel"/);
  assert.match(html, /id="e2eeModal"/);
  assert.match(html, /id="settingsModal"/);

  for (const [, raw] of html.matchAll(/<button\b([^>]*)>/g)) {
    assert.match(raw, /\btype="button"|type="submit"/, `bottone senza type: ${raw.trim()}`);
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
  assert.equal(manifest.theme_color, '#071326');
  assert.match(manifest.description, /peer-to-peer/i);
  const sizes = new Set();
  for (const icon of manifest.icons) {
    const file = asset(icon.src);
    assert.ok(file && existsSync(file), `icona mancante: ${icon.src}`);
    const { width, height } = pngSize(file);
    sizes.add(`${width}x${height}`);
    assert.equal(icon.sizes, `${width}x${height}`);
  }
  assert.ok(sizes.has('192x192'));
  assert.ok(sizes.has('512x512'));
  assert.equal(manifest.icons.filter(i => i.purpose === 'maskable').length, 1);
  assert.deepEqual(pngSize(resolve(APP, 'icons/apple-touch-icon.png')), { width: 180, height: 180 });
  assert.deepEqual(pngSize(resolve(APP, 'icons/og-image.png')), { width: 1200, height: 630 });
  assert.match(read('icon.svg'), /<svg[\s>]/);
});

test('asset Blender: GLB Shamseh, 24 frame turntable, 4 still, hero, OG e girih', () => {
  const glb = readFileSync(resolve(APP, 'models3d/payamazadi.glb'));
  assert.equal(glb.subarray(0, 4).toString('ascii'), 'glTF');
  assert.ok(glb.length > 150000);
  for (const name of ['hero.webp', 'og.webp', 'state-idle.webp', 'state-seeking.webp', 'state-connected.webp', 'state-error.webp']) {
    const file = resolve(APP, 'assets/payam', name);
    assert.ok(existsSync(file), `asset mancante: ${name}`);
    const buf = readFileSync(file);
    assert.equal(buf.subarray(0, 4).toString('ascii'), 'RIFF');
    assert.equal(buf.subarray(8, 12).toString('ascii'), 'WEBP');
    assert.ok(buf.length > 3000);
  }
  for (let i = 0; i < 24; i++) {
    const file = resolve(APP, `assets/payam/turntable/payam-${String(i).padStart(2, '0')}.webp`);
    assert.ok(existsSync(file), `frame mancante: ${i}`);
    const buf = readFileSync(file);
    assert.equal(buf.subarray(0, 4).toString('ascii'), 'RIFF');
    assert.equal(buf.subarray(8, 12).toString('ascii'), 'WEBP');
    assert.ok(buf.length > 1000);
  }
  assert.match(read('assets/payam/girih.svg'), /<svg[\s>]/);
  const script = read('blender/build_payamazadi.py');
  assert.match(script, /CYCLES/);
  assert.match(script, /export_scene\.gltf/);
  assert.match(script, /payamazadi\.glb/);
  assert.match(script, /--quick/);
  assert.match(script, /PayamRoot/);
  assert.ok(existsSync(resolve(APP, 'tools/make_icons.py')));
});

test('service worker: versioning, precache shell+Blender e network-first', () => {
  assert.match(sw, /__VERSIONED_APP_ID = "payamazadi-mesh-p2p"/);
  assert.match(sw, /__VERSIONED_CACHE_NAME/);
  assert.match(sw, /versioning:cleanup/);
  for (const item of [
    "./index.html",
    "./css/app.css",
    "./js/app.js",
    "./js/config.js",
    "./js/crypto.js",
    "./js/network.js",
    "./js/storage.js",
    "./js/transport-rtc.js",
    "./js/transport-peer.js",
    "./js/transport-broadcast.js",
    "../_shared/tokens.css",
    "../_shared/shell.js",
    "./models3d/payamazadi.glb",
    "./assets/payam/girih.svg",
    "./assets/payam/state-idle.webp",
    "./assets/payam/state-seeking.webp",
    "./assets/payam/state-connected.webp",
    "./assets/payam/state-error.webp",
    "./assets/payam/turntable/payam-",
    "./vendor/peerjs.min.js",
    "./vendor/qrcode-generator.js",
    "./vendor/jsQR.js"
  ]) {
    assert.ok(sw.includes(item), `precache mancante: ${item}`);
  }
  assert.match(sw, /fetch\(req\)/);
  assert.match(sw, /cache\.addAll\(ASSETS\)/);
  assert.match(sw, /caches\.match\('\.\/index\.html'\)/);
  for (const file of ['peerjs.min.js', 'qrcode-generator.js', 'jsQR.js', 'NOTICE.md']) {
    assert.ok(existsSync(resolve(APP, 'vendor', file)), `vendor mancante: ${file}`);
  }
});

test('architettura moduli: import locali, niente simulazioni finte, XSS-safe', () => {
  for (const file of ['config.js', 'crypto.js', 'i18n.js', 'glass.js', 'stage.js', 'qr.js', 'protocol.js', 'router.js', 'sync.js', 'storage.js', 'link.js', 'transport-broadcast.js', 'transport-rtc.js', 'transport-peer.js', 'network.js', 'app.js']) {
    assert.ok(existsSync(resolve(APP, 'js', file)), `modulo mancante: ${file}`);
    assert.ok(statSync(resolve(APP, 'js', file)).size > 200, `modulo vuoto: ${file}`);
    assert.ok(sw.includes(`./js/${file}`), `modulo non in precache: ${file}`);
  }
  assert.doesNotMatch(app, /simulateWebRTCPeer|WebRTC Peer Demo|Echo:/);
  assert.doesNotMatch(html, /requestDevice|acceptAllDevices/);
  assert.doesNotMatch(app, /bubble\.innerHTML|innerHTML\s*=\s*[^\s'"`]/);
  assert.match(app, /textContent = msg\.locked \? t\('lockedMessage'\) : \(msg\.text \|\| ''\)/);
  assert.match(app, /validateEnvelope/);
  assert.match(app, /verifyText/);
  assert.match(app, /encryptJson/);
  assert.match(app, /decryptJson/);
  assert.match(app, /persistMessage/);
  assert.doesNotMatch(app, /unpkg\.com|cdn\.jsdelivr|cdnjs/i);
});

test('CSS liquid glass, modalità iraniana, RTL, responsive e reduced-motion', () => {
  assert.match(css, /--pa-turquoise/);
  assert.match(css, /--pa-saffron/);
  assert.match(css, /\.pa\[data-mode="classic"\]/);
  assert.match(css, /\.pa-ambient__girih/);
  assert.match(css, /\.glass::before/);
  assert.match(css, /backdrop-filter:\s*blur/);
  assert.match(css, /html\[data-theme="light"\]/);
  assert.match(css, /html\[dir="rtl"\]/);
  assert.match(css, /html\[lang="fa"\]/);
  assert.match(css, /@media \(max-width: 980px\)/);
  assert.match(css, /@media \(max-width: 760px\)/);
  assert.match(css, /pointer: coarse/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /min-height:\s*44px/);
  assert.match(css, /font-size:\s*16px/);
  assert.match(css, /\.pa-workspace\[data-mobile-view="chat"\]/);
  for (const [file, source] of [['index.html', html], ['style.css', css], ['js/app.js', app], ['js/i18n.js', read('js/i18n.js')], ['sw.js', sw]]) {
    assert.doesNotMatch(source, /unpkg\.com|cdn\.jsdelivr|fonts\.googleapis|cdnjs/i, `CDN in ${file}`);
  }
});

test('versione e documentazione', () => {
  const version = JSON.parse(read('version.json'));
  assert.equal(version.id, 'payamazadi-mesh-p2p');
  assert.match(read('README.md'), /Blender/);
  assert.match(read('README.md'), /WebRTC/);
  assert.match(read('README.md'), /Persian|iranian|iraniano/i);
  assert.match(read('CHANGELOG.md'), /## \[0\.2\.0\]/);
});
