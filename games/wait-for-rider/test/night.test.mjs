import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import * as S from '../js/data/story.js';
import { createNight, SPOTS } from '../js/sim/night.js';
import { play, PLANS } from './bot.mjs';
import { load, save, record, KEY, OLD } from '../js/store.js';

for (const e of S.ENDINGS) test(`ending ${e.id} is reached with legal inputs`, () => {
  let ok = 0; for (let seed = 1; seed <= 12; seed++) if (play(PLANS[e.id], { seed }).n.over === e.id) ok++;
  assert.ok(ok >= 7, `${ok}/12`);
});
test('every night ends, whatever the player does, and never goes quiet', () => {
  const all = Object.values(SPOTS).flat(), ends = new Set();
  for (let seed = 1; seed <= 60; seed++) { const { n, gap } = play({ act: (n, r) => r() < .1 ? r.pick([...all, 'phone']) : null, code: '0000' }, { seed }); assert.ok(n.over, `seed ${seed} stuck`); assert.ok(gap <= 45, `seed ${seed}: ${gap}s of nothing`); ends.add(n.over); }
  assert.ok(ends.size >= 3);
});
test('no input at all still reaches an ending', () => { for (let seed = 1; seed <= 10; seed++) assert.ok(play({}, { seed }).n.over); });
test('same seed, same night', () => { const a = play(PLANS.closed, { seed: 7 }), b = play(PLANS.closed, { seed: 7 }), c = play(PLANS.closed, { seed: 8 }); assert.deepEqual(a.log, b.log); assert.notDeepEqual(a.log, c.log); });
test('the rider does not move while the app is open', () => { const n = createNight({ seed: 2 }); n.choose(0); n.togglePhone(true); const e = n.eta; for (let i = 0; i < 40; i++) n.step(.1); assert.equal(n.eta, e); n.togglePhone(false); n.step(1); assert.ok(n.eta > e); });
test('a watched pot never boils', () => { const n = createNight({ seed: 2 }); n.choose(0); n.touch('stove'); for (let i = 0; i < 50; i++) n.step(.1, new Set(['stove'])); assert.equal(n.proc.pot, 0); n.step(1); assert.ok(n.proc.pot > 0); });
test('locked out is never a dead end', () => {
  const n = createNight({ seed: 5 }); n.choose(0); n.touch('door'); n.choose(n.menu.c.findIndex(c => c.l[1] === 'Go out')); for (let i = 0; i < 80 && !n.menu; i++) n.step(.1);
  assert.equal(n.menu.id, 'slam'); n.choose(0); n.touch('home3a'); assert.equal(n.loc, 'landing'); n.touch('down'); assert.equal(n.loc, 'floor2'); n.touch('door2a');
  n.choose(n.menu.c.findIndex(c => c.iff === 'nokeys')); n.choose(0); n.touch('up'); n.touch('home3a'); assert.equal(n.loc, 'home');
  const m = createNight({ seed: 5 }); m.choose(0); for (const s of ['door']) m.touch(s); m.choose(2); m.touch('down'); m.touch('down'); while (m.menu) m.choose(0); for (let i = 0; i < 90 && !m.menu; i++) m.step(.1); while (m.menu) m.choose(0);
  m.touch('entrance'); assert.equal(m.loc, 'street'); m.touch('plates'); m.choose(0); assert.equal(m.loc, 'floor2');
});
test('only the right code closes the order', () => { const { n } = play({ ...PLANS.closed, code: '1234' }, { seed: 3 }); assert.equal(n.over, 'neighbor_secret'); });
test('every flag that is set is read, and every flag read can be set', () => {
  const src = fs.readFileSync(new URL('../js/sim/night.js', import.meta.url), 'utf8') + fs.readFileSync(new URL('../js/attesa.js', import.meta.url), 'utf8').toString(), ch = S.EVENTS.flatMap(e => e.c), set = new Set(ch.flatMap(c => c.set || [])), read = new Set([...ch.flatMap(c => [c.iff, c.not]), ...S.EVENTS.flatMap(e => e.need || [])].filter(Boolean));
  for (const f of set) assert.ok(read.has(f) || src.includes(`flags.has('${f}')`), `${f} is never read`);
  for (const f of read) assert.ok(set.has(f) || src.includes(`flags.add('${f}')`) || src.includes(`c.iff === '${f}'`), `${f} is never set`);
});
test('links between events exist, and every clue can be found', () => {
  const ids = new Set(S.EVENTS.map(e => e.id)), ends = new Set(S.ENDINGS.map(e => e.id)), src = fs.readFileSync(new URL('../js/sim/night.js', import.meta.url), 'utf8');
  for (const e of S.EVENTS) for (const c of e.c) { if (c.next && c.next !== 'code') assert.ok(ids.has(c.next), c.next); if (c.end && c.end !== '*') assert.ok(ends.has(c.end), c.end); if (c.peep) assert.ok(S.PEEPS[c.peep]); if (c.tally) assert.ok(S.TALLY[c.tally], c.tally); }
  for (const k of Object.keys(S.CLUES)) assert.ok(S.EVENTS.some(e => e.c.some(c => c.clue === k)) || src.includes(`clue('${k}')`), k);
});
test('every text exists in Italian and English', () => {
  let n = 0; const walk = (v, p) => { if (Array.isArray(v) && v.length === 2 && v.every(x => typeof x === 'string') && !/\.at$|need|set/.test(p)) { n++; assert.ok(v[0].trim() && v[1].trim(), p); if (v[0].length > 24) assert.notEqual(v[0], v[1], p); } else if (v && typeof v === 'object') for (const k in v) walk(v[k], p + '.' + k); };
  walk(S, ''); assert.ok(n > 250, String(n));
});
test('old saves are kept', () => {
  const m = new Map([[OLD, JSON.stringify(['basil', 'neighbor_secret', 'ghost'])]]), ls = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  const d = load(ls); assert.deepEqual(Object.keys(d.endings).sort(), ['basil', 'neighbor_secret']); assert.ok(m.has(OLD));
  const { n } = play(PLANS.closed, { seed: 4 }); assert.equal(record(d, n), true); save(ls, d); const e = load(ls); assert.equal(e.runs, 1); assert.ok(e.endings.closed && e.clues.length >= 6);
  m.set(KEY, '{broken'); assert.ok(load(ls).endings.basil); m.set(KEY, '{"clues":7,"endings":[1],"runs":"x"}'); assert.equal(load(ls).runs, 0);
  const legacy = JSON.parse(fs.readFileSync(new URL('../docs/legacy-0.1.0.json', import.meta.url))); for (const x of legacy.endings) assert.ok(S.ENDINGS.some(q => q.id === x.id), x.id);
});
