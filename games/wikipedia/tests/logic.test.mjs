import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../js/core/game.js';
import * as C from '../js/content.js';
import { rng, rank, shuffle } from '../js/core/rng.js';
import { Countdown } from '../js/core/timer.js';
import { mask, leaks, sentences, liveClues, sensitive, HIDDEN } from '../js/core/text.js';
import * as S from '../js/store.js';
import { T } from '../js/i18n.js';
import { fetchExtracts, resetLive } from '../js/live.js';

const LANGS = ['it', 'en'];
const mem = (init = {}) => { const m = new Map(Object.entries(init)); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), m }; };

test('timer: seconds are milliseconds, it pauses, and never fires on the first tick', () => {
  let now = 1000; const c = new Countdown(G.TIME.duel, { now: () => now }).start();
  assert.equal(G.TIME.duel, 12000);
  now += 100; assert.equal(c.expired, false); assert.equal(c.remaining(), 11900);
  c.pause(); now += 60000; assert.equal(c.remaining(), 11900);
  c.start(); now += 5950; assert.equal(c.ratio(), 5950 / 12000);
  now += 5950; assert.equal(c.expired, true); assert.equal(c.remaining(), 0);
});

test('scoring', () => {
  assert.equal(G.duelScore(true), 100); assert.equal(G.duelScore(false, 1), 0); assert.equal(G.duelScore(true, 1), 150); assert.equal(G.duelScore(true, 7), 150);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((n) => G.clueScore(n)), [100, 80, 60, 40, 20, 0]); assert.equal(G.clueScore(5, 1), 0);
  assert.equal(G.routeScore(3, 3), 100); assert.equal(G.routeScore(6, 3), 50); assert.equal(G.routeScore(3, 3, 2), 70); assert.equal(G.routeScore(90, 2), 10); assert.equal(G.routeScore(0, 3), 0);
});

test('every article has a measured read count and an address in both languages', () => {
  for (const a of C.ATLAS) for (const l of LANGS) { assert.ok(C.views[l](a.id) > 0, `${a.id} ${l}`); assert.ok(C.articleTitle(a.id, l)); }
});

test('duels: ten fair pairs, no article twice, no near-ties, harder and harder', () => {
  for (const l of LANGS) {
    let first = 0, last = 0;
    for (let i = 0; i < 80; i++) {
      const d = G.buildDuels(C.ATLAS, C.views[l], 'x' + i);
      assert.equal(d.length, 10);
      assert.equal(new Set(d.flatMap((p) => [p.a.id, p.b.id])).size, 20);
      for (const p of d) { assert.ok(p.ratio >= G.MIN_RATIO); assert.equal(p.winner, C.views[l](p.a.id) > C.views[l](p.b.id) ? 'a' : 'b'); }
      first += d[0].ratio; last += d[9].ratio;
    }
    assert.ok(first / last > 3, 'the gap narrows');
  }
});
test('duels: missing reads are unknown, never zero', () => {
  const pool = C.ATLAS.slice(0, 40), gone = new Set(pool.slice(0, 5).map((a) => a.id));
  const d = G.buildDuels(pool, (id) => (gone.has(id) ? null : C.views.it(id)), 's');
  assert.ok(d.length > 3); for (const p of d) assert.ok(!gone.has(p.a.id) && !gone.has(p.b.id));
});
test('duels: the right answer is not always on the same side', () => {
  let a = 0; for (let i = 0; i < 60; i++) for (const p of G.buildDuels(C.ATLAS, C.views.it, 'side' + i)) a += p.winner === 'a';
  assert.ok(a > 200 && a < 400, String(a));
});

test('identikit: five categories, six options of the same kind, the answer among them', () => {
  for (const l of LANGS) for (let i = 0; i < 60; i++) {
    const r = G.buildClues(C.CORE, 'c' + i, 5, { related: C.related(l) });
    assert.equal(r.length, 5); assert.equal(new Set(r.map((x) => x.article.cat)).size, 5);
    for (const x of r) {
      assert.equal(new Set(x.options.map((o) => o.id)).size, G.OPTIONS); assert.ok(x.options.includes(x.article));
      assert.ok(x.options.every((o) => o.cat === x.article.cat)); assert.equal(C.cluesOf(x.article.id, l).length, 4);
    }
  }
});
test('recently seen articles wait their turn', () => {
  const avoid = new Set(C.CORE.filter((_, i) => i % 2).map((a) => a.id));
  for (const x of G.buildClues(C.CORE, 'z', 5, { avoid })) assert.ok(!avoid.has(x.article.id));
});

