/* 0.10.0: background save, battle helpers, deadline warnings, gamepad menus, vibration, large text, lane shapes. Static checks. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.document ??= { documentElement: { lang: 'en' }, addEventListener() {}, querySelectorAll: () => [] };
const { DICT } = await import('../js/strings.js'); await import('../js/strings-rpg.js');

test('the game autosaves when the app goes to the background, dungeon floor included', () => {
  const m = read('js/main.js');
  assert.match(m, /addEventListener\('visibilitychange', saveOnHide\)/); assert.match(m, /addEventListener\('pagehide'/);
  assert.match(m, /flushDungeon = ctx\.save;/);
});
test('quitting a song freezes the music clock while the question is open', () => {
  assert.match(read('js/rhythm.js'), /AUDIO\.pauseAll\(\); const yes = await UI\.ask/); assert.match(read('js/music.js'), /export const pauseAll/);
});
test('battle: first-battle hint, fast toggle, again button, known weaknesses, staggered plates', () => {
  const b = read('js/battle.js');
  for (const re of [/S\.flags\.battle_hint = true/, /st\.fastBattle/, /function againOf\(a\)/, /pageState\(S, f\.spc\)\.weak/, /stagger overlapping plates/]) assert.match(b, re);
  for (const l of ['en', 'it']) for (const k of ['fast', 'hint_t', 'hint']) assert.ok(DICT[l].b[k], `${l} b.${k}`);
});
test('deadline warnings at 7, 3, 1 and 0 days, singular and plural, in both languages', () => {
  assert.match(read('js/main.js'), /\[7, 3, 1, 0\]\.includes\(d\.days\)/);
  for (const l of ['en', 'it']) for (const k of ['warn', 'one', 'last', 'why']) assert.ok(DICT[l].dl[k], `${l} dl.${k}`);
});
test('gamepad menus, vibration, large text and lane shapes are wired', () => {
  assert.match(read('js/main.js'), /installPadNav\(\)/); assert.match(read('js/padnav.js'), /getGamepads/);
  assert.match(read('js/music.js'), /navigator\.vibrate/); assert.match(read('styles.css'), /body\.big-text/);
  assert.match(read('js/rhythm.js'), /const shape = \(lane, x, y, r\)/);
  for (const l of ['en', 'it']) for (const k of ['bigtext', 'vibrate']) assert.ok(DICT[l].settings_[k], `${l} settings_.${k}`);
});
test('every tutorial page has a drawing', () => {
  const tut = read('js/tutorial.js'); for (const id of ['goal', 'day', 'social', 'explore', 'battle', 'rhythm', 'save']) assert.match(tut, new RegExp(`\\n  ${id}: \``));
});
