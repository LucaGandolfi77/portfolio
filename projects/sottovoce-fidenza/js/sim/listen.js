/**
 * The idea of the ride: the slower you go, the more you hear.
 * Attention is a number the bicycle's speed moves; standing still near a sound turns it into a few lines of story.
 * Nothing is counted, nothing is unlocked.
 */
import { SPOTS } from '../data/spots.js';
const fits = (w, c) => !w || (!w.h || w.h.includes(c.hour)) && (!w.s || w.s.includes(c.season)) && (!w.w || w.w.includes(c.weather));
const weight = (w) => w ? (w.h ? 2 : 0) + (w.s ? 2 : 0) + (w.w ? 3 : 0) : 0;
export class Listen {
  constructor(spots = SPOTS) { this.spots = spots; this.att = 0; this.still = 0; this.told = null; this.turn = {}; this.now = { hour: 'golden', season: 'autumn', weather: 'clear' }; this.line = null; }
  mood(m) { this.now = { ...m }; this.told = null; this.line = null; }
  /** The most particular story that suits this hour, season and weather; equals take turns. */
  pick(s) { const c = s.lines.filter((l) => fits(l.when, this.now)); if (!c.length) return null; const m = Math.max(...c.map((l) => weight(l.when))), b = c.filter((l) => weight(l.when) === m), n = this.turn[s.id] = (this.turn[s.id] ?? -1) + 1; return b[n % b.length]; }
  update(dt, b) {
    const v = Math.abs(b.v), want = v < 0.4 ? 1 : v > 4.3 ? 0 : 1 - (v - 0.4) / 3.9; this.att += (want * want * (3 - 2 * want) - this.att) * Math.min(1, dt * (want > this.att ? 0.9 : 2)); this.still = v < 0.35 ? this.still + dt : 0;
    const out = []; let near = null, nd = 1e9; for (const s of this.spots) { const dx = s.x - b.x, dz = s.z - b.z, d = Math.hypot(dx, dz, b.alt || 0); if (d < s.r * 2.6 && fits(s.when, this.now)) { const f = Math.max(0, 1 - d / (s.r * 2.6)); out.push({ id: s.id, snd: s.snd, rate: s.rate, g: f * f * (s.g || 1), pan: d < 2 ? 0 : Math.sin(Math.atan2(dx, -dz) - b.h) * Math.min(1, d / 9) }); if (d < s.r && d < nd && s.lines.length) { nd = d; near = s; } } }
    if (this.told && (!near || near.id !== this.told) && this.spots.every((s) => s.id !== this.told || Math.hypot(s.x - b.x, s.z - b.z) > s.r * 1.4)) this.told = null;
    if (near && this.still > 1.8 && this.told !== near.id) { const l = this.pick(near); this.told = near.id; if (l) this.line = { id: near.id, text: l, t: 0 }; }
    if (this.line) { this.line.t += dt; if (v > 1.4 && this.line.t > 1.5) this.line = null; } this.near = near ? near.id : null; out.sort((p, q) => q.g - p.g); return { att: this.att, spots: out.slice(0, 4) };
  }
}
