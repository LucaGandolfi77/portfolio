/* Timing: the shrinking ring around the ball, the quality bands of a touch and the gestures (tap, swipe, hold).
   Pure. A touch is judged against the contact time tc that the physics predicts for the athlete's clip. */
export const BANDS = [['perfect', 0.06], ['good', 0.13], ['weak', 0.22]];
export const LEAD = 0.9;          // how long before contact the ring appears (seconds)
export const EARLY = 0.6;         // taps earlier than this are ignored (not a commitment yet)
export const LATE = BANDS[2][1];  // after tc + LATE the chance is gone

/** Band for a timing error (seconds). scale > 1 widens every window (a better touch stat, an easier level). */
export function band(err, scale = 1) {
  const e = Math.abs(err);
  for (const [name, w] of BANDS) if (e <= w * scale) return name;
  return 'miss';
}
/** Judges a tap at time tp for a contact at tc. Returns null when the tap is too early to count, else a band. */
export function judge(tp, tc, { scale = 1 } = {}) {
  if (tp < tc - EARLY * scale) return null;
  return band(tp - tc, scale);
}
/** The ring: k = 1 when it appears, 0 at the perfect moment. `visible` while the touch can still be played. */
export function ring(now, tc, { lead = LEAD, scale = 1 } = {}) {
  const k = Math.max(0, Math.min(1, (tc - now) / lead));
  return { k, visible: now >= tc - lead && now <= tc + LATE * scale };
}
/** How each band changes the shot: the random spread of the target (m), a power factor and the apex factor. */
export const QUALITY = {
  perfect: { spread: 0.15, power: 1, apex: 1 },
  good: { spread: 0.45, power: 0.92, apex: 0.95 },
  weak: { spread: 1.1, power: 0.75, apex: 0.8 },
  miss: { spread: 3, power: 0.5, apex: 0.5 },
};
export const POINTS = { perfect: 3, good: 2, weak: 1, miss: 0 };
/** A touch stat (1..5) widens or narrows the windows a little. */
export const touchScale = (touch = 3) => 0.85 + 0.06 * Math.max(1, Math.min(5, touch)) - 0.03;

/** Classifies a finished gesture. dx, dy in css px (y down), dt in seconds. */
export function classify({ dx = 0, dy = 0, dt = 0 }) {
  const d = Math.hypot(dx, dy);
  if (d >= 30) {
    const ax = Math.abs(dx), ay = Math.abs(dy);
    const dir = ay > ax * 1.2 ? (dy < 0 ? 'up' : 'down') : ax > ay * 1.2 ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? (dx < 0 ? 'up-left' : 'up-right') : (dx < 0 ? 'down-left' : 'down-right'));
    return { kind: 'swipe', dir, short: d < 70 };
  }
  if (dt >= 0.35) return { kind: 'hold', dir: null, short: false };
  return { kind: 'tap', dir: null, short: false };
}
