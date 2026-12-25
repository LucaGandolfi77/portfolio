/* Layout and input rules for phones (portrait, small, landscape). These are static checks: the screenshots live in the session notes. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const css = read('styles.css');

test('phones held sideways get a side command menu, a compact date bar and a wide rhythm lane', () => {
  const land = css.split('@media (orientation:landscape) and (max-height:520px)').slice(1).join('');
  assert.ok(land, 'no landscape rules');
  assert.match(land, /\.b-cmd\{left:auto;right:/, 'battle menu not moved to the side');
  assert.match(land, /\.dateplate/, 'date bar not compacted');
  assert.match(land, /\.rh-pad\{height:52px/, 'rhythm pads not compacted');
});
test('toasts stay below the top bars, and the HYPE label is not clipped', () => {
  assert.match(css, /#toasts\{position:fixed;right:8px;top:calc\(118px/);
  assert.match(css, /\.hype\{[^}]*clip-path:polygon\(0 0,100% 0,calc\(100% - 12px\) 100%,12px 100%\)/);
});
test('no browser confirm() left: questions use the in-game sheet', () => {
  for (const f of ['js/main.js', 'js/rhythm.js', 'js/ui.js', 'js/battle.js', 'js/explore.js']) assert.ok(!/[^.\w]confirm\(/.test(read(f)), f);
  assert.match(read('js/ui.js'), /export function ask\(/);
});
test('rhythm lanes take taps on the canvas and the canvas follows its box', () => {
  const rh = read('js/rhythm.js');
  assert.match(rh, /canvas\.addEventListener\('pointerdown'/); assert.match(rh, /const fit = \(\) =>/);
  assert.match(css, /\.rh-canvas\{[^}]*touch-action:none/);
});
test('battle takes number keys and Esc, and the dungeon shows a one-time controls card', () => {
  const b = read('js/battle.js'); assert.match(b, /document\.addEventListener\('keydown', onKey\)/); assert.match(b, /document\.removeEventListener\('keydown', onKey\)/);
  assert.match(read('js/explore.js'), /ctx\.coach/); assert.match(read('js/main.js'), /coach: !S\.flags\.coach_seen/);
});
test('3D renders at most 1.5x pixels on touch screens, and audio pauses in the background', () => {
  assert.match(read('js/view3d.js'), /touch \? 1\.5 : 2/);
  assert.match(read('js/music.js'), /visibilitychange/);
});
