/* Run scoring: rings are worth 100 x combo; a combo lives while you keep collecting within COMBO_WINDOW seconds. */
import { levelFor } from './flight.js';

export const RING_SCORE = 100;
export const COMBO_WINDOW = 6;
export const COMBO_CAP = 8;
export const SKIM_BONUS = 50;         // collecting a ring close to the ground
export const SKIM_HEIGHT = 14;
export const RING_STAMINA = 18;
export const MEDALS = [{ id: 'gold', rings: 30, name: 'ORO' }, { id: 'silver', rings: 15, name: 'ARGENTO' }, { id: 'bronze', rings: 6, name: 'BRONZO' }];

export function createRun() {
  return { score: 0, rings: 0, missed: 0, combo: 0, comboT: 0, time: 0, level: 1, skims: 0, dives: 0, dist: 0, maxAlt: 0, thermalT: 0, bestCombo: 0 };
}

/** Returns {points, combo, skim, levelUp}. */
export function collectRing(run, groundDist) {
  run.combo = run.comboT > 0 ? run.combo + 1 : 1;
  run.comboT = COMBO_WINDOW;
  run.bestCombo = Math.max(run.bestCombo, run.combo);
  let points = RING_SCORE * Math.min(run.combo, COMBO_CAP);
  const skim = groundDist < SKIM_HEIGHT;
  if (skim) { points += SKIM_BONUS; run.skims++; }
  run.score += points; run.rings++;
  const level = levelFor(run.rings), levelUp = level > run.level;
  run.level = level;
  return { points, combo: run.combo, skim, levelUp };
}

export function missRing(run) { run.missed++; run.combo = 0; run.comboT = 0; }

export function tickRun(run, dt) {
  run.time += dt;
  if (run.comboT > 0) { run.comboT -= dt; if (run.comboT <= 0) run.combo = 0; }
}

export const medalFor = (rings) => (MEDALS.find((m) => rings >= m.rings) || null);
