// Economy check: a fresh Wind profile, real rewards, real purchases.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NIGHTS, DIFFICULTIES, pylonCount } from '../js/data.js';
import { defaultProfile, nightReward, glyphTierFor, buy, perkBonuses } from '../js/save.js';
import { playNight } from './_play.mjs';
import { stars } from '../js/sim.js';

const BUY_ORDER = ['pylon4', 'pylon5', 'heart1', 'pylon6', 'charge1', 'reroll', 'heart2', 'charge2'];

export function campaign(difficulty, bot = 'adaptive', retries = 3) {
  const p = defaultProfile();
  p.difficulty = difficulty;
  const log = [];
  for (let n = 0; n < NIGHTS.length; n++) {
    let won = false, tries = 0;
    while (!won && tries < retries) {
      tries++;
      const r = playNight({ seed: 1000 * tries + n, difficulty, night: n, pylons: pylonCount(p.perks), glyphTier: glyphTierFor(p), ...perkBonuses(p.perks) }, bot);
      won = r.won;
      if (won) {
        const st = stars(r.w);
        p.sparks += nightReward(n, st, DIFFICULTIES[difficulty].sparks);
        p.stars[n] = st;
        p.unlocked = Math.min(NIGHTS.length, n + 2);
        for (const id of BUY_ORDER) buy(p, id);
      }
    }
    log.push({ night: n + 1, tries, won, pylons: pylonCount(p.perks), perks: p.perks.length });
    if (!won) return { ok: false, log };
  }
  return { ok: true, log };
}

test('a fresh Wind profile can reach the finale with earned upgrades', () => {
  const r = campaign('wind');
  assert.ok(r.ok, JSON.stringify(r.log));
});

test('a fresh Breeze profile clears the campaign at human pace', () => {
  const r = campaign('breeze', 'human');
  assert.ok(r.ok, JSON.stringify(r.log));
});
