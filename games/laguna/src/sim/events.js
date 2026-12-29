/** The things that happen by themselves: storms, falling stars, the market. Reads src/data/events.js. Mixed into Sim. */
import { EVENTS, EVENT_SPOTS as SPOTS, STALLS } from '../data/events.js';
import { STEPS } from '../data/story.js';
import { QUESTS } from '../data/quests.js';
import { FEAST_DAY } from './calendar.js';

export const Events = {
  /** The event going on now, or null. s.ev = { id, on, done } from the dawn that announces it. */
  eventNow() { const e = this.s.ev; return e && e.on ? e.id : null; },
  eventLeft() { const e = this.s.ev; return e && e.on ? EVENTS[e.id].list.filter((k) => !e.done.includes(k)) : []; },
  /** The sky a mission asks for while its stage lasts. */
  stageSky() { for (const id of this.active()) { const w = QUESTS[id].stages[this.s.q[id].st].weather; if (w) return w; } return null; },
  /** May something happen today? Not in the opening, not on feasts, not while the great storm is being told. */
  eventDay() { const s = this.s; return s.step >= STEPS.indexOf('bottiglie') && !['isola', 'festa'].includes(this.step) && s.day % FEAST_DAY !== 0 && s.flags.fineDay !== s.day && !this.stageSky(); },
  /** Next one from a shuffled pile, so that all of them come round; the first is always the thunderstorm. */
  drawEvent() {
    const s = this.s, ok = (k) => !EVENTS[k].seasons || EVENTS[k].seasons.includes(s.season); let k = s.deck?.find(ok);
    if (!k) { const all = Object.keys(EVENTS), first = !s.deck, pile = []; while (all.length) pile.push(...all.splice(this.rng.int(all.length), 1)); if (first) { pile.splice(pile.indexOf('temporale'), 1); pile.unshift('temporale'); } s.deck = [...(s.deck || []), ...pile.filter((q) => !(s.deck || []).includes(q))]; k = s.deck.find(ok); }
    s.deck.splice(s.deck.indexOf(k), 1); return k;
  },
  /** Called at each bell, after the hour has changed and the weather was drawn. */
  eventBell() {
    const s = this.s; this.rainbow = false;
    if (s.ev?.on) { const D = EVENTS[s.ev.id], id = s.ev.id; s.ev = null; if (D.after) s.weather = D.after; this.rainbow = id === 'temporale' && s.phase < 3; this.emit('event', { id, state: 'end' }); }
    else if (s.phase === 0) { s.ev = null; if (this.eventDay() && (!s.deck || this.rng.chance(0.6))) { const id = this.drawEvent(); s.ev = { id, on: 0, done: [] }; if (EVENTS[id].at > 0) this.emit('event', { id, state: 'warn' }); } }
    if (s.ev && !s.ev.on && s.phase === EVENTS[s.ev.id].at) { if (this.stageSky()) s.ev = null; else { const E = (s.evs[s.ev.id] ||= { n: 0, done: 0 }); s.ev.on = 1; E.n++; this.emit('event', { id: s.ev.id, state: 'on', first: E.n === 1 }); } }
    this.holdSky();
  },
  /** Whoever owns the sky keeps it; a sky that belongs to nobody goes away. */
  holdSky() { const s = this.s, w = this.stageSky() || (s.ev?.on ? EVENTS[s.ev.id].sky : null); if (w) s.weather = w; else if (s.weather === 'temporale') s.weather = 'sereno'; else if (s.weather === 'neve') s.weather = 'velato'; },
  eventSpots(out) { for (const k of this.eventLeft()) out[k] = '#event'; return out; },
  useEvent(k) {
    const s = this.s, e = s.ev; if (!e || !e.on || e.done.includes(k)) return; e.done.push(k);
    if (STALLS[k]) { for (const [m, n] of Object.entries(STALLS[k])) s.inv[m] = (s.inv[m] || 0) + n; this.emit('tide', { state: 'chest', got: STALLS[k], from: 'market' }); }
    if (this.eventLeft().length) { this.emit('event', { id: e.id, state: 'tick', n: e.done.length }); return; }
    s.evs[e.id].done++; this.gainKnots(2); this.like(EVENTS[e.id].who, 1); this.log('events'); this.assignFolk(); this.emit('event', { id: e.id, state: 'done' });
  },
  eventTarget() { const L = this.eventLeft(); return L.length ? this.nearestOf(L.map((q) => [SPOTS[q].x, SPOTS[q].z])) : null; },
  /** Before the missions for the needle, unless the player is following one, and only when it is not half a lagoon away. */
  eventFirst() { const t = this.eventTarget(), p = this.s.player; return !!t && !(this.s.track && this.questOn(this.s.track)) && Math.hypot(p.x - t[0], p.z - t[1]) < 45; }
};
