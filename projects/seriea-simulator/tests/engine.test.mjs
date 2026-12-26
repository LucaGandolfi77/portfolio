import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { Rng } from '../js/engine/rng.js';
import { Moment } from '../js/engine/moment.js';
import { Match, simulate, shootoutDone } from '../js/engine/match.js';
import { makeSquad, pickEleven, overall, resetNames } from '../js/engine/people.js';
import { PLANS, PLAN_IDS, SHAPES, SHAPE_IDS, planEdge } from '../js/engine/tactics.js';
import { Policy, autoplay } from '../js/engine/policy.js';
import { readAttack, GAIN } from '../js/engine/gesture.js';
import { attackView } from '../tools/thumb.mjs';
import { quickMatch, LESSONS } from '../js/quick.js';
import { CLUBS, strips } from '../js/data/clubs.js';
import { TABLE } from '../js/ui/i18n.js';

const sideOf = (seed, lv, o = {}) => { resetNames(); const squad = makeSquad(new Rng(seed), 's' + seed, lv), shape = o.shape || '4-3-3'; return { club: 's' + seed, squad, shape, plan: o.plan || 'palleggio', lineup: pickEleven(squad, shape), brain: o.brain ?? 0.6 }; };
const teams = new Match({ seed: 5, home: sideOf(10, 60), away: sideOf(11, 60) }), sideTeam = (i) => teams.team(i);
const play = (seed, a = 62, b = 62, oa, ob, m = {}) => simulate(new Match({ seed, home: sideOf(seed * 2, a, oa), away: sideOf(seed * 2 + 1, b, ob), ...m }));

