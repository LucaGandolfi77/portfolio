import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');

/* `.screen.clear > *` turns pointer events back on for every direct child, which beats a plain
   `.b-targets { pointer-events: none }`. A full-screen overlay then swallows every tap (the battle
   menu could not be clicked, only used from the keyboard). Each click-through overlay needs its own override. */
test('click-through battle overlays are re-disabled under .screen.clear', () => {
  const rule = css.match(/\.screen\.clear>\.b-plates[^{]*\{pointer-events:none\}/);
  assert.ok(rule, 'override rule missing');
  for (const cls of ['b-plates', 'b-floats', 'b-targets', 'b-say']) assert.ok(rule[0].includes('.screen.clear>.' + cls), cls + ' not overridden');
  assert.ok(/\.screen\.clear>\.b-targets\.on\{pointer-events:auto\}/.test(css), 'the target picker must take clicks when open');
});
test('the base rule that makes overlays click-through still exists', () => {
  assert.ok(/\.b-plates,\.b-floats,\.b-targets\{[^}]*pointer-events:none/.test(css));
});
/* The old paper texture was a 9px grid of dots over every screen, the 3D view included. Players read it as a dot grid on the screen. */
test('no dot-grid overlay over the screens', () => {
  assert.ok(!/\.screen::(before|after)\{[^}]*radial-gradient/.test(css), 'dot texture on .screen is back');
  assert.ok(!/radial-gradient\(circle at 1px 1px/.test(css), '1px dot pattern is back');
});