test('route: every puzzle can be solved, from anywhere, in both languages', () => {
  for (const which of ['it', 'en', 'both']) {
    const g = C.graph(which);
    assert.ok(g.size > 120, `${which} ${g.size}`);
    for (const [id, list] of g) { assert.ok(list.length >= 1 && list.length <= G.MAX_LINKS, id); for (const t of list) assert.ok(g.has(t)); }
    for (const id of g.keys()) assert.equal(G.distances(g, id).size, g.size, `trap at ${id} (${which})`);
    for (const par of [2, 3, 4]) for (let i = 0; i < 40; i++) {
      const r = G.buildRoute(g, par, `r${i}`), p = G.shortestPath(g, r.from, r.to);
      assert.equal(p.length - 1, par); for (let k = 1; k < p.length; k++) assert.ok(g.get(p[k - 1]).includes(p[k]));
    }
  }
});
test('route: every link shown is a measured link of that language', () => {
  for (const l of LANGS) for (const [id, list] of C.graph(l)) { const real = new Set(C.linksOf(id, l)); for (const t of list) assert.ok(real.has(t)); }
});

test('daily: same for everyone, solvable, stable, spoiler free', () => {
  const src = { core: C.CORE, atlas: C.ATLAS, views: C.views, graph: C.graph('both'), related: C.related('en') };
  const seen = new Set();
  for (let i = 0; i < 40; i++) {
    const key = G.dayKey(new Date(2026, 11, 25 + i)), d = G.buildDaily(key, src);
    assert.equal(d.number, i + 1); assert.equal(d.duels.length, 4); assert.equal(d.clues.length, 2); assert.equal(d.route.par, 3);
    for (const p of d.duels) for (const l of LANGS) assert.equal(C.views[l](p.a.id) > C.views[l](p.b.id) ? 'a' : 'b', p.winner);
    const again = G.buildDaily(key, { ...src, atlas: [...C.ATLAS].reverse(), core: [...C.CORE].reverse() });
    const ids = (x) => JSON.stringify([x.duels.map((p) => [p.a.id, p.b.id]), x.clues.map((c) => c.article.id), x.route]);
    assert.equal(ids(again), ids(d), 'array order does not matter'); seen.add(ids(d));
  }
  assert.equal(seen.size, 40);
  const txt = G.shareText({ name: 'Lemma', number: 3, duels: [true, false], clues: [2, 0], route: { moves: 4, par: 3 }, score: 300, url: '', words: { duel: 'D', clues: 'I', route: 'P', points: 'p' } });
  assert.equal(txt, 'Lemma #3\nD 🟢⚪️\nI 🔎2 ⚪️\nP 🔗4/3\n300 p');
});
test('the day follows the local calendar', () => {
  assert.equal(G.dayKey(new Date(2027, 0, 1, 0, 0, 1)), '2027-01-01'); assert.equal(G.dayKey(new Date(2026, 11, 31, 23, 59, 59)), '2026-12-31');
  assert.equal(G.dayNumber('2027-03-29') - G.dayNumber('2027-03-28'), 1);
});

