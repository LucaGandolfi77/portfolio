/** The mission engine: reads src/data/quests.js, keeps its state in s.q by id. Mixed into Sim. */
import { QUESTS, SUBS } from '../data/quests.js';
import { POINTS as SPOTS } from '../data/feasts.js';
import { SPECIES } from '../data/species.js';
import { ARCS } from '../data/story.js';
import { DOOR, OUTER } from '../data/people.js';
import * as W from './world.js';
const near = (p, x, z) => Math.hypot(p.x - x, p.z - z);

const FAR = [...OUTER, 'nives'];

export const Missions = {
  /* ---------- state ---------- */
  questDone(id) { return !!this.s.q[id]?.end; },
  questOn(id) { return !!this.s.q[id] && !this.s.q[id].end; },
  /** Promises made and not yet kept: village missions and the residents' stories. */
  busy() { return this.active().filter((id) => !QUESTS[id].main && !QUESTS[id].sub).length + Object.values(this.s.arcs).filter((v) => v === 1).length; },
  /** Could be asked now, if there were room for it. */
  questReady(id) {
    const s = this.s, n = QUESTS[id].need; if (s.q[id] || QUESTS[id].sub) return false;
    return (n.step === undefined || s.step >= n.step) && (!n.quest || this.questDone(n.quest)) && (!n.arc || s.arcs[n.arc] === 2) && (!n.bottles || (s.step >= 5 && s.bottles.length >= n.bottles));
  },
  active() { return Object.keys(QUESTS).filter((id) => this.questOn(id)); },
  /**
   * What is being asked now. The chapters always; the village missions a few at a time (one while the story runs,
   * two afterwards, none with three already in hand), so that the notebook never becomes a list of duties.
   */
  offered() {
    const L = Object.keys(QUESTS).filter((id) => this.questReady(id)), room = Math.min(this.step === 'dopo' ? 2 : 1, 3 - this.busy());
    let n = 0; return L.filter((id) => QUESTS[id].main || n++ < room);
  },
  questOpen(id) { return this.offered().includes(id); },
  stage(id) { return QUESTS[id].stages[this.s.q[id].st]; },
  left(id) { const g = this.stage(id), d = this.s.q[id].done; return (g.list || g.who || []).filter((k) => !d.includes(k)); },
  /** Done and total of the current stage, for the notebook. */
  progress(id) {
    const s = this.s, g = this.stage(id);
    if (g.t === 'spots' || (g.t === 'talk' && g.who.length > 1)) return [s.q[id].done.length, (g.list || g.who).length];
    if (g.t === 'draw') return [Math.min(g.count, this.drawn()), g.count];
    if (g.t === 'place') return [Math.min(g.n, this.standing(g.k)), g.n];
    return null;
  },
  standing(k) { return this.s.placed.filter((o) => o.k === k && !o.in).length; },

  /* ---------- moving on ---------- */
  startQuest(id) {
    const s = this.s, Q = QUESTS[id]; s.q[id] = { st: 0, done: [] };
    for (const k of Q.learn || []) if (!s.known.includes(k)) { s.known.push(k); this.emit('learnt', { k }); }
    if (Q.main || (this.step === 'dopo' && !this.questOn(s.track))) s.track = id;
    this.emit('quest', { id, state: 'start' }); this.emit('scene', { id: Q.start, who: Q.who }); this.openSubs(id); this.holdSky(); this.checkQuests();
  },
  /** The small jobs of a mission begin with it, or at the stage they belong to. They are never asked for, never in the way. */
  openSubs(id) { const s = this.s; for (const k of SUBS[id] || []) if (!s.q[k] && this.questOn(id) && s.q[id].st >= (QUESTS[k].from || 0)) { s.q[k] = { st: 0, done: [] }; this.emit('quest', { id: k, state: 'sub' }); } },
  nextStage(id) {
    const s = this.s, q = s.q[id], Q = QUESTS[id], g = Q.stages[q.st];
    if (g.flag) s.flags[g.flag] = 1;
    q.st++; q.done = [];
    if (q.st < Q.stages.length) { this.emit('quest', { id, state: 'step' }); this.openSubs(id); this.holdSky(); this.checkQuests(); return; }
    q.end = s.day; const R = Q.reward || {};
    if (Q.end) this.emit('scene', { id: Q.end, who: Q.who });
    if (R.knots) this.gainKnots(R.knots);
    for (const [w, n] of Object.entries(R.like || {})) this.like(w, n);
    for (const [k, n] of Object.entries(R.inv || {})) s.inv[k] = (s.inv[k] || 0) + n;
    for (const [k, n] of Object.entries(R.store || {})) s.store[k] = (s.store[k] || 0) + n;
    for (const k of R.learn || []) if (!s.known.includes(k)) { s.known.push(k); this.emit('learnt', { k }); }
    this.holdSky(); s.stats.quests = (s.stats.quests || 0) + 1; this.log('quests');
    if (s.track === id) s.track = this.active().filter((k) => !QUESTS[k].sub).sort((a, b) => !!QUESTS[b].main - !!QUESTS[a].main)[0] || null;
    this.emit('quest', { id, state: 'end' });
  },
  tick1(id, k) { const q = this.s.q[id]; if (!q.done.includes(k)) q.done.push(k); if (!this.left(id).length) this.nextStage(id); else this.emit('quest', { id, state: 'tick' }); },
  /** Stages that finish by themselves: water, drawings, things built. */
  checkQuests() {
    for (const id of this.active()) {
      if (!this.questOn(id)) continue; const g = this.stage(id); // one ending may have ended another
      if (g.t === 'water' && this.s.level === g.level) { if (g.scene) this.emit('scene', { id: g.scene }); this.nextStage(id); }
      else if (g.t === 'draw' && this.drawn() >= g.count && (g.must || []).every((k) => this.s.journal[k])) this.nextStage(id);
      else if (g.t === 'place' && this.standing(g.k) >= g.n) this.nextStage(id);
    }
  },

  /* ---------- places ---------- */
  /** Spots that have something to do in them now: { spot: mission or resident waiting for it }. */
  spotsOpen() {
    const out = {}, s = this.s;
    for (const id of this.active()) if (this.stage(id).t === 'spots') for (const k of this.left(id)) out[k] = id;
    if (this.step === 'bottiglie') for (const [w, a] of Object.entries(ARCS)) if (a.spot && s.arcs[w] === 1 && !s.flags[`spot_${a.spot}`]) out[a.spot] = `@${w}`;
    return this.workSpots(this.eventSpots(this.calendarSpots(out)));
  },
  spotReady(k) { const S = SPOTS[k]; return (!S.levels || S.levels.includes(this.s.level)) && (!S.phases || S.phases.includes(this.s.phase)); },
  spotDone(k) { const s = this.s; if (this.calendarDone(k) || s.ev?.done.includes(k)) return true; return !!s.flags[`spot_${k}`] || Object.keys(QUESTS).some((id) => { const q = s.q[id]; return q && QUESTS[id].stages.some((g, i) => g.t === 'spots' && g.list.includes(k) && (q.end || i < q.st || (i === q.st && q.done.includes(k)))); }); },
  useSpot(k) {
    const id = this.spotsOpen()[k]; if (!id || !this.spotReady(k)) return;
    const S = SPOTS[k]; this.emit('spot', { id: k, x: S.x, z: S.z });
    if (S.scene) this.emit('scene', { id: S.scene });
    if (id === '#event') this.useEvent(k); else if (id === '#work') this.useWork(k.slice(4)); else if (id[0] === '#') this.useCalendar(k, id);
    else if (id[0] === '@') { this.s.flags[`spot_${k}`] = 1; this.emit('quest', { id, state: 'tick' }); } else this.tick1(id, k);
  },

  /* ---------- people ---------- */
  /** What a resident has to do with the missions now: [mission, 'offer' | 'ready' | 'wait' | 'choose'] or null. */
  questWith(who) {
    let wait = null;
    for (const id of this.active()) {
      const g = this.stage(id); if (!g.who || !this.left(id).includes(who)) continue;
      if (g.t === 'choose') return [id, 'choose'];
      if ((!g.bring || this.has(g.bring)) && (!g.phase || g.phase.includes(this.s.phase))) return [id, 'ready'];
      wait ||= [id, 'wait'];
    }
    // whoever lives far away asks at once: you made the journey
    const o = (FAR.includes(who) && this.busy() < 4 ? Object.keys(QUESTS).filter((id) => this.questReady(id)) : this.offered()).filter((id) => QUESTS[id].who === who).sort((a, b) => !!QUESTS[b].main - !!QUESTS[a].main)[0];
    return o ? [o, 'offer'] : wait;
  },
  /** Returns true when the talk was about a mission. */
  talkQuest(who) {
    const m = this.questWith(who); if (!m) return false; const [id, k] = m, s = this.s;
    if (k === 'offer') { this.startQuest(id); return true; }
    const g = this.stage(id);
    if (k === 'choose') { this.emit('choose', { quest: id, who }); return true; }
    if (k === 'wait') { if (s.q[id].told === s.day || !g.wait) return false; s.q[id].told = s.day; this.emit('hint', { who, quest: id, st: s.q[id].st }); return true; }
    if (g.bring) this.pay(g.bring);
    this.emit('scene', { id: g.scene || g.scenes[who], who }); this.tick1(id, who); return true;
  },
  choose(id, option) {
    if (!this.questOn(id)) return false; const g = this.stage(id); if (g.t !== 'choose' || !g.options.includes(option)) return false;
    if (g.set) this.s.flags[`fine_${option}`] = 1; else this.s.flags.campana = option; this.nextStage(id); this.populate(); return true;
  },
  follow(id) { this.s.track = this.s.track === id ? null : id; },

  /* ---------- where to go ---------- */
  folkPlace(w) { const f = this.folk[w]; return f.hidden ? W.PLACES[DOOR[w]] : [f.x, f.z]; },
  nearestOf(list) { const p = this.s.player; return list.sort((a, b) => near(p, ...a) - near(p, ...b))[0] || null; },
  questTarget(id) {
    if (!this.questOn(id)) return QUESTS[id] && this.questOpen(id) ? this.folkPlace(QUESTS[id].who) : null;
    const g = this.stage(id), s = this.s;
    if (g.t === 'water') return null; // the water is changed from anywhere
    if (g.t === 'spots') { const L = this.left(id), ok = L.filter((k) => this.spotReady(k)), now = ok.length ? ok : L.filter((k) => !SPOTS[k].levels || SPOTS[k].levels.includes(s.level)); return this.nearestOf((now.length ? now : L).map((k) => [SPOTS[k].x, SPOTS[k].z])); }
    if (g.who) return g.bring && !this.has(g.bring) ? null : this.nearestOf(this.left(id).map((w) => this.folkPlace(w)));
    return null;
  },
  /** The mission the needle follows once the story is over (or when the player picked one). */
  current() {
    const s = this.s; if (s.track && this.questOn(s.track)) return s.track;
    if (this.step !== 'dopo') return null;
    return this.active().find((id) => QUESTS[id].main) || this.offered().find((id) => QUESTS[id].main) || null;
  },

  /* ---------- the mail boat ---------- */
  noteDock() { const s = this.s, p = s.player; if (p.in) return; for (const d of W.DOCKS) if (!s.docks.includes(d.id) && near(p, d.x, d.z) < 4.5) { s.docks.push(d.id); if (s.flags.posta) this.emit('dock', { id: d.id, fresh: true }); } },
  dockHere() { const p = this.s.player; return W.DOCKS.find((d) => near(p, d.x, d.z) < 2.1) || null; },
  sail(id) {
    const s = this.s, d = W.DOCKS.find((q) => q.id === id); if (!d || !s.flags.posta || !s.docks.includes(id) || this.act || !this.dockHere() || this.dockHere() === d) return false;
    const c = W.nearestOpen(d.x, d.z, s.level, this.blocked); if (c < 0 || !W.flood(W.cellOf(...W.PLACES.ruota), s.level, this.blocked)[c]) return false;
    s.player.x = W.cellX(c); s.player.z = W.cellZ(c); this.path = null; this.goal = null; s.t = Math.min(109, s.t + 10); return true;
  },

  /* ---------- the fifth bell ---------- */
  fifth() {
    const s = this.s, at = s.flags.campana;
    if (!at) { if (this.step === 'dopo' && !this.questDone('fango')) this.emit('fifth', { faint: 1 }); return; }
    this.emit('fifth', { at });
    if (at === 'piazza') { const w = Object.keys(DOOR).filter((k) => !OUTER.includes(k) || s.aff[k]).sort((a, b) => (s.aff[a] || 0) - (s.aff[b] || 0))[0]; this.like(w, 1); }
    else if (at === 'faro') this.gainKnots(1);
    else { s.inv.vetro = (s.inv.vetro || 0) + 1; s.inv.conchiglia = (s.inv.conchiglia || 0) + 1; }
  },
  /** Animals somebody is asking for come out first. */
  wanted() {
    const s = this.s, out = new Set(s.errands.filter((e) => e.kind === 'draw').map((e) => e.x));
    if (s.arcs.olmo === 1) out.add(ARCS.olmo.must);
    for (const id of this.active()) for (const k of this.stage(id).must || []) out.add(k);
    return [...out].filter((k) => SPECIES[k] && !s.journal[k]);
  }
};
