/* Dietro il Banco — logic tests. Run: node games/dietro-il-banco/test/logic-test.mjs */
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, eq, ok, summary } from '../../_kit/test-harness.js';
import { BOTTLES, BOTTLE, GLASS, GARNISH, RECIPES, RECIPE, LEVELS, TOOL_FOR, WORK } from '../js/data.js';
import * as B from '../js/bar.js';
import { judge, evening, starsOf } from '../js/judge.js';
import * as E from '../js/evening.js';
import { STRINGS } from '../js/strings.js';
import { SPOTS, SPOT_SIZE } from '../js/scene.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const results = [];
const t = (name, fn) => results.push(test(name, fn));

t('the back bar has exactly the thirteen bottles asked for', () => {
  eq(BOTTLES.length, 13);
  eq(BOTTLES.map((b) => b.id).sort().join(), ['vermouth-rosso', 'vermouth-bianco', 'bourbon', 'bitter', 'gin', 'vodka', 'spumante', 'champagne', 'soda', 'limone', 'zucchero', 'lime', 'triple-sec'].sort().join());
});

t('every recipe uses only those bottles, real glasses and garnishes', () => {
  for (const r of RECIPES) {
    ok(GLASS[r.glass], r.id); ok(TOOL_FOR[r.method], r.id);
    for (const [id, cl] of [...r.parts, ...r.top]) { ok(BOTTLE[id], `${r.id} ${id}`); ok(cl > 0 && cl <= 12, `${r.id} ${id}`); }
    if (r.garnish) ok(GARNISH[r.garnish], r.id);
    const vol = [...r.parts, ...r.top].reduce((s, [, cl]) => s + cl, 0);
    ok(vol <= GLASS[r.glass].cap * (r.ice ? 0.75 : 1) + 0.01, `${r.id} fits its glass`);
  }
});

t('the first evening is the Italian aperitivo, and every evening exists', () => {
  eq(LEVELS[0].it, 'Aperitivo italiano');
  eq(LEVELS[0].en, 'Italian aperitivo');
  ok(LEVELS[0].guided && LEVELS[0].doses);
  for (const lv of LEVELS) for (const id of lv.recipes) ok(RECIPE[id], `${lv.id} ${id}`);
  for (const id of LEVELS[0].recipes) ok(RECIPE[id].parts.some(([b]) => b === 'bitter'), `${id} is a bitter aperitivo`);
});

t('a perfect drink scores 100 and three stars, every recipe', () => {
  for (const r of RECIPES) {
    const res = judge(r, B.perfect(r));
    eq(res.score, 100, `${r.id}: ${JSON.stringify(res.notes)}`);
    eq(res.stars, 3);
  }
});

t('the guided steps lead to a perfect drink', () => {
  for (const r of RECIPES) {
    const b = B.newBar();
    for (let i = 0; i < 40; i++) {
      const s = B.nextStep(r, b);
      if (s.kind === 'serve') break;
      if (s.kind === 'glass') B.pickGlass(b, s.id);
      else if (s.kind === 'ice') B.toggleIce(b);
      else if (s.kind === 'tool') B.pickTool(b, s.id);
      else if (s.kind === 'bottle') { B.take(b, s.id); const have = (b.inTool[s.id] || 0) + (b.inGlass[s.id] || 0); B.pour(b, s.cl - have); b.hand = null; }
      else if (s.kind === 'work') B.work(b, WORK[r.method].full * 0.8);
      else if (s.kind === 'strain') B.strain(b);
      else if (s.kind === 'garnish') B.garnish(b, s.id);
    }
    eq(B.nextStep(r, b).kind, 'serve', r.id);
    eq(judge(r, b).score, 100, r.id);
  }
});

t('mistakes cost what they should', () => {
  const r = RECIPE.negroni;
  const b = B.perfect(r);
  b.glass = 'coppetta';
  ok(judge(r, b).notes.some((n) => n.key === 'glass'));
  const c = B.perfect(r);
  c.inGlass.gin = 6;
  const res = judge(r, c);
  ok(res.notes.some((n) => n.key === 'tooMuch' && n.bottle === 'gin') && res.score < 100);
  const d = B.perfect(r);
  d.inGlass.vodka = 2;
  ok(judge(r, d).notes.some((n) => n.key === 'extra'));
  eq(judge(r, B.newBar()).score, 0, 'nothing served');
});