test('masking: accents, brackets, inflections, parts of names, numbers', () => {
  assert.equal(mask('Venezia è una città; i veneziani la amano.', 'Venezia'), `${HIDDEN} è una città; i ${HIDDEN} la amano.`);
  assert.equal(mask('Saturno è il sesto pianeta.', 'Saturno (astronomia)'), `${HIDDEN} è il sesto pianeta.`);
  assert.equal(mask('Leonardo di ser Piero da Vinci fu un artista.', 'Leonardo da Vinci'), `${HIDDEN} di ser Piero da ${HIDDEN} fu un artista.`);
  assert.equal(mask('The blue whale and other whales.', 'Blue whale'), `The ${HIDDEN} and other ${HIDDEN}.`);
  assert.equal(mask('Il Mobius è un nastro di Möbius.', 'Nastro di Möbius').includes('bius'), false);
  assert.equal(mask('Apollo 11 landed; Apollo 12 followed.', 'Apollo 11').includes('11'), true, 'short numbers stay: they are common');
  assert.deepEqual(leaks('The harbour of the city', 'The Four Seasons'), []);
  assert.ok(leaks('il telescopio più grande', 'Telescopio').length);
});
test('live text: split, masked, refused when sensitive or thin', () => {
  const t = 'Kintsugi (金継ぎ, "golden joinery") is the Japanese art of repairing broken pottery with lacquer. It treats breakage as part of the history of an object. As a philosophy kintsugi is close to the idea of beauty in the flawed. Collectors became enamoured of the new art over the centuries.';
  assert.equal(sentences(t).length, 4); assert.ok(!sentences(t)[0].includes('金'));
  const c = liveClues(t, 'en', 'Kintsugi'); assert.equal(c.length, 3); for (const x of c) assert.deepEqual(leaks(x, 'Kintsugi'), []);
  assert.ok(c[2].startsWith(HIDDEN));
  assert.equal(liveClues('Too short.', 'en', 'X'), null); assert.ok(sensitive('He was murdered in 1901')); assert.ok(sensitive('Fu una strage')); assert.ok(!sensitive('A small bird of New Zealand'));
});
test('live requests: batched, follow continue, back off on 429', async () => {
  globalThis.localStorage = mem(); resetLive();
  const calls = []; const answer = (body, status = 200, headers = {}) => ({ ok: status < 400, status, headers: { get: (k) => headers[k] ?? null }, json: async () => body });
  const doFetch = async (u) => { calls.push(String(u)); return calls.length === 1 ? answer({ continue: { excontinue: 1 }, query: { pages: [{ title: 'A', extract: 'aa' }, { title: 'B' }] } }) : answer({ query: { pages: [{ title: 'A' }, { title: 'B', extract: 'bb' }] } }); };
  const r = await fetchExtracts('en', ['A', 'B'], { doFetch, now: () => 1e6 });
  assert.equal(calls.length, 2); assert.ok(calls[1].includes('excontinue=1')); assert.equal(r.get('B').text, 'bb'); assert.ok(!/mail|@/.test(calls[0]));
  await fetchExtracts('en', ['A', 'B'], { doFetch, now: () => 1e6 }); assert.equal(calls.length, 2, 'cached');
  let hits = 0; const busy = async () => { hits++; return answer({}, 429, { 'retry-after': '120' }); };
  assert.equal((await fetchExtracts('en', ['C'], { doFetch: busy, now: () => 1e6 })).size, 0);
  await fetchExtracts('en', ['C'], { doFetch: busy, now: () => 1e6 + 119000 }); assert.equal(hits, 1);
  await fetchExtracts('en', ['C'], { doFetch: busy, now: () => 1e6 + 121000 }); assert.equal(hits, 2);
  delete globalThis.localStorage;
});

test('store: old records are kept and shown, new ones separate', () => {
  const old = JSON.stringify({ quiz: { normal: { score: 2400, rounds: 12, date: '2026-12-04T10:00:00Z' } }, classic: { expert: { score: 0 } } });
  const st = mem({ wiki_game_records_v1: old, site_lang: 'en' });
  assert.deepEqual(S.oldRecords(st), [{ mode: 'quiz', preset: 'normal', score: 2400, date: '2026-12-04T10:00:00Z' }]);
  const s = S.load(st); assert.equal(s.settings.lang, 'en'); assert.equal(s.settings.timer, false);
  assert.equal(S.record(s, 'duel', 700, 1000, '2026-12-25'), true); assert.equal(S.record(s, 'duel', 600, 1000, '2026-12-26'), false); assert.equal(s.records.duel.score, 700);
  assert.deepEqual(S.discover(s, ['pi', 'dna'], 'd1'), ['pi', 'dna']); assert.deepEqual(S.discover(s, ['pi'], 'd2'), []); assert.equal(s.found.pi, 'd1');
  S.save(s, st); const back = S.load(st); assert.deepEqual(back.records, s.records); assert.deepEqual(back.found, s.found); assert.equal(st.getItem('wiki_game_records_v1'), old);
  assert.equal(S.load(mem({ 'wikipedia-game:v2': '{broken' })).v, 2); assert.equal(S.oldRecords(mem({ wiki_game_records_v1: '[]' })).length, 0);
});
test('both languages have the same interface texts', () => {
  assert.deepEqual(Object.keys(T.it).sort(), Object.keys(T.en).sort());
  for (const k in T.it) { const v = (s) => JSON.stringify((JSON.stringify(s).match(/\{\w\}/g) || []).sort()); assert.equal(v(T.it[k]), v(T.en[k]), k); }
});
test('seeded choices', () => {
  const a = rng('s'), b = rng('s'); assert.equal(a(), b()); assert.equal(shuffle([1, 2, 3, 4], rng(1)).length, 4);
  const it = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]; assert.deepEqual(rank(it, 'k'), rank([...it].reverse(), 'k'));
});
