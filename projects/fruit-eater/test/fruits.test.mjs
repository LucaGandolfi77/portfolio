import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  FRUIT_SVGS,
  FRUIT_TYPES,
  TWO_D_ALPHA,
  TWO_D_TRANSPARENCY
} from '../js/fruit-sprites.js';
import { drawEmoji2D } from '../js/emoji2d.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');
const read = (rel) => readFileSync(resolve(ROOT, rel), 'utf8');

function mockContext() {
  const stack = [];
  const draws = [];
  const transforms = [];
  return {
    globalAlpha: 1,
    imageSmoothingEnabled: false,
    imageSmoothingQuality: 'low',
    context: {
      get globalAlpha() { return this._alpha; },
      set globalAlpha(v) { this._alpha = v; },
      save() { stack.push({ alpha: this._alpha, smoothing: this.imageSmoothingEnabled }); },
      restore() {
        const prev = stack.pop();
        if (prev) { this._alpha = prev.alpha; this.imageSmoothingEnabled = prev.smoothing; }
      },
      translate(x, y) { transforms.push({ op: 'translate', x, y }); },
      rotate(a) { transforms.push({ op: 'rotate', a }); },
      drawImage(sprite, x, y, w, h) { draws.push({ alpha: this._alpha, x, y, w, h }); }
    },
    stack,
    draws,
    transforms
  };
}

test('there are 10 custom 2D fruit emoji sprites, one for each 3D fruit', () => {
  const names = FRUIT_TYPES.map((f) => f.name);
  assert.equal(names.length, 10);
  assert.equal(new Set(names).size, 10);
  assert.deepEqual(names, ['apple', 'banana', 'grapes', 'orange', 'strawberry', 'cherry', 'peach', 'pineapple', 'kiwi', 'watermelon']);
  for (const fruit of FRUIT_TYPES) {
    assert.ok(fruit.label && fruit.label.length > 2);
    const svg = FRUIT_SVGS[fruit.name];
    assert.ok(svg, `missing sprite for ${fruit.name}`);
    assert.ok(svg.startsWith('<svg') && svg.endsWith('</svg>'), `${fruit.name} is not a standalone SVG`);
    assert.ok(svg.includes('viewBox="0 0 96 96"'), `${fruit.name} needs the 96x96 emoji viewBox`);
    assert.ok(!/NaN|undefined/.test(svg), `${fruit.name} has invalid numbers`);
    assert.ok(!/<script|<image|href=/i.test(svg), `${fruit.name} must be self-contained vector art`);
  }
  assert.equal(Object.keys(FRUIT_SVGS).length, 10);
});

test('2D emoji transparency is exactly 10% (alpha 0.90) and never lower', () => {
  assert.equal(TWO_D_TRANSPARENCY, 0.1);
  assert.equal(TWO_D_ALPHA, 0.9);
  assert.equal(TWO_D_TRANSPARENCY + TWO_D_ALPHA, 1);

  const mock = mockContext();
  mock.context.globalAlpha = 0.35; // caller alpha must not reduce or leak
  const drawn = drawEmoji2D(mock.context, { width: 160, height: 160 }, 120, 240, 72, 0.15);
  assert.equal(drawn, true);
  assert.equal(mock.draws.length, 1);
  assert.equal(mock.draws[0].alpha, 0.9, 'sprite alpha must be exactly 0.90');
  assert.equal(mock.draws[0].w, 72);
  assert.equal(mock.draws[0].h, 72);
  assert.equal(mock.draws[0].x, -36);
  assert.equal(mock.draws[0].y, -36);
  assert.equal(mock.context.globalAlpha, 0.35, 'previous globalAlpha is restored');
  assert.equal(mock.stack.length, 0, 'save/restore are balanced');
  assert.equal(mock.transforms[0].op, 'translate');
  assert.equal(mock.transforms[1].op, 'rotate');

  assert.equal(drawEmoji2D(null, {}, 0, 0, 10), false);
  assert.equal(drawEmoji2D(mock.context, null, 0, 0, 10), false);
  assert.equal(mock.draws.length, 1);
});

