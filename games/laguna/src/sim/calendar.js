/** Feasts and tide finds, once the story is over. Reads src/data/feasts.js. Mixed into Sim. */
import { FEASTS, TIDES, NOTES, CALENDAR_SPOTS as SPOTS } from '../data/feasts.js';
import * as W from './world.js';

export const FEAST_DAY = 4; // the last day of each season
export const Calendar = {
  /* ---------- feasts ---------- */
  /** The feast of today, whatever the hour. Never on the very night the story ends. */
  feastToday() { const s = this.s; return s.flags.fine && s.day % FEAST_DAY === 0 && s.flags.fineDay !== s.day ? Object.keys(FEASTS).find((k) => FEASTS[k].season === s.season) : null; },
  /** The feast going on now: from vespers to dawn. */
  feastNow() { return this.s.phase >= 2 ? this.feastToday() : null; },
  feastState(k = this.feastNow()) { const s = this.s; if (!k) return null; const f = (s.feasts[k] ||= { n: 0, day: 0, done: [], end: 0 }); if (f.day !== s.day) { f.day = s.day; f.done = []; } return f; },
  feastLeft() { const k = this.feastNow(), f = this.feastState(k); return !k || f.end === this.s.day ? [] : FEASTS[k].at.map((_, i) => `${k}${i}`).filter((q) => !f.done.includes(q)); },
  daysToFeast() { return (FEAST_DAY - this.s.day % FEAST_DAY) % FEAST_DAY; },
  /** Returns true when the talk was about the feast. */
  talkFeast(who) {
    const k = this.feastNow(); if (!k) return false; const F = FEASTS[k], f = this.feastState(k), s = this.s;
    if (F.host === who && f.end !== s.day) {
      if (this.feastLeft().length) { if (f.told === s.day || this.questWith(who)) return false; f.told = s.day; this.emit('feastSay', { who, it: F.hint[0], en: F.hint[1] }); return true; }
      f.end = s.day; f.n++; this.gainKnots(2); this.like(who, 2); this.log('feasts');
      if (f.n === 1) s.store[F.gift] = (s.store[F.gift] || 0) + 1;
      this.emit('scene', { id: `f_${k}`, who }); this.emit('feast', { id: k, state: 'end', first: f.n === 1 }); return true;
    }
    const L = F.lines[who], heard = (this.heard ||= {}); if (!L || heard[who] === s.day || this.questWith(who)) return false;
    heard[who] = s.day; this.emit('feastSay', { who, it: L[0], en: L[1] }); return true;
  },
  feastLead(who) { const k = this.feastNow(); if (!k || FEASTS[k].host !== who || this.feastState(k).end === this.s.day) return null; return this.feastLeft().length ? 'new' : 'ready'; },
  feastTarget() { const k = this.feastNow(); if (!k || this.feastState(k).end === this.s.day) return null; const L = this.feastLeft(); return L.length ? this.nearestOf(L.map((q) => [SPOTS[q].x, SPOTS[q].z])) : this.folkPlace(FEASTS[k].host); },
  /** Does the feast come before the missions, for the needle? Not if the player is following one. */
  feastFirst() { return !(this.s.track && this.questOn(this.s.track)) && !!this.feastTarget(); },
  tideTarget() { const k = this.s.tide; return k && this.spotReady(k) ? [SPOTS[k].x, SPOTS[k].z] : null; },
  /** Called at each bell, after the hour has changed. */
  calendarBell() {
    const s = this.s; if (!s.flags.fine) return; const k = this.feastToday();
    if (k && (s.phase === 0 || s.phase === 2)) this.emit('feast', { id: k, state: s.phase ? 'open' : 'today' });
    if (!s.tide && s.flags.fineDay !== s.day && this.rng.chance(0.4)) {
      const kind = this.rng.pick(['cassa', 'foglio', 'foglio', 'lucciola']); s.tide = `${kind}${this.rng.int(TIDES[kind].at.length)}`; this.emit('tide', { id: s.tide, state: 'new' });
    }
  },

  /* ---------- what the tide leaves ---------- */
  calendarSpots(out) { if (this.s.tide && SPOTS[this.s.tide]) out[this.s.tide] = '#tide'; for (const k of this.feastLeft()) out[k] = '#feast'; return out; },
  calendarDone(k) { const f = this.s.feasts[k.slice(0, -1)]; return !!f && f.day === this.s.day && f.done.includes(k); },
  useCalendar(k, id) {
    const s = this.s; if (id === '#feast') { const f = this.feastState(); f.done.push(k); this.emit('feast', { id: this.feastNow(), state: 'tick', n: f.done.length }); return; }
    const kind = k.slice(0, -1); s.tide = null; this.log('tides'); s.stats.tides = (s.stats.tides || 0) + 1;
    if (kind === 'cassa') { const got = {}; for (let i = 0; i < 4; i++) { const m = this.rng.pick(['legno', 'vetro', 'creta', 'rete', 'conchiglia', 'miele']); got[m] = (got[m] || 0) + 1; } for (const [m, n] of Object.entries(got)) s.inv[m] = (s.inv[m] || 0) + n; this.emit('tide', { state: 'chest', got }); }
    else if (kind === 'foglio') { const left = NOTES.map((_, i) => i).filter((i) => !s.notes.includes(i)); if (!left.length) { this.gainKnots(1); this.emit('tide', { state: 'empty' }); return; } const i = this.rng.pick(left); s.notes.push(i); this.gainKnots(left.length === 1 ? 5 : 1); this.emit('note', { i, last: left.length === 1 }); }
    else { this.gainKnots(1); this.emit('tide', { state: 'glow' }); }
  },
  /** Middle of the square, where the bonfire, the pole or the heap of salt stands. */
  centrepiece() { return this.feastNow() ? [W.PLACES.piazza[0], W.PLACES.piazza[1] + 0.6] : null; }
};
