/* Party / arcade rules layered on a match. PURE: MatchGame asks these helpers. */
export const POWERUPS = {
  wide: { win: 1.6 },       // generous timing windows for the whole rally
  slow: { speed: 0.72 },    // slow motion: every ball is slower
  turbo: { speed: 1.25 },   // every ball is faster
  ghost: { ghost: true }    // the ball turns invisible once it has bounced
};
export const POWER_IDS = Object.keys(POWERUPS);
export const hotFactor = (rally) => 1 + 0.06 * Math.min(Math.max(rally, 0), 10);       // Hot Ball: +6% per hit, up to +60%
export function rollPowerup(rng, chance = 0.6) { return rng() < chance ? POWER_IDS[Math.floor(rng() * POWER_IDS.length)] : null; }
export const GRAVITIES = [9.81, 9.81, 6.5, 4, 13];
export const gravityFor = (rng) => GRAVITIES[Math.floor(rng() * GRAVITIES.length)];
export const speedFactor = (id) => (id && POWERUPS[id] && POWERUPS[id].speed) || 1;
export const windowFactor = (id) => (id && POWERUPS[id] && POWERUPS[id].win) || 1;
export const isGhost = (id) => !!(id && POWERUPS[id] && POWERUPS[id].ghost);
export const MODES = { hot: { hot: true }, power: { powerups: true }, gravity: { gravity: true }, chaos: { hot: true, powerups: true, gravity: true } };