test('game code never draws 2D emojis below alpha 0.90', () => {
  const emoji = read('js/emoji2d.js');
  const main = read('js/main.js');
  // Only one globalAlpha assignment for sprites, set to the shared constant.
  assert.match(emoji, /ctx\.globalAlpha\s*=\s*TWO_D_ALPHA/);
  assert.equal((emoji.match(/globalAlpha\s*=/g) || []).length, 1);
  // The 2D fruit path goes through drawEmoji2D and never uses fillText(emoji).
  assert.match(main, /drawEmoji2D\(ctx, sprite, this\.x, this\.y, this\.size, sway\)/);
  assert.ok(!/fillText\(\s*this\.emoji/.test(main), 'native emoji glyphs are replaced by custom sprites');
  // Canvas/CSS never applies extra opacity to the 2D fruit layer.
  assert.ok(!/#output_canvas[^{]*\{[^}]*opacity/i.test(read('styles.css')));
});

test('page, manifest and service worker follow portfolio PWA conventions', () => {
  const html = read('index.html');
  assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">/);
  assert.ok(!/user-scalable=no|maximum-scale=1/i.test(html), 'zoom must not be blocked');
  assert.match(html, /<link rel="canonical" href="https:\/\/lucagandolfi77\.github\.io\/portfolio\/projects\/fruit-eater\/">/);
  assert.match(html, /<meta name="description" content="[^"]{60,}">/);
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  assert.ok(!/https?:\/\//i.test(html.replace(/<link rel="canonical"[^>]*>/i, '')), 'no remote runtime URLs in index.html');
  assert.ok(!/top_buttons\.js/.test(html), 'legacy top bar removed');
  assert.match(html, /serviceWorker: registrato da js\/main\.js/);
  assert.ok(!/<button(?![^>]*\btype=)/i.test(html), 'every button declares a type');
  for (const asset of ['./styles.css', './js/main.js', './manifest.webmanifest', './icons/icon.svg', './icons/icon-192.png', './icons/apple-touch-icon.png']) {
    assert.ok(html.includes(asset), `index references ${asset}`);
  }

  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.lang, 'en');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, './index.html');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.background_color, '#050812');
  for (const icon of manifest.icons) {
    assert.ok(!icon.src.startsWith('..'), 'icons are local to the project');
    assert.ok(existsSync(resolve(ROOT, icon.src)), `missing icon ${icon.src}`);
  }

  const version = JSON.parse(read('version.json'));
  assert.equal(version.id, 'fruit-eater');
  const sw = read('sw.js');
  assert.match(sw, /const __VERSIONED_BUILD_ID = "__BUILD_ID__";/);
  assert.match(sw, new RegExp(`const __VERSIONED_APP_ID = "${version.id}";`));
  assert.match(sw, new RegExp(`const __VERSIONED_APP_VERSION = "${version.version.replace(/\./g, '\\.')}";`));
  assert.ok(sw.includes('__VERSIONED_BUILD_ID}'), 'cache name uses the versioned build id');
  assert.ok(!sw.includes('${__BUILD_ID__}'), 'cache name must not reference an undefined build id');
  assert.ok(!/https?:\/\//i.test(sw), 'service worker only precaches local assets');

  const block = sw.slice(sw.indexOf('const ASSETS = ['), sw.indexOf('];', sw.indexOf('const ASSETS = [')));
  const assets = [...block.matchAll(/'([^']+)'/g)].map((m) => m[1]);
  for (const needed of ['./index.html', './styles.css', './js/main.js', './js/fruit-sprites.js', './js/emoji2d.js', './models/fruits.glb', '../_vision/mediapipe/vision_bundle.js', '../_vision/models/face_landmarker.task']) {
    assert.ok(assets.includes(needed), `service worker precaches ${needed}`);
  }
  for (const entry of assets) {
    if (entry === './') continue;
    assert.ok(existsSync(resolve(ROOT, entry)), `SW asset missing: ${entry}`);
  }
  assert.ok(statSync(resolve(ROOT, 'models/fruits.glb')).size > 10000);
  for (const file of ['js/main.js', 'js/fruit-sprites.js', 'js/emoji2d.js']) {
    assert.ok(!/https?:\/\/(?:cdn|unpkg|cdnjs|storage\.googleapis)/i.test(read(file)), `${file} has no CDN runtime dependency`);
  }
  assert.match(read('js/main.js'), /pf\.fruit-eater\.best/);
});