test('plans: each beats two and loses to two', () => { for (const p of PLAN_IDS) { assert.equal(PLANS[p].beats.length, 2); assert.equal(PLAN_IDS.filter((q) => PLANS[q].beats.includes(p)).length, 2); assert.equal(planEdge(p, p), 0); for (const q of PLAN_IDS) assert.equal(planEdge(p, q) + planEdge(q, p), 0); } });
test('shapes: eleven places, one goalkeeper', () => { for (const s of SHAPE_IDS) { assert.equal(SHAPES[s].length, 11); assert.equal(SHAPES[s].filter((x) => x[0] === 'GK').length, 1); } });
test('the same seed plays the same match', () => { const a = play(9), b = play(9); assert.deepEqual(a.score, b.score); assert.deepEqual(a.sides[0].st, b.sides[0].st); });
test('matches: believable scores, stronger teams win more, numbers agree', () => {
  let goals = 0, strong = 0, weak = 0; const N = 60;
  for (let s = 1; s <= N; s++) { const m = play(s, 68, 58, {}, {}, { neutral: true }); goals += m.score[0] + m.score[1]; if (m.winner === 0) strong++; if (m.winner === 1) weak++; m.sides.forEach((q, i) => { assert.equal(q.goals, m.score[i]); assert.ok(q.st.on <= q.st.shots); assert.ok(q.scorers.length <= q.goals); assert.ok(q.lineup.filter(Boolean).length >= 7); assert.ok(q.subs <= 5); }); }
  assert.ok(goals / N > 1.5 && goals / N < 4, `${goals / N}`); assert.ok(strong > weak * 2, `${strong} ${weak}`);
});
test('the plan decides the kind of attack, free kicks never take over', () => { // a missing weight once became NaN and left only free kicks
  const main = { palleggio: 'manovra', pressing: 'recupero', ripartenza: 'contropiede', lanci: 'lancio', fasce: 'fascia' };
  for (const plan of PLAN_IDS) { const k = {}; let n = 0; for (let s = 1; s <= 24; s++) { const st = play(s, 62, 62, { plan }, { plan: PLAN_IDS[s % 5] }).sides[0].st; for (const [q, v] of Object.entries(st.kinds)) { k[q] = (k[q] || 0) + v; n += v; } assert.ok(!(st.kinds.punizione > 5), `${plan} ${s}: ${st.kinds.punizione}`); } assert.ok((k.punizione || 0) / n < 0.12, `${plan} ${k.punizione}/${n}`); assert.equal(Object.entries(k).sort((a, b) => b[1] - a[1])[0][0], main[plan]); // coaches may change plan, so only the most frequent kind is certain
  }
});
test('knock-out matches always have a winner', () => { for (let s = 1; s <= 25; s++) { const m = play(s, 62, 62, {}, {}, { knockout: true }); assert.ok(m.winner === 0 || m.winner === 1); if (m.score[0] === m.score[1]) assert.notEqual(m.pens[0], m.pens[1]); } });
test('shoot-out ends as soon as it is decided', () => { assert.ok(!shootoutDone([1, 1], [2, 2])); assert.ok(shootoutDone([3, 0], [3, 3])); assert.ok(!shootoutDone([5, 5], [5, 5])); assert.ok(shootoutDone([6, 5], [6, 6])); assert.ok(!shootoutDone([6, 5], [6, 5])); });
test('moments: always finish, stay finite, skill matters', () => {
  const run = (vision, n) => { let g = 0; for (let s = 1; s <= n; s++) { const a = sideOf(1, 62), b = sideOf(2, 62), M = new Match({ seed: s, home: a, away: b }), m = new Moment({ kind: ['manovra', 'fascia', 'contropiede', 'lancio'][s % 4], seed: s, att: M.team(0), def: M.team(1), minute: 30 }); autoplay(m, new Policy(new Rng(s), vision)); assert.ok(m.done, 'finished'); for (const p of m.players) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y)); if (m.done.type === 'goal') g++; } return g / n; };
  const sharp = run(0.95, 160), blind = run(0.02, 160); assert.ok(sharp > blind * 1.5, `${sharp} ${blind}`);
});
test('policy exists for both sides', () => { assert.equal(typeof new Policy(new Rng(1), 0.5).attack, 'function'); });
test('quick match and lessons are well formed', () => { const q = quickMatch({ home: 'borgorivo', away: 'cimadoro', side: '1', even: '1' }, 4); assert.equal(q.me, 1); assert.equal(q.match.human, 1); assert.equal(LESSONS.length, 5); for (const l of LESSONS) assert.ok(TABLE[l.text]); });
test('clubs: sixteen, unique, kits that never clash', () => {
  assert.equal(CLUBS.length, 16); assert.equal(CLUBS.filter((c) => c.d === 1).length, 8); for (const k of ['id', 'name']) assert.equal(new Set(CLUBS.map((c) => c[k])).size, 16);
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); for (const a of CLUBS) { assert.equal(CLUBS.find((c) => c.id === a.rival).rival, a.id); for (const b of CLUBS) if (a !== b) { const [x, y] = strips(a, b), p = rgb(x.a), q = rgb(y.a); assert.ok(Math.hypot(...p.map((v, i) => v - q[i])) > 125, `${a.id} ${b.id}`); } }
});
test('texts: two languages, same placeholders, every key used exists', () => {
  const ph = (s) => (s.match(/\{\w+\}/g) || []).sort().join(); for (const [k, v] of Object.entries(TABLE)) { assert.equal(v.length, 2, k); assert.ok(v[0] && v[1], k); assert.equal(ph(v[0]), ph(v[1]), k); }
  const root = new URL('../js/', import.meta.url), files = readdirSync(root, { recursive: true }).filter((f) => f.endsWith('.js')); const miss = new Set(); for (const f of files) for (const m of readFileSync(new URL(f, root), 'utf8').replace(/^\s*\/\/.*$/gm, '').matchAll(/\bt\('([\w.]+)'(?=[,)])/g)) if (!TABLE[m[1]] && !m[1].endsWith('.')) miss.add(m[1]); assert.deepEqual([...miss], []);
});
test('offline list: every file exists and every module is listed', () => {
  const root = new URL('../', import.meta.url), sw = readFileSync(new URL('sw.js', root), 'utf8'), list = [...sw.matchAll(/^ {2}'([^']+)',$/gm)].map((m) => m[1]); for (const f of list) assert.ok(existsSync(new URL(f === './' ? 'index.html' : f, root)), f); for (const dir of ['js', 'assets', 'icons']) for (const f of readdirSync(new URL(dir + '/', root), { recursive: true })) if (/\.\w+$/.test(f)) assert.ok(list.includes(`./${dir}/${f}`), f);
});
test('no real names left in the page', () => { for (const f of ['index.html', 'manifest.webmanifest']) assert.ok(!/serie a\b|juventus|inter\b|milan\b|napoli/i.test(readFileSync(new URL('../' + f, import.meta.url), 'utf8')), f); });
test('shots: the whole goal can be aimed at, the same from both wings and from the front', () => {
  const kind = (x, y, gx, z) => { const m = new Moment({ kind: 'manovra', seed: 5, att: sideTeam(0), def: sideTeam(1), minute: 20 }); m.carrier.x = m.ball.x = x; m.carrier.y = m.ball.y = y;
    const v = attackView(m.ball, 0.55), a = v.toScreen(x, 0.1, y), b = v.toScreen(gx, z, 52.5), g = { x0: 195, y0: 690, x: 195, y: 690, path: [[195, 690]], goal: null }; let r; for (let i = 1; i <= 8; i++) { g.x = 195 + (b.x - a.x) / GAIN * i / 8; g.y = 690 + (b.y - a.y) / GAIN * i / 8; g.path.push([g.x, g.y]); r = readAttack(m, g, v); } return r.kind; };
  for (const x of [0, 14, 22, -14, -22]) for (const y of [36, 44, 50]) for (const gx of [-3, 0, 3]) for (const z of [0.4, 1.8]) assert.equal(kind(x, y, gx, z), 'shot', `${x},${y} -> ${gx},${z}`);
});
