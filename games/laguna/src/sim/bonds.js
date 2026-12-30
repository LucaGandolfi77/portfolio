/** Confidences, small presents, evening visits. Reads src/data/bonds.js. Mixed into Sim. No dice: the day decides, so that older games keep their luck. */
import { BONDS, NEED } from '../data/bonds.js';
import { FOLK } from '../data/people.js';
import { STEPS } from '../data/story.js';

export const Bonds = {
  /** s.bond[who] = { n: confidences heard, gift: day of the last present, v: visits }. s.heart: who feels like talking today. */
  bondOf(who) { return this.s.bond[who] || { n: 0, gift: 0, v: 0 }; },
  bondOpen(who) { const n = this.bondOf(who).n; return n < 2 && this.hearts(who) >= NEED[n] && (who !== 'nives' || !!this.s.flags.fine); },
  /** Two people a day at most, those who have told least first; then it turns with the days. */
  bondsDawn() {
    const s = this.s, turn = (w) => (FOLK.indexOf(w) + s.day * 4) % FOLK.length;
    s.heart = s.step < STEPS.indexOf('bottiglie') ? [] : FOLK.filter((w) => this.bondOpen(w)).sort((a, b) => this.bondOf(a).n - this.bondOf(b).n || turn(a) - turn(b)).slice(0, 2);
    s.visit = null; if (!s.flags.fine || s.day % 2 === 0) return; // feasts fall on even days
    const L = FOLK.filter((w) => this.hearts(w) >= 3).sort((a, b) => this.bondOf(a).v - this.bondOf(b).v || turn(a) - turn(b)); if (L.length) s.visit = { who: L[0], day: s.day };
  },
  bondLead(who) { return this.s.heart.includes(who) && this.bondOpen(who) ? 'bond' : null; },
  talkBond(who) {
    const s = this.s; if (this.visitNow() === who) { this.receive(who); return true; }
    if (!this.bondLead(who)) return false;
    const B = BONDS[who], b = (s.bond[who] ||= { n: 0, gift: 0, v: 0 }); s.heart.splice(s.heart.indexOf(who), 1); b.n++; this.log('bonds');
    this.emit('scene', { id: `c_${who}${b.n}`, who });
    if (b.n === 1) { for (const [m, n] of Object.entries(B.first)) s.inv[m] = (s.inv[m] || 0) + n; this.emit('bond', { who, got: B.first }); }
    else { s.store[B.keep] = (s.store[B.keep] || 0) + 1; this.emit('bond', { who, keep: B.keep }); }
    this.like(who, 2); return true;
  },

  /* ---------- presents ---------- */
  /** What could be given now, from the bag: a material, or null. Once a day each. */
  giftFor(who) { const s = this.s, m = BONDS[who]?.gift; return m && s.step >= STEPS.indexOf('bottiglie') && (s.inv[m] || 0) > 0 && this.bondOf(who).gift !== s.day ? m : null; },
  give(who) {
    const s = this.s, m = this.giftFor(who); if (!m) return false;
    s.inv[m]--; (s.bond[who] ||= { n: 0, gift: 0, v: 0 }).gift = s.day; this.like(who, 2); this.log('gifts'); this.emit('gift', { who, m }); return true;
  },

  /* ---------- visits ---------- */
  /** Whoever is standing at the player's door now. Those who are needed elsewhere stay where they are looked for. */
  visitNow() { const s = this.s, v = s.visit; return v && v.day === s.day && !v.met && s.phase === 2 && !s.ev?.on && s.flags.fineDay !== s.day && !this.questWith(v.who) ? v.who : null; },
  visitBell() { const w = this.visitNow(); if (w) this.emit('visit', { who: w, state: 'here' }); },
  receive(who) { const s = this.s, b = (s.bond[who] ||= { n: 0, gift: 0, v: 0 }); s.visit.met = 1; b.v++; this.like(who, 3); this.log('visits'); this.emit('visit', { who, state: 'in', again: b.v > 1, i: b.v > 1 ? this.pickLine(who) : 0 }); }
};
