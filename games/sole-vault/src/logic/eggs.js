/* The five hidden extras. The rolls themselves live in drops.js (god pack, silica gel);
 * this module decides when the others fire, so they can be tested without a browser. */

export const SMELL_LINES = [
  'Fresh factory glue & Italian leather detected. Certified Deadstock.',
  'Notes of new rubber, tissue paper and cardboard. Certified Deadstock.',
  'Faint midsole foam, a hint of shoebox. Certified Deadstock.',
];

/** UV legit check is only printed on Collab and F&F cards. */
export function hasUv(sneaker) {
  return sneaker.rarity === 'COLLAB' || sneaker.rarity === 'FNF';
}

/** The fictional league fine: one specific 1985 shoe carries it. */
export function leagueFine(sneaker) {
  return sneaker.banned === true;
}

export function godPackCheck(result) {
  return result.god === true;
}

/** Shake detector fed with accelerometer samples (m/s², gravity included).
 * A shake is `hits` jolts above `threshold` within `windowMs`, then a cooldown. */
export class ShakeDetector {
  constructor({ threshold = 14, hits = 3, windowMs = 900, cooldownMs = 2500 } = {}) {
    Object.assign(this, { threshold, hits, windowMs, cooldownMs });
    this.times = [];
    this.last = null;
    this.quietUntil = 0;
  }

  push(x, y, z, t) {
    const prev = this.last;
    this.last = { x, y, z };
    if (!prev || t < this.quietUntil) return false;
    const jolt = Math.hypot(x - prev.x, y - prev.y, z - prev.z);
    if (jolt < this.threshold) return false;
    this.times = this.times.filter((s) => t - s < this.windowMs);
    this.times.push(t);
    if (this.times.length >= this.hits) {
      this.times = [];
      this.quietUntil = t + this.cooldownMs;
      return true;
    }
    return false;
  }
}

/** Double-click detector for the tissue paper (two taps within `gap` ms, close together). */
export function isDoubleTap(a, b, gap = 350, dist = 24) {
  return !!a && b.t - a.t < gap && Math.hypot(b.x - a.x, b.y - a.y) < dist;
}
