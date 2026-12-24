/* Game-layer tests: save migration, championship transitions, stakes, daily, minigame rules, content. node tests/game-test.mjs */
import assert from 'node:assert/strict';
import { migrate, createStore, defaults, KEY, OLD_KEY, START_GRAINS, MIGRATION_CAP } from '../js/game/save.js';
import * as C from '../js/game/career.js';
import { dailyFor, dailyConfig, dailyScore, MODIFIERS } from '../js/game/daily.js';
import { GAMES } from '../js/game/minigames.js';
import { createTutorial, tutorialBot } from '../js/game/tutorial.js';
import { createFight, step, runFight } from '../js/sim/fight.js';
import { makeAI } from '../js/sim/ai.js';
import { makeRng } from '../js/sim/rng.js';
import { ROOSTERS, PLAYABLE, GEAR, STAT_CAP } from '../js/content/roosters.js';
import { STR } from '../js/content/strings.js';
import { rivalsFor, RIVAL_LINES, SCENES, BOUTS } from '../js/content/story.js';

let passed = 0;
const test = (name, fn) => { try { fn(); passed++; } catch (e) { console.error('FAIL', name); throw e; } };
const memStorage = (init = {}) => { const m = new Map(Object.entries(init)); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m }; };

test('fresh save has defaults and stakes off', () => {
  const { data, migrated } = migrate(null, null);
  assert.equal(migrated, false); assert.equal(data.grains, START_GRAINS); assert.equal(data.settings.stakes, false);
});
test('v1 save migrates: credits clamped, record kept, notice set', () => {
  const rich = migrate(null, JSON.stringify({ wallet: 99999, wins: 4, losses: 2 })).data;
  assert.equal(rich.grains, MIGRATION_CAP); assert.equal(rich.totals.wins, 4); assert.equal(rich.totals.fights, 6); assert.equal(rich.notice.type, 'migrated');
  const poor = migrate(null, JSON.stringify({ wallet: 3 })).data;
  assert.equal(poor.grains, START_GRAINS);
});
test('corrupt saves fall back to defaults', () => {
  assert.equal(migrate('{oops', 'not json').data.grains, START_GRAINS);
  assert.equal(migrate(null, JSON.stringify({ wallet: 'lots' })).data.grains, START_GRAINS);
});
test('v2 save loads and fills new settings', () => {
  const raw = JSON.stringify({ v: 2, grains: 321, settings: { left: true } });
  const { data } = migrate(raw, JSON.stringify({ wallet: 1000 }));
  assert.equal(data.grains, 321); assert.equal(data.settings.left, true); assert.equal(data.settings.difficulty, 'normal');
});
test('store writes v2 and leaves the old key alone', () => {
  const st = memStorage({ [OLD_KEY]: JSON.stringify({ wallet: 300 }) });
  const s = createStore(st);
  assert.equal(s.data.grains, 300); assert.ok(st.m.has(KEY)); assert.ok(st.m.has(OLD_KEY));
  assert.equal(createStore(st).data.notice.type, 'migrated');   // second load reads v2, not v1 again
  s.reset(); assert.equal(s.data.grains, START_GRAINS); assert.equal(s.data.tutorialDone, true);
});

