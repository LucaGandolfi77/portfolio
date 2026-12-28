// Feasts, tide finds and copies of the game: node --test games/laguna/test
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { Sim } from '../src/sim/sim.js'; import { Bot } from './bot.mjs'; import * as W from '../src/sim/world.js'; import * as Save from '../src/sim/save.js'; import * as Backup from '../src/sim/backup.js';
import { FEASTS, TIDES, NOTES, CALENDAR_SPOTS, POINTS } from '../src/data/feasts.js'; import { PEOPLE, VILLAGE } from '../src/data/people.js'; import { OBJECTS, MATERIALS } from '../src/data/items.js'; import { STEPS } from '../src/data/story.js';
const F = [0, 1, 2].map((l) => W.flood(W.cellOf(...W.PLACES.ruota), l)), OLD = JSON.parse(fs.readFileSync(new URL('./fixtures/saves-0.1.json', import.meta.url)));
const mem = () => { const m = new Map(); return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
let END; const ended = () => { if (!END) { const s = new Sim(2); new Bot(s).story(); END = JSON.stringify(s.save()); } return new Sim(2, JSON.parse(END)); };
/** Moves to a phase of a given day without playing it. */
const to = (s, day, phase) => { for (let n = 0; n < 400 && (s.s.day < day || s.s.phase !== phase); n++) s.wait(); s.drain(); assert.equal(s.s.day, day); };

test('feasts and finds are written in both languages and can be reached', () => {
  const two = (a, w) => { assert.equal(a.length, 2, w); assert.ok(a[0] && a[1], w); };
  assert.deepEqual(Object.values(FEASTS).map((f) => f.season), [0, 1, 2, 3]);
  for (const [k, f] of Object.entries(FEASTS)) { for (const o of [f, f.invite, f.do, f.spot]) assert.ok(o.it && o.en, k); two(f.hint, k); assert.ok(PEOPLE[f.host] && VILLAGE.includes(f.host), k); assert.ok(OBJECTS[f.gift], f.gift); assert.ok(f.at.length === 3); for (const [w, it, en] of f.scene) { assert.ok(w === 'tu' || PEOPLE[w]); two([it, en], k); } for (const [w, L] of Object.entries(f.lines)) { assert.ok(VILLAGE.includes(w)); two(L, w); } }
  NOTES.forEach((n, i) => two(n, `note ${i}`)); assert.ok(NOTES.length >= 10);
  for (const [k, S] of Object.entries(CALENDAR_SPOTS)) { assert.ok(S.it && S.en && S.verb, k); for (const l of S.levels || [0, 1, 2]) assert.ok(F[l].some((v, c) => v && Math.hypot(W.cellX(c) - S.x, W.cellZ(c) - S.z) < 1.8), `${k} at ${l}`); }
  assert.equal(Object.keys(POINTS).length, new Set(Object.keys(POINTS)).size);
});
test('nothing of this happens before the end of the story, and the story does not change', () => {
  const s = new Sim(3), b = new Bot(s).story(); assert.ok(!b.log.includes('feast') && !b.log.includes('tide')); assert.deepEqual([s.s.feasts, s.s.notes, s.s.tide], [{}, [], null]); assert.equal(s.feastNow(), null);
});
test('each season has its feast: everybody comes, three things to do, one gift, and it returns the next year', () => {
  const s = ended(), b = new Bot(s), seen = {};
  for (let n = 0; n < 5; n++) {
    let day = Math.floor(s.s.day / 4) * 4 + 4; to(s, day, 1); const k = s.feastToday(); assert.ok(k); assert.equal(s.feastNow(), null, 'not before vespers'); s.wait(); assert.equal(s.feastNow(), k); assert.ok(s.drain().some((e) => e.type === 'feast' && e.state === 'open'));
    b.run(25); for (const w of VILLAGE) { const f = s.folk[w]; assert.ok(!f.hidden && Math.hypot(f.x, f.z + 2.4) < 6, `${w} at ${k}`); }
    assert.equal(s.feastLead(FEASTS[k].host), 'new'); assert.ok(s.feastFirst());
    for (const id of s.feastLeft()) { const S = POINTS[id]; assert.ok(b.use('spot', id, S.x, S.z), id); } assert.equal(s.feastLeft().length, 0); assert.equal(s.feastLead(FEASTS[k].host), 'ready');
    const gift = s.s.store[FEASTS[k].gift] || 0; for (let i = 0; i < 6 && s.s.feasts[k].end !== day; i++) b.talk(FEASTS[k].host); assert.equal(s.s.feasts[k].end, day, k); assert.ok(b.scenes.includes(`f_${k}`));
    seen[k] = (seen[k] || 0) + 1; assert.equal(s.s.store[FEASTS[k].gift], seen[k] === 1 ? gift + 1 : gift); assert.ok(!s.feastTarget());
  }
  assert.equal(Object.keys(seen).length, 4); assert.equal(Math.max(...Object.values(seen)), 2);
});
test('a feast can be slept through or ignored: nothing breaks and nobody complains', () => {
  const s = ended(); const day = Math.floor(s.s.day / 4) * 4 + 4; to(s, day, 0); s.sleep(); assert.equal(s.s.day, day + 1); assert.equal(s.feastNow(), null); assert.ok(!s.drain().some((e) => e.type === 'scene'));
  to(s, day + 4, 2); const k = s.feastNow(); s.feastState().done.push(`${k}0`); for (let i = 0; i < 4; i++) s.wait(); assert.equal(s.feastNow(), null); assert.equal(Object.keys(s.spotsOpen()).filter((q) => q.startsWith(k)).length, 0);
});
test('missions still come first for whoever has one to hand in on a feast night', () => {
  const s = ended(), day = Math.floor(s.s.day / 4) * 4 + 4; to(s, day, 2); const w = VILLAGE.find((q) => FEASTS[s.feastNow()].lines[q]); s.questWith = (q) => (q === w ? ['x', 'ready'] : null); assert.equal(s.talkFeast(w), false);
});
test('the tide leaves chests, letters and light, one at a time, and every letter turns up once', () => {
  const s = ended(), b = new Bot(s), kinds = new Set(); let n = 0;
  for (let i = 0; i < 900 && s.s.notes.length < NOTES.length; i++) {
    s.wait(); if (!s.s.tide) continue; const id = s.s.tide, kind = id.slice(0, -1); assert.ok(TIDES[kind]); s.wait(); s.wait(); assert.equal(s.s.tide, id, 'it waits'); kinds.add(kind); s.drain(); const kn = s.s.knots, inv = Object.values(s.s.inv).reduce((a, q) => a + q, 0), notes = s.s.notes.length;
    s.s.level = (POINTS[id].levels || [1])[0]; s.s.phase = (POINTS[id].phases || [0])[0]; assert.equal(s.spotsOpen()[id], '#tide'); s.useSpot(id); assert.equal(s.s.tide, null); n++;
    if (kind === 'cassa') assert.equal(Object.values(s.s.inv).reduce((a, q) => a + q, 0), inv + 4); else assert.ok(s.s.knots > kn); if (kind === 'foglio') assert.equal(s.s.notes.length, notes + 1);
  }
  assert.deepEqual([...kinds].sort(), Object.keys(TIDES).sort()); assert.equal(new Set(s.s.notes).size, NOTES.length); s.s.tide = 'foglio0'; s.s.level = 1; s.useSpot('foglio0'); assert.ok(s.drain().some((e) => e.state === 'empty')); assert.ok(b);
});
test('a game of the first version reaches its first feast', () => {
  const d = Save.migrate(JSON.parse(JSON.stringify(OLD.dopo))), s = new Sim(6, d); assert.deepEqual(s.s.feasts, {}); to(s, Math.floor(s.s.day / 4) * 4 + 4, 2); assert.ok(s.feastNow()); assert.equal(s.feastLeft().length, 3);
});

/* ---------- copies ---------- */
test('a copy brings back the same game, at every point of the story', () => {
  const games = [new Sim(9), ended()]; { const s = ended(), b = new Bot(s); b.quest('quinta'); s.s.inv = { ...s.s.inv, legno: 50, canna: 50 }; s.s.player.in = true; s.place('sedia', 1, 0, 0.5); s.s.player.in = false; games.push(s); } for (const d of Object.values(OLD)) games.push(new Sim(6, Save.migrate(JSON.parse(JSON.stringify(d)))));
  for (const s of games) {
    const a = s.save(), r = Backup.open(Backup.pack(a, 1767225600000)); assert.ok(!r.error, r.error); assert.equal(r.at, 1767225600000); const same = (k) => assert.deepEqual(r.save[k], a[k], k);
    for (const k of ['seed', 'rng', 'day', 'phase', 'level', 'season', 'weather', 'inv', 'knots', 'known', 'store', 'taken', 'journal', 'step', 'flags', 'arcs', 'bottles', 'aff', 'talked', 'seen', 'met', 'log', 'pact', 'auto', 'track', 'feasts', 'notes', 'tide']) same(k);
    assert.deepEqual([...r.save.docks].sort(), [...a.docks].sort()); assert.equal(r.save.placed.length, a.placed.length); a.placed.forEach((o, i) => assert.deepEqual({ ...r.save.placed[i], id: 0 }, { ...o, id: 0 }));
    for (const [id, q] of Object.entries(a.q)) { assert.equal(r.save.q[id].st, q.st, id); assert.equal(r.save.q[id].end, q.end, id); if (!q.end) assert.deepEqual(r.save.q[id].done, q.done); } a.wishes.forEach((w, i) => assert.equal(r.save.wishes[i].who, w.who)); a.errands.forEach((e, i) => assert.equal(r.save.errands[i].x, e.x));
  }
});
test('a game resumed from a copy can be finished', () => { const s = new Sim(4), b = new Bot(s); b.talk('ettore'); const c = new Sim(4, Backup.open(Backup.pack(s.save())).save); const S = c.s; assert.equal(c.step, 'perno'); assert.ok(S); new Bot(c).talk('ide'); assert.equal(c.step, 'ruota'); });
test('files that are not a copy are refused and never throw', () => {
  const good = new Sim(4).save(), f = (o) => JSON.stringify(o); for (const x of ['', 'x', '{}', 'null', '[]', '5', undefined, f({ game: 'altro', save: good }), f({ game: 'mezzacqua', v: 2 }), f({ game: 'mezzacqua', v: 2, save: { v: 2 } }), f({ game: 'mezzacqua', v: 2, save: [] }), Backup.pack(good).slice(0, 300), ' '.repeat(Backup.MAX + 1)]) assert.equal(Backup.open(x).error, 'bad', String(x).slice(0, 40));
  assert.equal(Backup.open(f({ game: 'mezzacqua', v: 9, save: { ...good, v: 9 } })).error, 'newer');
});
test('a tampered copy keeps only known names and plain numbers', () => {
  const evil = '<img src=x onerror=alert(1)>', d = new Sim(4).save(), junk = [evil, null, {}, [], -5, 1e99, 'constructor', '__proto__'];
  const bad = JSON.parse(JSON.stringify({ ...d, day: 12, knots: evil, season: 77, weather: evil, step: 10, inv: { legno: evil, [evil]: 3, constructor: 9 }, known: [evil, 'sedia', 'constructor', 'toString'], store: { [evil]: 1, sedia: 1e12 }, placed: [...junk, { k: evil }, { k: 'sedia', x: evil, z: 1, r: null, in: 1 }], journal: { airone: { n: evil, strokes: 99, day: evil }, [evil]: {} }, flags: { [evil]: 1, campana: evil, fineDay: evil, fine: 1 }, arcs: { bruna: 9, [evil]: 1 }, wishes: junk, errands: [...junk, { who: 'bruna', kind: 'bring', x: evil, n: 1 }], q: { quinta: { st: 99, done: junk, end: 0 }, [evil]: {} }, track: evil, docks: junk, pact: [9, evil, null, 1], feasts: { lumi: { n: evil, done: junk, day: evil }, [evil]: {} }, notes: junk, tide: evil, seen: { bruna: junk }, stats: { time: evil, [evil]: 2 }, log: { [evil]: 1, gathered: evil } }));
  const r = Backup.open(JSON.stringify({ game: 'mezzacqua', v: 2, at: evil, save: bad })); assert.ok(!r.error); assert.ok(!JSON.stringify(r).includes('<')); assert.equal(r.at, 0); assert.deepEqual(r.save.known, ['sedia']); assert.equal(r.save.placed.length, 1); assert.ok(r.save.season < 4 && r.save.day === 12);
  const walk = (o, p) => { for (const [k, v] of Object.entries(o)) if (v && typeof v === 'object') walk(v, `${p}.${k}`); else if (typeof v === 'number') assert.ok(Number.isFinite(v), `${p}.${k}`); }; walk(r, ''); const s = new Sim(1, r.save); for (let i = 0; i < 30; i++) { s.wait(); s.tick(0.1); }
});
test('swapping games is all or nothing, and the earlier game stays aside', () => {
  const st = mem(), a = new Sim(1).save(), b = ended().save(); Save.write(st, a); a.t = 5; Save.write(st, a); assert.ok(Backup.swap(st, b)); assert.equal(Save.read(st).day, b.day); assert.equal(Backup.aside(st).seed, a.seed); assert.equal(st.getItem(Save.SPARE), null, 'the spare of the other game must not come back');
  assert.ok(Backup.swap(st, Backup.aside(st))); assert.equal(Save.read(st).seed, a.seed); assert.equal(Backup.aside(st).day, b.day);
  const full = mem(); Save.write(full, a); Save.write(full, { ...a, t: 6 }); const before = [...full.m]; let n = 0; const set = full.setItem; full.setItem = (k, v) => { if (k === Save.KEY && n++ === 0) throw new Error('quota'); set(k, v); }; assert.equal(Backup.swap(full, b), false); assert.deepEqual(new Map(before), full.m);
  assert.ok(STEPS.length && Object.keys(MATERIALS).length);
});

/* ---------- places ---------- */
test('every place has its own sound, day and night, and never louder than a voice', async () => {
  const { PLACES } = await import('../src/app/places.js'), zones = [...new Set(W.LANDS.map((q) => q.id)), 'fondale']; for (const z of zones) assert.ok(PLACES[z], z); assert.equal(Object.keys(PLACES).length, zones.length);
  const seen = new Set(); for (const [z, P] of Object.entries(PLACES)) { assert.ok(P.every > 2, z); if (P.bed) assert.ok(P.bed[3] < 0.6, z); for (const phase of [0, 1, 2, 3]) { let got = 0; const say = (n, iT, iV) => (...a) => { got++; assert.ok(a.every((v) => typeof v === 'string' || Number.isFinite(v)), `${z} ${n}`); assert.ok(a[iT] >= 10 && a[iT] < 18, `${z} ${n} when`); assert.ok(a[iV] > 0 && a[iV] <= 0.5, `${z} ${n} volume`); }; for (let i = 0; i < 30; i++) { got = 0; P.play({ note: say('note', 1, 3), knock: say('knock', 1, 2), hiss: say('hiss', 0, 2), slide: say('slide', 2, 4) }, 10, { phase, weather: 'sereno' }); assert.ok(got, `${z} silent at ${phase}`); } } seen.add(String(P.play) + P.bed); } assert.equal(seen.size, zones.length);
});
