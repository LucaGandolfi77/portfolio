import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const read = (file) => readFileSync(resolve(APP, file), 'utf8');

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
const i18n = read('js/i18n.js');
const storage = read('js/storage.js');
const vmCode = read('js/vm.js');

test('index.html: meta, Project Shell, accessibilità, vendor locali e asset', () => {
  assert.match(html, /^<!doctype html>/i);
  assert.match(html, /<html lang="it" data-skin="lab">/);
  assert.match(html, /name="viewport" content="[^"]*width=device-width[^"]*viewport-fit=cover/);
  assert.doesNotMatch(html, /user-scalable\s*=\s*no|maximum-scale\s*=\s*1/i);
  assert.match(html, /<meta name="description" content="[^"]{60,}"/);
  assert.match(html, /<link rel="canonical" href="https:\/\/lucagandolfi77\.github\.io\/portfolio\/projects\/web-linux\/">/);
  assert.match(html, /<meta property="og:image" content="[^"]+icons\/og-image\.png">/);
  assert.match(html, /<link rel="manifest" href="\.\/manifest\.webmanifest">/);
  assert.match(html, /<link rel="apple-touch-icon" href="\.\/icons\/apple-touch-icon\.png">/);
  assert.match(html, /<link rel="stylesheet" href="\.\.\/_shared\/tokens\.css">/);
  assert.match(html, /<link rel="stylesheet" href="\.\.\/_shared\/base\.css">/);
  assert.match(html, /<link rel="stylesheet" href="\.\.\/_shared\/shell\.css">/);
  assert.match(html, /<link rel="stylesheet" href="\.\/vendor\/xterm\/xterm\.min\.css">/);
  assert.match(html, /<link rel="stylesheet" href="css\/app\.css">/);
  assert.doesNotMatch(html, /fonts\.googleapis|fonts\.gstatic|cdn\.jsdelivr|unpkg\.com|cdnjs/i);
  assert.doesNotMatch(html, /top_buttons\.js/);

  assert.equal((html.match(/<h1\b/gi) || []).length, 1);
  assert.match(html, /<header\s+data-project-shell/);
  assert.match(html, /data-title="WebLinux"/);
  assert.match(html, /data-id="web-linux"/);
  assert.match(html, /data-languages="en,it"/);
  assert.match(html, /data-heading="div"/);
  assert.match(html, /serviceWorker\.register\('\.\/sw\.js'\)/);
  assert.match(html, /src="\.\/vendor\/xterm\/xterm\.min\.js"/);
  assert.match(html, /src="\.\/vendor\/xterm\/addon-fit\.min\.js"/);
  assert.match(html, /src="\.\/vendor\/v86\/libv86\.js"/);
  assert.match(html, /type="module" src="js\/app\.js"/);

  for (const [, raw] of html.matchAll(/<button\b([^>]*)>/g)) {
    assert.match(raw, /\btype="(?:button|submit)"/, `bottone senza type: ${raw.trim()}`);
  }
  assert.doesNotMatch(html, /\son[a-z]+\s*=/i, 'handler inline non ammessi');

  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(new Set(ids).size, ids.length, 'id duplicati');
  const idSet = new Set(ids);
  for (const match of html.matchAll(/aria-(?:controls|labelledby|describedby)="([^"]+)"/g)) {
    assert.ok(idSet.has(match[1]), `ARIA verso id inesistente: ${match[1]}`);
  }
  for (const match of html.matchAll(/<use href="#([\w-]+)"/g)) {
    assert.ok(idSet.has(match[1]), `simbolo SVG mancante: ${match[1]}`);
  }
  const used = new Set();
  for (const match of app.matchAll(/\$\('([\w-]+)'\)/g)) used.add(match[1]);
  const missing = [...used].filter((id) => !idSet.has(id));
  assert.deepEqual(missing, [], `id usati da app.js ma assenti: ${missing.join(', ')}`);
  for (const id of ['bootView', 'runView', 'profileGrid', 'ramRange', 'networkToggle', 'customFields', 'customUrl', 'customFileInput', 'customDevice', 'customDisplay', 'bootBtn', 'loader', 'infoModal', 'softkeys', 'terminal', 'vgaScreen', 'screen-text', 'screen-canvas']) {
    assert.ok(idSet.has(id), `id mancante: ${id}`);
  }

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

test('manifest, icone PWA, Open Graph e vendor locali', () => {
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, './index.html');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.theme_color, '#070a1f');
  assert.equal(manifest.background_color, '#070a1f');
  assert.match(manifest.description, /kernel|Linux/i);
  const sizes = new Set();
  for (const icon of manifest.icons) {
    assert.match(icon.src, /^icons\//);
    const file = asset(icon.src);
    assert.ok(file && existsSync(file), `icona mancante: ${icon.src}`);
    const { width, height } = pngSize(file);
    sizes.add(`${width}x${height}`);
    assert.equal(icon.sizes, `${width}x${height}`);
  }
  assert.ok(sizes.has('192x192'));
  assert.ok(sizes.has('512x512'));
  assert.equal(manifest.icons.filter((icon) => icon.purpose === 'maskable').length, 1);
  assert.deepEqual(pngSize(resolve(APP, 'icons/apple-touch-icon.png')), { width: 180, height: 180 });
  assert.deepEqual(pngSize(resolve(APP, 'icons/og-image.png')), { width: 1200, height: 630 });
  assert.match(read('icon.svg'), /<svg[\s>]/);
  assert.match(read('tools/make_icons.py'), /def draw_terminal_badge/);

  for (const file of [
    'vendor/xterm/xterm.min.js',
    'vendor/xterm/xterm.min.css',
    'vendor/xterm/addon-fit.min.js',
    'vendor/xterm/LICENSE',
    'vendor/xterm/addon-fit.LICENSE',
    'vendor/v86/libv86.js',
    'vendor/v86/v86.wasm',
    'vendor/v86/seabios.bin',
    'vendor/v86/vgabios.bin',
    'vendor/v86/LICENSE',
    'vendor/NOTICE.md',
    'images/buildroot6.bin',
    'images/linux4.iso',
    'images/kolibri.img',
    'images/freedos722.img'
  ]) {
    const filePath = resolve(APP, file);
    assert.ok(existsSync(filePath) && statSync(filePath).size > 100, `vendored mancante: ${file}`);
  }
  assert.match(read('vendor/NOTICE.md'), /xterm\.js/);
  assert.match(read('vendor/NOTICE.md'), /v86/);
  assert.match(read('vendor/NOTICE.md'), /FreeDOS/);
});

test('service worker: versioning, precache completo e network-first', () => {
  assert.match(sw, /__VERSIONED_APP_ID = "web-linux"/);
  assert.match(sw, /__VERSIONED_CACHE_NAME/);
  assert.match(sw, /versioning:cleanup/);
  assert.match(sw, /new URL\('\.\/', self\.location\.href\)/);
  for (const item of [
    './index.html',
    './css/app.css',
    './js/app.js',
    './js/i18n.js',
    './js/profiles.js',
    './js/storage.js',
    './js/vm.js',
    './js/glass.js',
    './vendor/xterm/xterm.min.js',
    './vendor/xterm/xterm.min.css',
    './vendor/xterm/addon-fit.min.js',
    './vendor/v86/libv86.js',
    './vendor/v86/v86.wasm',
    './vendor/v86/seabios.bin',
    './vendor/v86/vgabios.bin',
    './manifest.webmanifest',
    './icon.svg',
    './icons/icon-192.png',
    './icons/icon-512.png',
    './icons/icon-maskable-512.png',
    './icons/apple-touch-icon.png',
    './icons/og-image.png',
    './images/buildroot6.bin',
    './images/linux4.iso',
    './images/kolibri.img',
    './images/freedos722.img',
    '../_shared/tokens.css',
    '../_shared/base.css',
    '../_shared/shell.css',
    '../_shared/shell.js'
  ]) {
    assert.ok(sw.includes(item), `precache mancante: ${item}`);
  }
  assert.match(sw, /fetch\(req\)/);
  assert.match(sw, /cache\.addAll\(/);
  assert.match(sw, /caches\.match\(req\)/);
  assert.match(sw, /Response\.error\(\)/);
});

test('CSS liquid glass: temi, boot chooser, terminale, dock, responsive e a11y', () => {
  assert.match(css, /--wl-glass-bg/);
  assert.match(css, /backdrop-filter:\s*blur/);
  assert.match(css, /html\[data-theme="light"\]/);
  assert.match(css, /\.glass::before/);
  assert.match(css, /\.glass::after/);
  assert.match(css, /\.wl-ambient__blob/);
  assert.match(css, /--wl-cyan/);
  assert.match(css, /--wl-gold/);
  assert.match(css, /\.wl-kernel\[aria-checked="true"\]/);
  assert.match(css, /\.wl-kernel__features/);
  assert.match(css, /\.wl-screen/);
  assert.match(css, /\.wl-terminal/);
  assert.match(css, /\.wl-vga/);
  assert.match(css, /\.wl-keys/);
  assert.match(css, /\.wl-loader/);
  assert.match(css, /\.wl-modal/);
  assert.match(css, /\.wl-toast/);
  assert.match(css, /@media \(max-width: 980px\)/);
  assert.match(css, /@media \(max-width: 760px\)/);
  assert.match(css, /@media \(max-width: 620px\)/);
  assert.match(css, /@media \(max-width: 430px\)/);
  assert.match(css, /pointer: coarse/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /min-height:\s*44px/);
  assert.match(css, /font-size:\s*16px/);
  assert.match(css, /touch-action:\s*manipulation/);
  for (const [file, source] of [['index.html', html], ['css/app.css', css], ['js/app.js', app], ['js/i18n.js', i18n], ['sw.js', sw]]) {
    assert.doesNotMatch(source, /fonts\.googleapis|fonts\.gstatic|cdn\.jsdelivr|unpkg\.com|cdnjs/i, `CDN in ${file}`);
  }
  assert.doesNotMatch(css, /url\(\s*["']?https?:/i, 'nessuna risorsa remota in CSS');
});

test('app.js: moduli collegati, rendering sicuro e nessun innerHTML', () => {
  assert.match(app, /from '\.\/glass\.js'/);
  assert.match(app, /from '\.\/i18n\.js'/);
  assert.match(app, /from '\.\/profiles\.js'/);
  assert.match(app, /from '\.\/storage\.js'/);
  assert.match(app, /from '\.\/vm\.js'/);
  assert.match(app, /initGlass\(/);
  assert.match(app, /loadProfileImage\(/);
  assert.match(app, /new WebLinuxVM\(/);
  assert.match(app, /addEventListener\('project:langchange'/);
  assert.match(app, /window\.__webLinux\s*=/);
  for (const [file, source] of [['app.js', app], ['i18n.js', i18n], ['profiles.js', read('js/profiles.js')], ['storage.js', storage], ['vm.js', vmCode]]) {
    assert.doesNotMatch(source, /innerHTML|insertAdjacentHTML|outerHTML|document\.write/, `innerHTML in ${file}`);
    assert.doesNotMatch(source, /eval\(|new Function\(/, `eval in ${file}`);
  }
  assert.match(vmCode, /serial0-output-byte/);
  assert.match(vmCode, /screen-put-char/);
  assert.match(vmCode, /keyboard_send_text/);
  assert.match(vmCode, /destroy\?\.\(\)|destroy\(/);
  assert.match(storage, /crypto\.subtle\.digest\('SHA-256'/);
  assert.match(storage, /MAX_CUSTOM_BYTES/);
});

test('versione: manifest version.json allineato alla release', () => {
  const version = JSON.parse(read('version.json'));
  assert.equal(version.id, 'web-linux');
  assert.equal(version.name, 'WebLinux');
  assert.equal(version.version, '0.2.0');
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.name, 'WebLinux — Linux x86 nel browser');
});
