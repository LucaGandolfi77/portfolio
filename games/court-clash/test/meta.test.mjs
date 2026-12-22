import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults, migrateLegacy, load, save, sanitize, KEY } from '../js/meta/save.js';
import { maxStake, clampStake, oddsFor, settleStake, MARGIN, doUpgrade, canUpgrade, xpNeeded, DIFF_TROPHIES } from '../js/meta/economy.js';
import { applyMatch, ensureSeason, draftOffer, chooseDraft, claimRoad, nextOpponent, resolvePending } from '../js/meta/progression.js';
import { ensureLeague, pick, advance, fixturesFor, probability, ROUND_EVERY, unpick } from '../js/meta/league.js';
import { LEAGUE_TEAMS } from '../js/data/bots.js';
import { LEAGUE_P, LEAGUE_N } from '../js/data/league-odds.js';
import { estimate } from '../js/sim/headless.js';
import { teamSideRaw } from '../tools/league-side.mjs';

const mem = () => { const d = {}; return { getItem: k => d[k] ?? null, setItem: (k, v) => { d[k] = String(v); }, removeItem: k => { delete d[k]; }, d }; };

test('v3 NBA save migrates: coins/trophies capped, stats kept, cards → drafts', () => {
  const v3 = { version: 3, wallet: { coins: 9000 }, trophies: 2500, collection: Object.fromEntries(Array.from({ length: 80 }, (_, i) => [`BOS-${i}`, { copies: 1 }])), stats: { matches: 40, wins: 22, losses: 18, bestStreak: 5 }, settings: { lang: 'it', sound: false } };
  const st = mem(); st.setItem('pf.courtclash.v3', JSON.stringify(v3));
  const s = load(st, 'en');
  assert.equal(s.coins, 3000); assert.equal(s.trophies, 1200); assert.equal(s.stats.wins, 22);
  assert.equal(s.drafts, 1 + 3); assert.equal(s.settings.lang, 'it'); assert.equal(s.settings.sfx, 0);
  assert.ok(st.getItem(KEY), 'migrated save is written under the new key');
  assert.ok(st.getItem('pf.courtclash.v3'), 'old save is left untouched');
  assert.ok(Object.keys(s.owned).every(id => !id.includes('BOS')));
});

test('v1 save without collection migrates', () => {
  const s = migrateLegacy({ version: 1, coins: 120, trophies: 50 }, 'en');
  assert.equal(s.coins, 500); assert.equal(s.trophies, 50); assert.equal(s.drafts, 1);
});

test('corrupted save falls back to defaults', () => {
  const st = mem(); st.setItem(KEY, '{nope'); const s = load(st, 'it');
  assert.equal(s.coins, defaults().coins);
});

test('save/load round trip', () => {
  const st = mem(); const s = defaults('it'); s.coins = 777; save(s, st);
  assert.equal(load(st).coins, 777);
  assert.equal(sanitize({ deck: ['zzz'], owned: { zzz: { level: 3 } } }).deck.length, 8);
});

test('stakes are capped and odds carry the declared margin', () => {
  assert.equal(maxStake(100), 20); assert.equal(maxStake(5000), 200); assert.equal(maxStake(30), 6);
  assert.equal(clampStake(999, 1000), 200); assert.equal(clampStake(5, 1000), 10); assert.equal(clampStake(50, 30), 0);
  for (const p of [0.2, 0.5, 0.8]) { const o = oddsFor(p); assert.ok(Math.abs(o * p - (1 - MARGIN)) < 0.02, `${o} ${p}`); }
  assert.equal(settleStake(100, 2, 'win'), 100); assert.equal(settleStake(100, 2, 'loss'), -100); assert.equal(settleStake(100, 2, 'draw'), 0);
});

test('applyMatch: win pays coins + trophies; stake settles; broke player gets the rebound', () => {
  const s = defaults('it'); const now = new Date('2026-12-10');
  ensureSeason(s, now);
  const out = applyMatch(s, { result: 'win', score: [20, 14], stats: { cardUse: { zeno: 3 } }, difficulty: 'normale', coachId: 'ines', stake: 50, odds: 2 }, now);
  assert.equal(out.trophies, 30); assert.equal(out.stake, 50); assert.ok(out.coins > 0);
  assert.equal(s.owned.zeno.xp, 4);
  const b = defaults('it'); b.coins = 0; ensureSeason(b, now);
  const o2 = applyMatch(b, { result: 'loss', score: [4, 20], stats: { cardUse: {} }, difficulty: 'normale' }, now);
  assert.ok(b.coins >= 60, 'rebound guarantees climbing back by playing'); assert.ok(o2.rebound > 0);
  assert.equal(b.trophies, 0, 'trophies never go below 0 / the reached court floor');
});

