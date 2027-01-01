import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { mixFor, panFor } from '../src/audio/soundscape.js';
import { MONUMENTS, MONUMENT_BY_ID, THREADS } from '../src/data/anthology.js';
import { pickTalk, VILLAGERS } from '../src/data/villagers.js';
import { DICT, translateClue } from '../src/ui/i18n.js';
import { applyFilm, FILMS } from '../src/ui/photo-filters.js';
import { firstLine, pickWhisper } from '../src/ui/whispers.js';
import { atmosphereAt, bellStrokes, discAt, formatHour, windowsAt } from '../src/world/clock.js';
import { buildColliders } from '../src/world/layout.js';
import { vigilLights } from '../src/world/vigil.js';
import { createWeather, nextWeather } from '../src/world/weather.js';

test('the living hours pass through every light without jumps', () => {
  const seen = new Set();
  let prev = null;
  for (let h = 0; h <= 24.001; h += 0.02) {
    const a = atmosphereAt(h);
    seen.add(a.key);
    const pos = a.from === a.to ? { [a.from]: 1 } : { [a.from]: 1 - a.t, [a.to]: a.t };
    if (prev) for (const k of ['night', 'dawn', 'day', 'dusk']) assert.ok(Math.abs((pos[k] || 0) - (prev[k] || 0)) < 0.05, `jump in ${k} at ${h}`);
    prev = pos;
    assert.ok(discAt(h).dir[1] > 0);
  }
  assert.deepEqual([...seen].sort(), ['dawn', 'day', 'dusk', 'night']);
});

test('the town goes dark by midnight and the church counts the hours', () => {
  assert.ok(windowsAt(20) > 0.8);
  assert.ok(windowsAt(0.2) < 0.05 && windowsAt(23.9) < 0.1);
  assert.equal(windowsAt(12), 0);
  assert.equal(bellStrokes(20.99, 21.01), 9);
  assert.equal(bellStrokes(23.99, 0.01), 12);
  assert.equal(bellStrokes(20.2, 20.4), 0);
  assert.equal(bellStrokes(8, 20), 0);
  assert.equal(formatHour(18.75), '18:40');
});

test('weather glides, wets the ground, and keeps snow for winter', () => {
  const w = createWeather('clear');
  w.setMode('rain');
  w.step(0.1);
  assert.ok(w.now.rain < 0.1);
  for (let i = 0; i < 600; i++) w.step(0.1);
  assert.ok(w.now.rain > 0.95 && w.now.wet > 0.9);
  w.setMode('clear');
  for (let i = 0; i < 200; i++) w.step(0.1);
  assert.ok(w.now.rain < 0.05 && w.now.wet > 0.4, 'the ground dries slowly');
  for (let i = 0; i < 100; i++) {
    assert.notEqual(nextWeather('rain', false, () => i / 100), 'snow');
    assert.notEqual(nextWeather('rain', true, () => i / 100), 'rain');
  }
});

test('the vigil adds the town’s candles for finished threads and steady reading', () => {
  const pair = THREADS[0].members;
  const none = vigilLights({ read: [], candles: [], threads: THREADS, total: 246 });
  assert.deepEqual([none.total, none.glow], [0, 0]);
  const v = vigilLights({ read: pair, candles: [pair[0]], threads: THREADS, total: 246 });
  assert.deepEqual(v.others, [pair[1]]);
  const all = vigilLights({ read: MONUMENTS.map(m => m.id), candles: MONUMENTS.map(m => m.id), threads: THREADS, total: 246 });
  assert.deepEqual([all.total, all.others.length, all.glow], [246, 0, 1]);
});

test('villagers stand clear of the graves, are nobody from the book, and speak both languages', () => {
  const cols = buildColliders();
  for (const v of VILLAGERS) {
    const gap = Math.min(...cols.map(c => Math.hypot(c.x - v.x, c.z - v.z) - c.r));
    assert.ok(gap > 1.2, `${v.id} is ${gap.toFixed(2)} m from an obstacle`);
    assert.ok(!MONUMENTS.some(m => m.name === v.name.en));
    for (const talk of v.talks) assert.equal(talk.en.length, talk.it.length);
    assert.ok(fs.existsSync(new URL(`../models/${v.model}.glb`, import.meta.url)));
  }
  const s = VILLAGERS[0];
  assert.deepEqual([pickTalk(s, 0, 0).index, pickTalk(s, 1, 0).isNew, pickTalk(s, 1, 5).index], [0, false, 1]);
});

test('English and Italian dictionaries hold the same keys and placeholders', () => {
  const flat = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? flat(v, `${p}${k}.`) : [[p + k, (v.match(/\{\w+\}/g) || []).sort().join()]]));
  assert.deepEqual(flat(DICT.it).sort(), flat(DICT.en).sort());
});

test('every generated clue has an Italian version; quoted verse stays in English', () => {
  for (const m of MONUMENTS) {
    m.clues.forEach((c, i) => {
      const it = translateClue(c, m.district);
      assert.notEqual(it, c, `${m.id} clue ${i + 1}: ${c}`);
      assert.doesNotMatch(it, /undefined|look for|paces/);
      if (i === 2) assert.ok(it.endsWith(c.slice(c.indexOf('“'))));
    });
  }
});

test('whispers come from the nearest unread stone and then rest', () => {
  const m = MONUMENT_BY_ID['george-gray'];
  const spoken = new Map();
  assert.equal(pickWhisper(m.x, m.z, () => false, spoken, 10).id, m.id);
  spoken.set(m.id, 10);
  assert.notEqual(pickWhisper(m.x, m.z, () => false, spoken, 20)?.id, m.id);
  assert.equal(pickWhisper(m.x, m.z, () => true, new Map(), 10), null);
  for (const x of MONUMENTS) assert.ok(firstLine(x).length > 3, x.id);
});

test('sound follows place, hour and weather', () => {
  const base = { x: 0, phase: 'night' };
  assert.ok(mixFor({ ...base, z: -49 }).river > mixFor({ ...base, z: 40 }).river * 4);
  assert.ok(mixFor({ ...base, z: 0 }).crickets > 0.9);
  assert.equal(mixFor({ ...base, z: 0, rain: 1 }).crickets, 0);
  assert.equal(mixFor({ ...base, z: 0, phase: 'dawn' }).crickets, 0);
  assert.ok(panFor(0, 0, 0, 10, 0) > 0.9, 'east is on the right when looking north');
  assert.ok(panFor(0, 0, Math.PI, 10, 0) < -0.9);
});

test('photo films keep alpha and turn silver plates grey', () => {
  for (const film of Object.keys(FILMS)) {
    const px = applyFilm(new Uint8ClampedArray([200, 120, 40, 255]), film);
    assert.equal(px[3], 255);
    if (film === 'none') assert.deepEqual([...px], [200, 120, 40, 255]);
    if (film === 'silver') assert.ok(Math.max(px[0], px[1], px[2]) - Math.min(px[0], px[1], px[2]) < 12);
  }
});

test('the service worker caches every module, model and texture', () => {
  const root = new URL('../', import.meta.url);
  const sw = fs.readFileSync(new URL('sw.js', root), 'utf8');
  for (const dir of ['src', 'src/data', 'src/world', 'src/render', 'src/audio', 'src/ui', 'models', 'textures']) {
    for (const f of fs.readdirSync(new URL(dir, root))) if (/\.(js|glb|webp)$/.test(f)) assert.ok(sw.includes(`'./${dir}/${f}'`), `${dir}/${f}`);
  }
});
