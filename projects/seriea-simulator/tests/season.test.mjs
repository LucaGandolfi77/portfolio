import test from 'node:test';
import assert from 'node:assert/strict';
import { Rng } from '../js/engine/rng.js';
import { roundRobin, table, WEEKS, cupDraw } from '../js/season/calendar.js';
import * as S from '../js/season/season.js';
import { pack, unpack, save, load, KEY, BROKEN, MIGRATE } from '../js/season/save.js';
import { EVENTS } from '../js/data/events.js';
import { overall } from '../js/engine/people.js';

const ids = 'abcdefgh'.split('');
const store = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
function week(g) { const f = S.myFixture(g); if (g.event) S.choose(g, 0); if (f) S.applyMatch(g, f, S.delegate(g)); for (const _ of S.otherMatches(g)); return S.closeWeek(g); }

test('calendar: everyone meets everyone home and away, one match a round', () => {
  for (let s = 0; s < 40; s++) {
    const R = roundRobin(ids, new Rng(s)); assert.equal(R.length, 14); const pairs = new Set();
    for (const r of R) { assert.equal(new Set(r.flat()).size, 8); for (const [h, a] of r) pairs.add(h + a); } assert.equal(pairs.size, 56);
    for (const t of ids) { const home = R.map((r) => r.some((m) => m[0] === t)); assert.equal(home.filter(Boolean).length, 7); let run = 1; for (let i = 1; i < 14; i++) { run = home[i] === home[i - 1] ? run + 1 : 1; assert.ok(run <= 3, 'too many in a row'); } }
  }
  assert.equal(WEEKS.length, 18); assert.equal(WEEKS.filter((w) => w.type === 'C').length, 4);
});
test('table: points, goal difference, goals, head to head', () => {
  const T = table(['a', 'b', 'c'], [{ h: 'a', a: 'b', s: [2, 1] }, { h: 'b', a: 'c', s: [3, 0] }, { h: 'c', a: 'a', s: [1, 1] }]);
  assert.deepEqual(T.map((r) => r.id), ['a', 'b', 'c']); assert.equal(T[0].pts, 4); assert.equal(T[1].gf - T[1].ga, 2); assert.equal(T.reduce((n, r) => n + r.gf - r.ga, 0), 0); assert.deepEqual(T[0].form, ['w', 'd']);
  const h2h = table(['x', 'y', 'p', 'q'], [{ h: 'y', a: 'x', s: [1, 0] }, { h: 'x', a: 'p', s: [1, 0] }, { h: 'q', a: 'y', s: [1, 0] }]); assert.ok(h2h.findIndex((r) => r.id === 'y') < h2h.findIndex((r) => r.id === 'x'));
});
test('cup: the first round pairs the two leagues at the smaller ground', () => { const d = cupDraw(ids, ids.map((i) => i + '2'), new Rng(3)); assert.equal(new Set(d.flat()).size, 16); assert.ok(d.every(([h, a]) => h.endsWith('2') && !a.endsWith('2'))); });
test('two full seasons: every match played, one cup winner, two up and two down', () => {
  const g = S.newGame({ seed: 77 });
  for (let y = 0; y < 2; y++) {
    while (!S.seasonOver(g)) { week(g); for (const c of Object.values(g.clubs)) { assert.equal(S.eleven(g, c.id).filter(Boolean).length, 11, c.id); assert.ok(c.squad.every((p) => p.energy >= 0 && p.energy <= 100 && Number.isFinite(p.morale))); } assert.ok(g.cash >= 0); }
    assert.equal(g.results.filter((r) => r.comp === 'L').length, 112); assert.equal(g.results.filter((r) => r.comp === 'C').length, 15); for (const d of [1, 2]) assert.ok(S.standings(g, d).every((r) => r.p === 14));
    const s = S.finishSeason(g), cash = g.cash; assert.equal(S.finishSeason(g), s); assert.equal(g.cash, cash, 'the prize is paid once'); assert.ok(g.cup.winner); S.nextSeason(g);
    assert.equal(S.division(g, 1).length, 8); assert.equal(S.division(g, 2).length, 8); assert.ok(s.up.every((id) => g.clubs[id].d === 1) && s.down.every((id) => g.clubs[id].d === 2));
    for (const c of Object.values(g.clubs)) { assert.ok(c.squad.length >= 18 && c.squad.length <= 24, `${c.id} ${c.squad.length}`); assert.equal(new Set(c.squad.map((p) => p.num)).size, c.squad.length, 'shirt numbers'); assert.equal(new Set(c.squad.map((p) => p.id)).size, c.squad.length); }
  }
});
test('the same seed gives the same season; a save in the middle changes nothing', () => {
  const a = S.newGame({ seed: 5 }), first = S.newGame({ seed: 5 }); let b = first; for (let w = 0; w < 6; w++) { week(a); week(b); b = unpack(pack(b)).game; } assert.deepEqual(a.results, b.results); assert.equal(pack(a), pack(b));
});
test('market: no buying on credit, limits respected, money moves once', () => {
  const g = S.newGame({ seed: 8 }), n = S.mine(g).squad.length, p = g.market[0]; g.cash = p.ask - 1; assert.equal(S.buy(g, p.id), 'cash'); g.cash = p.ask + 10; assert.equal(S.buy(g, p.id), 'ok'); assert.equal(g.cash, 10); assert.equal(S.mine(g).squad.length, n + 1); assert.equal(S.buy(g, p.id), 'gone');
  const before = g.cash, price = S.offer(p); assert.equal(S.sell(g, p.id), 'ok'); assert.equal(g.cash, before + price); assert.ok(price < p.a.pas * 1e6);
  let r; for (let i = 0; i < 30; i++) { const q = S.mine(g).squad.find((x) => x.role !== 'GK'); r = S.sell(g, q.id); if (r !== 'ok') break; } assert.equal(r, 'few'); assert.equal(S.mine(g).squad.length, S.MIN_SQUAD);
});
test('buying and selling straight back never earns money', () => { for (let s = 0; s < 25; s++) { const g = S.newGame({ seed: s }); g.cash = 1e6; for (const p of g.market.slice(0, 4)) { const c = g.cash; assert.equal(S.buy(g, p.id), 'ok'); S.sell(g, p.id); assert.ok(g.cash <= c, `${p.last} ${g.cash - c}`); } } });
test('line-up: a banned or injured man is replaced, the others keep their place', () => { const g = S.newGame({ seed: 4 }); g.lineup = S.eleven(g, g.me).slice(); const out = g.lineup[5]; S.mine(g).squad.find((p) => p.id === out).ban = 1; const xi = S.eleven(g, g.me); assert.ok(!xi.includes(out)); assert.equal(new Set(xi).size, 11); assert.deepEqual(xi.filter((_, i) => i !== 5), g.lineup.filter((_, i) => i !== 5)); });
test('stories: both languages, every choice works, effects stay in range', () => {
  for (const e of EVENTS) { assert.equal(e.it.length, 2); assert.equal(e.en.length, 2); assert.ok(e.choices.length >= 2); e.choices.forEach((c, i) => { assert.ok(c.it && c.en && c.out.it && c.out.en); if (c.odds != null) assert.ok(c.bad && c.badOut); const g = S.newGame({ seed: 3 }); g.event = { id: e.id, who: S.mine(g).squad[6].id }; const r = S.choose(g, i); assert.ok(r.fx.length); assert.equal(g.event, null); assert.ok(g.cash >= 0); }); }
});
test('saves: round trip, migration, broken and newer files', () => {
  const s = store(), g = S.newGame({ seed: 6 }); assert.ok(save(g, s)); assert.deepEqual(load(s).game, JSON.parse(JSON.stringify(g))); const old = JSON.parse(pack(g)); delete old.v; delete old.trophies; const m = unpack(JSON.stringify(old)); assert.equal(m.game.v, S.VERSION); assert.deepEqual(m.game.trophies, []); assert.equal(Object.keys(MIGRATE).length, S.VERSION);
  s.setItem(KEY, '{"clubs":'); assert.equal(load(s).error, 'broken'); assert.equal(s.getItem(BROKEN), '{"clubs":'); assert.equal(unpack(JSON.stringify({ ...g, v: 99 })).error, 'newer'); assert.equal(unpack('null').error, 'broken'); assert.deepEqual(load(store()), {});
});
test('training: a young prospect improves, a finished player does not', () => { const g = S.newGame({ seed: 12 }), sq = S.mine(g).squad, y = sq[10], o = sq[11]; Object.assign(y, { age: 18, pot: Math.round(overall(y)) + 12 }); o.pot = Math.round(overall(o)); g.train = 'tecnica'; const a = overall(y), b = overall(o); for (let i = 0; i < 12; i++) week(g); assert.ok(overall(y) > a + 1); assert.ok(overall(o) < b + 1.5); });
