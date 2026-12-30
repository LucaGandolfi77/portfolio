/** The works of the village, once the story is over. Reads src/data/works.js. Mixed into Sim. */
import { WORKS } from '../data/works.js';

/** s.works = { on: chosen now, night: finished at next dawn, given: { id: { material: n } }, done: { id: day }, said: [thanked for] } */
export const Works = {
  worksOpen() { return !!this.s.flags.fine && this.step === 'dopo'; },
  workDone(id) { return !!this.s.works.done[id]; },
  worksLeft() { return Object.keys(WORKS).filter((k) => !this.workDone(k)); },
  workReady(id) { return this.worksOpen() && !this.workDone(id) && this.s.works.night !== id && (!WORKS[id].last || this.worksLeft().length === 1); },
  /** One at a time, and none while last evening's is still drying. What was brought to another one stays there. */
  chooseWork(id) { const w = this.s.works; if (!WORKS[id] || !this.workReady(id) || w.night) return false; w.on = id; w.given[id] ||= {}; this.emit('work', { id, state: 'start' }); return true; },
  workNeeds(id) { const g = this.s.works.given[id] || {}; return Object.fromEntries(Object.entries(WORKS[id].cost).map(([m, n]) => [m, n - (g[m] || 0)]).filter(([, n]) => n > 0)); },
  workShare(id) { const all = Object.values(WORKS[id].cost).reduce((a, n) => a + n, 0), left = Object.values(this.workNeeds(id)).reduce((a, n) => a + n, 0); return this.workDone(id) ? 1 : (all - left) / all; },
  /** Is there something in the bag for it? */
  workCarry(id) { return Object.keys(this.workNeeds(id)).some((m) => (this.s.inv[m] || 0) > 0); },
  workSpots(out) { const id = this.s.works.on; if (id && this.worksOpen() && this.workCarry(id)) out[`lav_${id}`] = '#work'; return out; },
  useWork(id) {
    const s = this.s, w = s.works, put = {}; if (w.on !== id) return;
    for (const [m, n] of Object.entries(this.workNeeds(id))) { const k = Math.min(n, s.inv[m] || 0); if (!k) continue; s.inv[m] -= k; w.given[id][m] = (w.given[id][m] || 0) + k; put[m] = k; }
    const full = !Object.keys(this.workNeeds(id)).length; if (full) { w.on = null; w.night = id; } this.emit('work', { id, state: full ? 'full' : 'put', put });
  },
  worksDawn() {
    const s = this.s, w = s.works; if (!w.night) return; const id = w.night; w.night = null; w.done[id] = s.day; delete w.given[id];
    this.gainKnots(3); this.log('works'); this.emit('work', { id, state: 'done' });
  },
  /** Whoever asked for it is waiting to say thank you. */
  workThanks(who) { const w = this.s.works; return Object.keys(w.done).find((k) => WORKS[k].who === who && !w.said.includes(k)) || null; },
  workLead(who) { return this.workThanks(who) ? 'ready' : null; },
  talkWork(who) { const id = this.workThanks(who); if (!id) return false; this.s.works.said.push(id); this.like(who, 5); this.emit('scene', { id: `w_${id}`, who }); this.emit('work', { id, state: 'thanks' }); return true; },
  workTarget() {
    if (!this.worksOpen()) return null; const id = this.s.works.on; if (id && this.workCarry(id)) return WORKS[id].at;
    const k = Object.keys(this.s.works.done).find((q) => !this.s.works.said.includes(q)); return k ? this.folkPlace(WORKS[k].who) : null;
  }
};