test('trophy road grants visible rewards once', () => {
  const s = defaults('it'); s.bestTrophies = 210; const got = claimRoad(s);
  assert.equal(got.length, 3); assert.ok(s.owned.dado); assert.equal(s.drafts, 1);
  assert.equal(claimRoad(s).length, 0);
});

test('draft shows 3 cards, deterministic, and grants the chosen one', () => {
  const s = defaults('it'); s.drafts = 1;
  const a = draftOffer(s); assert.equal(a.length, 3);
  assert.deepEqual(draftOffer(s), a, 'offer is stable until chosen');
  assert.ok(chooseDraft(s, a[1])); assert.ok(s.owned[a[1]]); assert.equal(s.drafts, 0);
});

test('upgrades need card xp + coins and respect the court cap', () => {
  const s = defaults('it'); s.coins = 10000; s.owned.zeno.xp = 0;
  assert.equal(canUpgrade(s, 'zeno', 0).why, 'xp');
  s.owned.zeno.xp = 50; assert.ok(doUpgrade(s, 'zeno', 0).ok); assert.ok(doUpgrade(s, 'zeno', 0).ok);
  assert.equal(canUpgrade(s, 'zeno', 0).why, 'cap');
});

test('season reward is earned by playing only; trophies are kept', () => {
  const s = defaults('it'); ensureSeason(s, new Date('2026-11-05')); s.trophies = 2000; s.bestSeasonTrophies = 2000;
  const coins = s.coins; const r = ensureSeason(s, new Date('2026-12-01'));
  assert.equal(r.reward, 0, 'no matches played → no coins'); assert.equal(s.coins, coins); assert.equal(s.trophies, 2000);
  s.season.plays = 10; const r2 = ensureSeason(s, new Date('2027-01-02'));
  assert.ok(r2.reward > 0);
});

test('an interrupted match resolves as a forfeit loss and keeps the stake', () => {
  const s = defaults('it'); ensureSeason(s, new Date('2026-12-10')); s.trophies = 100; s.bestTrophies = 100; s.roadClaimed = [50];
  s.coins -= 50; s.pendingMatch = { coachId: 'ines', difficulty: 'normale', stake: 50, odds: 2 };
  const before = s.coins; const out = resolvePending(s, new Date('2026-12-10'));
  assert.ok(out); assert.equal(s.pendingMatch, null); assert.equal(s.trophies, 82); assert.equal(s.stats.losses, 1);
  assert.ok(s.coins < before + 50, 'stake not refunded'); assert.equal(resolvePending(s), null);
});

test('expected trophies per match rise with difficulty', () => {
  const ev = (d, p) => p * DIFF_TROPHIES[d].win - (1 - p) * DIFF_TROPHIES[d].loss;
  const e = [ev('facile', 0.72), ev('normale', 0.55), ev('difficile', 0.45)];
  assert.ok(e[0] < e[1] && e[1] < e[2], e.join(' '));
});

test('league: round robin covers every pair once per season', () => {
  const seen = new Set();
  for (let r = 0; r < LEAGUE_TEAMS.length - 1; r++) for (const [a, b] of fixturesFor(r)) { const k = [a, b].sort().join('|'); assert.ok(!seen.has(k), k); seen.add(k); }
  assert.equal(seen.size, 28);
});

test('league: picks reserve coins, cap total, settle after ROUND_EVERY matches', () => {
  const s = defaults('it'); s.coins = 1000; ensureLeague(s);
  assert.ok(pick(s, 0, 'a', 150).ok); assert.equal(s.coins, 850);
  const r2 = pick(s, 1, 'b', 150); assert.equal(r2.stake, 50, 'round total capped at 20% / 200');
  assert.ok(unpick(s, 1)); assert.equal(s.coins, 850);
  for (let i = 0; i < ROUND_EVERY - 1; i++) assert.equal(advance(s), null);
  const rep = advance(s); assert.equal(rep.games.length, 4);
  assert.ok(s.coins === 850 || s.coins === 1000 || s.coins > 1000);
  s.settings.staking = false; assert.equal(pick(s, 0, 'a', 50).ok, false);
});

test('league odds table was produced by the current engine (spot check)', () => {
  const a = LEAGUE_TEAMS[0].id, b = LEAGUE_TEAMS[1].id;
  const r = estimate(teamSideRaw(a), teamSideRaw(b), LEAGUE_N, `${a}|${b}`);
  assert.equal(Math.round(r.p * 1000) / 1000, LEAGUE_P[`${a}|${b}`], 'regenerate with: node tools/gen-league-odds.mjs');
  assert.ok(Math.abs(probability(b, a) - (1 - probability(a, b))) < 1e-9);
});

test('next opponent is never the tutorial dummy and fits the court', () => {
  const s = defaults('it'); for (let i = 0; i < 10; i++) { s.opponentIndex = i; const o = nextOpponent(s); assert.notEqual(o.coach.id, 'cartone'); assert.ok(o.level >= 1 && o.level <= 3); }
});