const play = (id = 'pepe') => { const save = defaults(); save.career = C.newCareer(id); return save; };
test('career: five rivals, boss last, no self-fight', () => {
  for (const r of PLAYABLE) { const rv = rivalsFor(r.id); assert.equal(rv.length, BOUTS); assert.equal(rv.at(-1), 'corona'); assert.ok(!rv.includes(r.id)); assert.equal(new Set(rv).size, BOUTS); }
});
test('career: training medals and the stat cap', () => {
  const save = play(); const c = save.career;
  assert.equal(c.trainingLeft, C.TRAININGS_PER_GAP);
  assert.deepEqual(C.applyTraining(c, 'power', 0.9), { medal: 'gold', gained: 3 });
  assert.equal(C.applyTraining(c, 'power', 0.1).medal, 'bronze');
  assert.equal(c.trainingLeft, 0);
  for (let i = 0; i < 10; i++) C.applyTraining(c, 'power', 1);
  assert.equal(c.stats.power, STAT_CAP);
});
test('career: wins advance, losses retry, cup at the end', () => {
  const save = play(); const c = save.career;
  const g0 = save.grains;
  C.finishBout(save, { won: false });
  assert.equal(c.bout, 0); assert.equal(c.losses, 1); assert.ok(c.trainingLeft >= 1); assert.equal(save.grains, g0 + 15);
  for (let b = 0; b < BOUTS; b++) { const r = C.finishBout(save, { won: true, ko: b === 0 }); assert.equal(r.finished, b === BOUTS - 1); }
  assert.ok(c.done); assert.deepEqual(save.cupsWon, ['pepe']); assert.equal(save.totals.kos, 1);
  assert.equal(save.grains, g0 + 15 + C.BOUT_REWARD.reduce((a, b) => a + b, 0) + C.KO_BONUS);
});
test('career: bout config grows the rival and the boss gets +2', () => {
  const save = play(); const c = save.career;
  const cfg0 = C.boutConfig(c, 'normal', 5); c.bout = 4; const cfg4 = C.boutConfig(c, 'hard', 5);
  assert.equal(cfg0.b.stats.power, 0); assert.equal(cfg4.b.id, 'corona'); assert.equal(cfg4.b.stats.power, 8);
  assert.notEqual(cfg0.seed, cfg4.seed);
});
test('stakes are optional, fixed odds, never below zero', () => {
  const save = play(); save.grains = 100;
  assert.equal(C.placeStake(save, 'win', 0), null); assert.equal(C.placeStake(save, 'bogus', 10), null);
  const s = C.placeStake(save, 'ko', 500); assert.equal(s.amount, 100);
  assert.equal(C.settleStake(save, s, { won: true, ko: true }), 200); assert.equal(save.grains, 300);
  assert.equal(C.settleStake(save, { goal: 'perfect', amount: 300 }, { won: true, roundsLost: 1 }), -300); assert.equal(save.grains, 0);
  assert.equal(C.settleStake(save, null, { won: true }), 0);
});
test('Granny Hen tops up a broke player for free', () => {
  const save = play(); save.grains = 5; assert.equal(C.nonnaCheck(save), C.NONNA_GIFT); assert.equal(save.grains, 65); assert.equal(C.nonnaCheck(save), 0);
});
test('shop: buy once, need the grains, wear toggles one per slot', () => {
  const save = play(); save.grains = 1000; const c = save.career;
  const [a1, a2] = Object.keys(GEAR).filter((k) => GEAR[k].slot === 'a');
  assert.ok(C.buyGear(save, a1)); assert.ok(!C.buyGear(save, a1)); assert.ok(C.buyGear(save, a2));
  C.wear(c, a1); C.wear(c, a2); assert.deepEqual(C.wornGear(c), [a2]); C.wear(c, a2); assert.deepEqual(C.wornGear(c), []);
  save.grains = 0; assert.ok(!C.buyGear(save, Object.keys(GEAR).find((k) => !save.gearOwned.includes(k))));
});
test('daily: same date same challenge, valid fighters, config runs', () => {
  const d1 = dailyFor(new Date(2026, 11, 23)), d2 = dailyFor(new Date(2026, 11, 23, 22)), d3 = dailyFor(new Date(2026, 11, 24));
  assert.deepEqual(d1, d2); assert.notEqual(d1.day, d3.day);
  const seen = new Set();
  for (let i = 0; i < 60; i++) { const d = dailyFor(new Date(2026, 0, 1 + i)); assert.notEqual(d.me, d.rival); assert.ok(MODIFIERS[d.modKey]); seen.add(d.modKey); }
  assert.equal(seen.size, Object.keys(MODIFIERS).length);
  const cfg = dailyConfig(d1);
  const f = runFight({ ...cfg, gearDefs: GEAR }, makeAI({ skill: 'normal', seed: 1 }), makeAI({ skill: 'normal', seed: 2 }));
  const sc = dailyScore(f, 0); assert.ok(Number.isFinite(sc) && sc >= 0); if (f.winner === 0) assert.ok(sc >= 1000);
});
test('minigames: the bot scores well, doing nothing scores low', () => {
  for (const [id, G] of Object.entries(GAMES)) {
    const run = (useBot) => {
      const s = G.init(makeRng(7)); const dt = 1 / 60;
      for (let time = 0; time < G.duration && !G.over?.(s); time += dt) {
        if (useBot) { const b = G.bot(s, time); if (b === 'guard+') s.guard = true; else if (b === 'guard-') s.guard = false; else if (b) G.press?.(s, b, time); }
        G.tick?.(s, time, dt);
      }
      return G.score(s);
    };
    const good = run(true), idle = run(false);
    assert.ok(good >= 0.6, `${id} bot ${good}`); assert.ok(idle <= 0.5, `${id} idle ${idle}`); assert.ok(good <= 1 && idle >= 0);
  }
});
test('minigames: spamming does not win', () => {
  const G = GAMES.power; const s = G.init(makeRng(3));
  for (let time = 0; time < G.duration; time += 0.05) G.press(s, 'tap', time);
  assert.ok(G.score(s) < 0.6, `spam ${G.score(s)}`);
  const D = GAMES.speed; const d = D.init(makeRng(3));
  for (let time = 0; time < D.duration; time += 1 / 60) { D.press(d, 'dodge', time); D.tick(d, time); }
  assert.ok(D.score(d) < 0.6, `dodge spam ${D.score(d)}`);
});
const runTutorial = (player, limit = 60 * 240) => {
  const tut = createTutorial();
  const f = createFight({ seed: 11, roundTicks: 60 * 60 * 30, a: { id: 'pepe' }, b: { id: 'ovidio' }, gearDefs: GEAR });
  const bot = player(tut);
  for (let i = 0; i < limit && !tut.state.finished && f.phase !== 'over'; i++) {
    step(f, [bot(f, 0), tut.teacher(f, 1)]);
    for (const e of f.events) tut.onEvent(e);
    tut.onTick(f);
  }
  return { tut, f };
};
test('tutorial: the bot completes every step, nobody is knocked out', () => {
  const { tut, f } = runTutorial(tutorialBot);
  assert.ok(tut.state.finished, `stuck at ${tut.current()?.id}`); assert.notEqual(f.phase, 'over');
});
test('tutorial: a sloppy player (late or early by a few ticks) still gets through', () => {
  const rng = makeRng(5);
  const sloppy = (tut) => { const good = tutorialBot(tut); return (f, side) => {
    const step = tut.current(); const op = f.fighters[1 - side]; const left = op.state === 'windup' ? op.windupLen - op.t : 99;
    if (step?.id === 'dodge' || (step?.id === 'punish' && op.state !== 'exposed')) return left === 2 + rng.int(6) ? { dodge: 1 } : {};
    if (step?.id === 'interrupt') return op.state === 'windup' && op.t === 2 + rng.int(8) ? { jab: true } : {};
    return good(f, side);
  }; };
  const { tut } = runTutorial(sloppy, 60 * 600);
  assert.ok(tut.state.finished, `stuck at ${tut.current()?.id}`);
});
test('content: strings exist in both languages, lines for every rival', () => {
  const it = Object.keys(STR.it), en = Object.keys(STR.en);
  assert.deepEqual(it.filter((k) => !STR.en[k]), []); assert.deepEqual(en.filter((k) => !STR.it[k]), []);
  for (const r of ROOSTERS) { assert.ok(r.bio?.it && r.bio?.en, r.id); if (r.id !== 'pepe' || RIVAL_LINES[r.id]) for (const k of ['pre', 'win', 'lose']) assert.ok(RIVAL_LINES[r.id]?.[k]?.it && RIVAL_LINES[r.id]?.[k]?.en, `${r.id}.${k}`); }
  for (const k of ['intro', 'ending']) assert.ok(SCENES[k]);
});
test('content: no betting-ring or injury words in player-facing text', () => {
  const text = JSON.stringify([STR, ROOSTERS.map((r) => [r.bio, r.style]), RIVAL_LINES, SCENES]).toLowerCase();
  for (const w of ['blood', 'sangue', 'spur', 'sperone', 'lama', 'blade', 'scommess', 'betting', 'bookmaker', 'allibratore', 'death', 'morte']) assert.ok(!text.includes(w), w);
});

console.log(`game-test: ${passed} passed`);
