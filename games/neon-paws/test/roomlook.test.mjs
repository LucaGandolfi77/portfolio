import test from 'node:test';
import assert from 'node:assert/strict';
import { THEMES, THEME_IDS, DEFAULT_THEME, cleanTheme, themeOf, PHASES, phaseOf, rainAt, SKIES, windowView } from '../js/roomlook.js';
import { roomArt } from '../js/nookart.js';
import { STRINGS } from '../js/strings.js';

const at = (h, m = 0, d = 12) => new Date(2026, 11, d, h, m);
test('six themes with real colours, and a bad name falls back to peach', () => {
  assert.equal(THEME_IDS.length, 6); for (const id of THEME_IDS) { for (const k of ['wallA', 'wallB', 'floorA', 'floorB', 'rail']) assert.match(THEMES[id][k], /^#[0-9a-f]{6}$/i, `${id} ${k}`); for (const l of ['en', 'it']) assert.ok(STRINGS[l]['theme.' + id], `${l} theme.${id}`); }
  assert.equal(cleanTheme('neon'), DEFAULT_THEME); assert.equal(cleanTheme(null), 'peach'); assert.equal(themeOf('mint').wallA, THEMES.mint.wallA); assert.equal(themeOf(7), THEMES.peach);
  for (const k of ['theme.title', 'theme.label']) for (const l of ['en', 'it']) assert.ok(STRINGS[l][k], `${l} ${k}`);
});
test('the window follows the clock, a chosen time of day wins, and rain is steady where asked', () => {
  assert.equal(phaseOf(at(6)), 'dawn'); assert.equal(phaseOf(at(12)), 'day'); assert.equal(phaseOf(at(18)), 'dusk'); assert.equal(phaseOf(at(23)), 'night'); assert.equal(phaseOf(at(3)), 'night'); assert.equal(phaseOf(at(12), 'night'), 'night'); assert.equal(phaseOf(at(12), 'nonsense'), 'day');
  assert.deepEqual(Object.keys(SKIES), PHASES); assert.ok(rainAt(at(12), 'rain') && !rainAt(at(12), 'clear'));
  assert.equal(rainAt(at(10), 'auto'), rainAt(at(10), 'auto'), 'the same for everyone at that hour'); let wet = 0; for (let d = 1; d <= 28; d++) for (let h = 0; h < 24; h += 3) if (rainAt(at(h, 0, d), 'auto')) wet++; assert.ok(wet > 8 && wet < 60, `some rain, not always: ${wet}/224`);
  const w = windowView(at(12), { wx: 'rain', season: 'winter' }); assert.ok(w.snow && !w.rain); const r = windowView(at(12), { wx: 'rain', season: 'summer' }); assert.ok(r.rain && !r.snow); assert.ok(windowView(at(23)).night > 0 && windowView(at(12)).night === 0);
});
test('the room draws with every theme and sky, never outputs a broken number, and Pip sleeps at night', () => {
  for (const th of THEME_IDS) for (const ph of PHASES) for (const wx of ['clear', 'rain']) { const svg = roomArt(['cushion', 'lamp'], ['luma'], undefined, { theme: th, view: windowView(at(12), { tod: ph, wx, season: wx === 'rain' && ph === 'dawn' ? 'winter' : 'summer' }) }); assert.ok(svg.startsWith('<svg') && svg.endsWith('</svg>') && !svg.includes('NaN') && !svg.includes('undefined'), `${th} ${ph} ${wx}`); assert.ok(svg.includes(THEMES[th].wallA)); }
  const night = roomArt([], [], undefined, { view: windowView(at(23)) }), day = roomArt([], [], undefined, { view: windowView(at(12)) }); assert.notEqual(night, day); assert.ok(night.includes('#10163a') && !day.includes('#10163a'));
  assert.ok(roomArt([], []).includes('#9bd7ff'), 'the plain room is as before');
});