t('soda in the shaker is a mistake; soda after straining is right', () => {
  const r = RECIPE['gin-fizz'];
  const b = B.newBar();
  B.pickGlass(b, r.glass); B.pickTool(b, 'shaker');
  for (const [id, cl] of [...r.parts, ...r.top]) { B.take(b, id); B.pour(b, cl); }
  b.hand = null; B.work(b, 3); B.strain(b); B.garnish(b, r.garnish);
  ok(judge(r, b).notes.some((n) => n.key === 'fizzShaken'));
  eq(judge(r, B.perfect(r)).score, 100);
});

t('shaking too little or too long shows', () => {
  const r = RECIPE.gimlet;
  const b = B.perfect(r);
  b.worked = 0.2;
  ok(judge(r, b).notes.some((n) => n.key === 'underShake'));
  b.worked = 2;
  ok(judge(r, b).notes.some((n) => n.key === 'watered'));
});

t('many small pours add up exactly', () => {
  const b = B.newBar();
  B.pickGlass(b, 'coppetta'); B.pickTool(b, 'shaker'); B.take(b, 'zucchero');
  for (let i = 0; i < 60; i++) B.pour(b, 1.5 / 60);
  ok(Math.abs(b.inTool.zucchero - 1.5) < 1e-9, String(b.inTool.zucchero));
});

t('the counter refuses what makes no sense', () => {
  const b = B.newBar();
  B.take(b, 'gin');
  eq(B.pour(b, 3), null, 'no glass, no tool');
  B.pickGlass(b, 'tumbler-basso'); B.pickTool(b, 'glass');
  eq(B.pour(b, 3), 'glass');
  ok(!B.pickGlass(b, 'flute'), 'cannot change a glass with gin in it');
  ok(!B.pickTool(b, 'shaker'));
  B.pour(b, 999);
  ok(B.total(b.inGlass) <= GLASS['tumbler-basso'].cap + 0.01, 'a glass overflows, it does not grow');
});

t('evenings: every order once, passing unlocks the next, best stars kept', () => {
  const ev = E.newEvening(1, E.seeded(7));
  eq(ev.orders.length, 6);
  eq(new Set(ev.orders.map((o) => o.recipe)).size, 6);
  const save = { ...E.DEFAULTS, best: {} };
  for (const o of ev.orders) E.record(ev, judge(RECIPE[o.recipe], B.perfect(RECIPE[o.recipe])));
  const out = E.close(save, ev);
  ok(out.passed); eq(out.stars, 3); eq(save.unlocked, 2); eq(save.best[1], 3);
  const bad = E.newEvening(2, E.seeded(3));
  for (let i = 0; i < 6; i++) E.record(bad, { stars: i < 3 ? 2 : 0, tip: 0, score: 0, notes: [] });
  ok(!E.close(save, bad).passed); eq(save.unlocked, 2); eq(save.best[2], 0);
  eq(evening([{ stars: 1, tip: 1 }, { stars: 1, tip: 1 }, { stars: 1, tip: 1 }, { stars: 1, tip: 1 }], 6).passed, true);
  eq(starsOf(84), 2);
});

t('bottles on the shelf do not overlap and stay clear of Nino’s head', () => {
  const list = Object.entries(SPOTS);
  for (const [a, p] of list) for (const [b, q] of list) if (a < b && p.y === q.y) ok(Math.abs(p.x - q.x) >= SPOT_SIZE.w, `${a} ${b}`);
  for (const [id, p] of list) if (p.y > 150) ok(Math.abs(p.x - 180) > 52, id);
});

const keys = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? keys(v, `${p}${k}.`) : [`${p}${k}`]));
t('Italian and English interface match', () => {
  eq(keys(STRINGS.it).sort().join(), keys(STRINGS.en).sort().join());
  for (const r of RECIPES) ok(r.it && r.en);
});

const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
t('the service worker precaches every file', () => {
  const sw = readFileSync(join(ROOT, 'sw.js'), 'utf8');
  for (const f of [...walk(join(ROOT, 'js')), ...walk(join(ROOT, 'icons'))]) ok(sw.includes(`'./${relative(ROOT, f)}'`), relative(ROOT, f));
});

summary(results.filter(Boolean).length, results.length);
