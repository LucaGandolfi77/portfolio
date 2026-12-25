import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chooseProfile, createGovernor } from '../src/render/quality.js';

const root = new URL('../', import.meta.url);
const read = file => fs.readFileSync(new URL(file, root), 'utf8');

test('device profile picks low, medium and high tiers', () => {
  const low = chooseProfile({ coarse: true, width: 360, height: 640, dpr: 3, memory: 2, cores: 4 });
  assert.equal(low.tier, 'low');
  assert.equal(low.pixelRatio, 1.15);
  assert.equal(low.antialias, false);
  assert.equal(low.maxEnemies, 240);

  const medium = chooseProfile({ coarse: true, width: 844, height: 390, dpr: 3, memory: 8, cores: 8 });
  assert.equal(medium.tier, 'medium');
  assert.equal(medium.pixelRatio, 1.5);
  assert.equal(medium.maxEnemies, 320);

  const desktop = chooseProfile({ coarse: false, width: 1920, height: 1080, dpr: 2 });
  assert.equal(desktop.tier, 'high');
  assert.equal(desktop.pixelRatio, 2);
  assert.equal(desktop.antialias, true);
  assert.equal(desktop.maxEnemies, 400);

  const capped = chooseProfile({ coarse: false, width: 1280, height: 720, dpr: 3 });
  assert.equal(capped.pixelRatio, 2, 'desktop DPR is capped at 2');
  const unknown = chooseProfile({ coarse: true, width: 800, height: 360, dpr: 2 });
  assert.equal(unknown.tier, 'medium');
});

test('adaptive governor keeps hysteresis and drops outlines before DPR', () => {
  const g = createGovernor(1.5);
  const feed = (fps, seconds) => { let last = null; for (let i = 0; i < fps * seconds; i++) last = g.sample(1 / fps) || last; return last; };
  assert.equal(feed(60, 3), null);
  const slow = feed(25, 20);
  assert.ok(slow && slow.ratio <= 1.5 && slow.outlines === false);
  assert.equal(g.level, 4);
  assert.equal(slow.ratio, 0.75);
});

test('mobile shell declares safe areas, touch affordances and first-run help', () => {
  const html = read('index.html');
  const css = read('styles.css');
  assert.match(html, /name="viewport"[^>]*viewport-fit=cover/);
  assert.match(html, /id="coach"/);
  assert.match(html, /id="help"/);
  assert.match(html, /id="helpbtn"/);
  assert.match(html, /id="guidebtn"/);
  assert.match(html, /role="dialog"[^>]*aria-modal="true"[^>]*aria-labelledby="help-title"/);
  assert.match(css, /env\(safe-area-inset-top\)/);
  assert.match(css, /env\(safe-area-inset-bottom\)/);
  assert.match(css, /touch-action:\s*manipulation/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /#coach\s*\{[^}]*pointer-events:\s*auto/s);
  assert.match(css, /\.coach-actions button\s*\{[^}]*min-height:\s*36px/s);
});
