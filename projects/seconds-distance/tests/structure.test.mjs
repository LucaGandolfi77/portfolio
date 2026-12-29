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
const logic = read('js/time-logic.js');

test('index.html: meta, Project Shell, accessibilità e asset locali', () => {
  assert.match(html, /^<!doctype html>/i);
  assert.match(html, /<html lang="en" data-skin="lab">/);
  assert.match(html, /name="viewport" content="[^"]*width=device-width[^"]*viewport-fit=cover/);
  assert.doesNotMatch(html, /user-scalable\s*=\s*no|maximum-scale\s*=\s*1/i);
  assert.match(html, /<meta name="description" content="[^"]{60,}"/);
  assert.match(html, /<link rel="canonical" href="https:\/\/lucagandolfi77\.github\.io\/portfolio\/projects\/seconds-distance\/">/);
  assert.match(html, /<meta property="og:image" content="[^"]+icons\/og-image\.png">/);
  assert.match(html, /<link rel="manifest" href="\.\/manifest\.webmanifest">/);
  assert.match(html, /<link rel="apple-touch-icon" href="\.\/icons\/apple-touch-icon\.png">/);
  assert.match(html, /<link rel="stylesheet" href="\.\.\/_shared\/tokens\.css">/);
  assert.match(html, /<link rel="stylesheet" href="\.\.\/_shared\/base\.css">/);
  assert.match(html, /<link rel="stylesheet" href="\.\.\/_shared\/shell\.css">/);
  assert.match(html, /<link rel="stylesheet" href="css\/app\.css">/);
  assert.doesNotMatch(html, /fonts\.googleapis|fonts\.gstatic|cdn\.jsdelivr|unpkg\.com/i);
  assert.doesNotMatch(html, /top_buttons\.js/, 'il vecchio header iniettato è stato rimosso');

  assert.equal((html.match(/<h1\b/gi) || []).length, 1);
  assert.match(html, /<header\s+data-project-shell/);
  assert.match(html, /data-title="Seconds Distance"/);
  assert.match(html, /data-id="seconds-distance"/);
  assert.match(html, /data-languages="en,it"/);
  assert.match(html, /data-heading="div"/);
  assert.match(html, /serviceWorker\.register\('\.\/sw\.js'\)/);

  for (const id of ['app', 'signTxt', 'bigVal', 'unitTxt', 'equivTxt', 'unitSeg', 'liveBtn', 'whenTxt', 'startDt', 'endDt', 'swapBtn', 'brkRows', 'planetRows', 'planetNote', 'funRows', 'toast', 'toastMsg']) {
    assert.match(html, new RegExp(`id="${id}"`), `id mancante in HTML: ${id}`);
  }
  for (const unit of ['seconds', 'minutes', 'hours', 'days', 'weeks']) {
    assert.match(html, new RegExp(`data-unit="${unit}"`));
  }
  for (const key of ['-1h', '-1d', '-1w', '-1y', '-10y']) {
    assert.match(html, new RegExp(`data-start="${key}"`));
  }
  for (const key of ['10', '60', '3600', '86400', '604800', 'ny']) {
    assert.match(html, new RegExp(`data-end="${key}"`));
  }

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

test('manifest, icone PWA, Open Graph e iconografia', () => {
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, './index.html');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.theme_color, '#070a1f');
  assert.equal(manifest.background_color, '#070a1f');
  assert.equal(manifest.lang, 'en');
  assert.match(manifest.description, /time between|moments/i);
  const sizes = new Set();
  for (const icon of manifest.icons) {
    assert.match(icon.src, /^icons\//, `icona PWA non propria: ${icon.src}`);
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
  assert.match(read('tools/make_icons.py'), /draw_orb\(/);
});

test('service worker: BASE corretto, versioning, precache shell/moduli e network-first', () => {
  assert.match(sw, /__VERSIONED_APP_ID = "seconds-distance"/);
  assert.match(sw, /__VERSIONED_CACHE_NAME/);
  assert.match(sw, /versioning:cleanup/);
  assert.match(sw, /new URL\('\.\/', self\.location\.href\)/);
  for (const item of [
    './index.html',
    './css/app.css',
    './js/app.js',
    './js/i18n.js',
    './js/time-logic.js',
    './js/glass.js',
    './manifest.webmanifest',
    './icon.svg',
    './icons/icon-192.png',
    './icons/icon-512.png',
    './icons/icon-maskable-512.png',
    './icons/apple-touch-icon.png',
    './icons/og-image.png',
    '../_shared/tokens.css',
    '../_shared/base.css',
    '../_shared/shell.css',
    '../_shared/shell.js'
  ]) {
    assert.ok(sw.includes(item), `precache mancante: ${item}`);
  }
  assert.doesNotMatch(sw, /seconds-distance-pwa-v1/);
  assert.doesNotMatch(sw, /top_buttons\.js/);
  assert.match(sw, /fetch\(req\)/);
  assert.match(sw, /cache\.addAll\(/);
  assert.match(sw, /caches\.match\(req\)/);
  assert.match(sw, /Response\.error\(\)/);
});

test('CSS liquid glass: temi, orbita, componenti, responsive e accessibilità', () => {
  assert.match(css, /--sd-glass-bg/);
  assert.match(css, /backdrop-filter:\s*blur/);
  assert.match(css, /html\[data-theme="light"\]/);
  assert.match(css, /\.glass::before/);
  assert.match(css, /\.glass::after/);
  assert.match(css, /\.sd-ambient__blob/);
  assert.match(css, /--sd-cyan/);
  assert.match(css, /--sd-gold/);
  assert.match(css, /--sd-mono/);
  assert.match(css, /\.sd-orb__spin/);
  assert.match(css, /\.sd-units button\[aria-pressed="true"\]/);
  assert.match(css, /\.sd-live\[aria-pressed="true"\]/);
  assert.match(css, /\.sd-row/);
  assert.match(css, /\.sd-toast/);
  assert.match(css, /@media \(max-width: 900px\)/);
  assert.match(css, /@media \(max-width: 760px\)/);
  assert.match(css, /@media \(max-width: 560px\)/);
  assert.match(css, /@media \(max-width: 430px\)/);
  assert.match(css, /pointer: coarse/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /min-height:\s*44px/);
  assert.match(css, /font-size:\s*16px/);
  assert.match(css, /touch-action:\s*manipulation/);
  for (const [file, source] of [['index.html', html], ['css/app.css', css], ['js/app.js', app], ['js/i18n.js', i18n], ['sw.js', sw]]) {
    assert.doesNotMatch(source, /fonts\.googleapis|fonts\.gstatic|cdn\.jsdelivr|unpkg\.com|cdnjs/i, `CDN in ${file}`);
  }
  assert.doesNotMatch(css, /user-select:\s*none/i, 'i valori devono restare copiabili');
  assert.doesNotMatch(css, /url\(\s*["']?https?:/i, 'nessuna risorsa remota in CSS');
});

test('app.js: moduli collegati, rendering sicuro e nessun innerHTML', () => {
  assert.match(app, /from '\.\/glass\.js'/);
  assert.match(app, /from '\.\/i18n\.js'/);
  assert.match(app, /from '\.\/time-logic\.js'/);
  assert.match(app, /initGlass\(/);
  assert.match(app, /applyStartPreset\(/);
  assert.match(app, /applyEndPreset\(/);
  assert.match(app, /parseStoredState\(/);
  assert.match(app, /serializeState\(/);
  assert.match(app, /addEventListener\('project:langchange'/);
  assert.match(app, /addEventListener\('visibilitychange'/);
  assert.match(app, /window\.__secondsDistance\s*=/);
  assert.doesNotMatch(app, /innerHTML|insertAdjacentHTML|outerHTML|document\.write/);
  assert.doesNotMatch(i18n, /innerHTML|insertAdjacentHTML|outerHTML/);
  assert.doesNotMatch(app, /eval\(|new Function\(/);
  assert.doesNotMatch(logic, /localStorage|document\.|window\./, 'logica pura senza DOM');
});

test('versione: manifest version.json allineato alla release', () => {
  const version = JSON.parse(read('version.json'));
  assert.equal(version.id, 'seconds-distance');
  assert.equal(version.name, 'Seconds Distance');
  assert.equal(version.version, '0.2.0');
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.name, 'Seconds Distance — Time Between Moments');
});
