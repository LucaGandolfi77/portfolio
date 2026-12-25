// A whole match: ninety minutes that decide which moments happen and why.
// next() runs the clock to the next stop; the caller plays or autoplays the
// moment and hands the result back to resolve(). Same path for every match.
import { Rng, hashSeed } from './rng.js';
import { Moment } from './moment.js';
import { Policy, autoplay } from './policy.js';
import { SHAPES, PLANS, PLAN_IDS, MENTALITY, INTENSITY, planEdge, roleFit } from './tactics.js';
import { overall } from './people.js';

export const MAX_SUBS = 5;
const PER_SIDE = 6.7; // open-play moments per side in an even match
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export class Match {
  /**
   * sides: [home, away] { club, squad, lineup:[11 ids], shape, plan, mentality, intensity, brain:0..1, vision:0..1 }
   * brain = how well its coach reads the match, vision = how well its players choose. Neither touches the dice.
   */
  constructor({ seed, home, away, neutral = false, derby = false, knockout = false, human = null }) {
    this.rng = new Rng(hashSeed(seed, 'match')); this.seed = seed; this.neutral = neutral; this.derby = derby; this.knockout = knockout; this.human = human;
    this.minute = 0; this.period = 1; this.log = []; this.queue = []; this.count = 0; this.pens = null; this.over = false; this.momentum = 0;
    this.sides = [home, away].map((s, i) => {
      const by = new Map(s.squad.map((p) => [p.id, p]));
      return { i, club: s.club, by, lineup: s.lineup.slice(), start: s.lineup.slice(), bench: s.squad.filter((p) => !s.lineup.includes(p.id) && !p.ban && !p.hurt).map((p) => p.id), shape: s.shape, plan: s.plan, next: null, mentality: s.mentality || 'equilibrata', intensity: s.intensity || 'media',
        brain: s.brain ?? 0.6, vision: s.vision ?? 0.7, energy: Object.fromEntries(s.squad.map((p) => [p.id, p.energy])), cards: {}, off: new Set(), subs: 0, goals: 0, acc: this.rng.range(-0.2, 0.35), talk: 0, played: new Set(s.lineup),
        st: { shots: 0, on: 0, xg: 0, corners: 0, fouls: 0, yellow: 0, red: 0, poss: 0, moments: 0, kinds: {}, edgeUp: 0, edgeDown: 0 }, rate: Object.fromEntries(s.squad.map((p) => [p.id, 6])), scorers: [] };
    });
  }
  get score() { return this.sides.map((s) => s.goals); }
  edge(i) { return planEdge(this.sides[i].plan, this.sides[1 - i].plan); }

  player(i, id) { return this.sides[i].by.get(id); }
  /** Ability today: position, tiredness, morale, character. */
  form(i, id, slot) {
    const s = this.sides[i], p = s.by.get(id), fit = roleFit(slot, p.role), e = (s.energy[id] ?? 80) / 100;
    const k = fit * (0.8 + 0.2 * e) * (1 + (p.morale - 60) * 0.0009), a = {};
    for (const n of ['pas', 'sho', 'dri', 'def', 'hea', 'gk']) a[n] = clamp(p.a[n] * k, 4, 99);
    a.spd = clamp(p.a.spd * (0.72 + 0.28 * e), 5, 99);
    let c = p.a.com + s.talk * 3; const lead = s.lineup.some((q) => q && s.by.get(q).trait === 'leader');
    if (lead) c += 3; if (p.trait === 'freddo' && this.minute > 70) c += 12; if (p.trait === 'timido' && (this.derby || i === 1)) c -= 9; if (p.trait === 'estroso') a.dri = Math.min(99, a.dri + 4);
    a.com = clamp(c, 5, 99); return a;
  }
  team(i) {
    const s = this.sides[i];
    return { shape: s.shape, plan: s.plan, mentality: s.mentality, intensity: s.intensity, edge: this.edge(i),
      lineup: s.lineup.map((id, k) => id && ({ id, slot: SHAPES[s.shape][k][0], a: this.form(i, id, SHAPES[s.shape][k][0]), foul: 0.07 + (s.by.get(id).trait === 'testacalda' ? 0.09 : 0) + Math.max(0, INTENSITY[s.intensity]) * 0.03 })) };
  }
  mid(i) { // who owns midfield: skill, bodies, legs
    const s = this.sides[i]; let v = 0, n = 0;
    s.lineup.forEach((id, k) => { if (!id) return; const slot = SHAPES[s.shape][k][0]; if (slot === 'GK') return; const w = slot[0] === 'M' ? 2 : 1; v += overall(s.by.get(id), slot) * roleFit(slot, s.by.get(id).role) * (0.7 + 0.3 * s.energy[id] / 100) * w; n += w; });
    return (v / n) * (s.shape === '3-5-2' ? 1.012 : 1) * (s.lineup.filter(Boolean).length / 11);
  }
  /** Moments per minute for a side, and the reasons behind it. */
  pressure(i) {
    const me = this.sides[i], he = this.sides[1 - i], e = this.edge(i);
    const q = (this.mid(i) - this.mid(1 - i)) / 10;
    const f = { quality: Math.exp(q * 0.34), plan: 1 + e * 0.17, mentality: 1 + MENTALITY[me.mentality] * 0.15 + MENTALITY[he.mentality] * 0.10, home: this.neutral ? 1 : i === 0 ? 1.06 : 0.95, intensity: 1 + INTENSITY[me.intensity] * 0.08 - INTENSITY[he.intensity] * 0.05, momentum: 1 + (i ? -1 : 1) * this.momentum * 0.14, talk: 1 + me.talk * 0.04 };
    let r = PER_SIDE / 90; for (const v of Object.values(f)) r *= v; return { rate: r, f };
  }
  possession() {
    const base = (i) => this.mid(i) + { palleggio: 7, pressing: 3, fasce: 1, lanci: -4, ripartenza: -6 }[this.sides[i].plan] + MENTALITY[this.sides[i].mentality] * 2;
    return clamp(0.5 + (base(0) - base(1)) * 0.013, 0.28, 0.72);
  }
  say(type, side, extra = {}) { const e = { m: this.minute, type, side, ...extra }; this.log.push(e); return e; }

  // ------------------------------------------------------------ orders
  order(i, o) {
    const s = this.sides[i];
    if (o.plan && o.plan !== (s.next?.plan || s.plan)) s.next = o.plan === s.plan ? null : { plan: o.plan, at: this.minute + 3 };
    if (o.mentality) s.mentality = o.mentality; if (o.intensity) s.intensity = o.intensity;
    if (o.shape && o.shape !== s.shape) this.reshape(i, o.shape);
  }
  reshape(i, shape) {
    const s = this.sides[i], ids = s.lineup.filter(Boolean), out = Array(11).fill(null); s.shape = shape;
    const slots = SHAPES[shape].map((q, k) => [q[0], k]).sort((a, b) => 'GDSWM'.indexOf(a[0][0]) - 'GDSWM'.indexOf(b[0][0]));
    const gaps = 11 - ids.length; if (gaps) slots.splice(slots.findIndex((q) => q[0] === 'WL' || q[0] === 'ST'), gaps); // short-handed: a forward goes missing
    for (const [slot, k] of slots) { let b = 0; ids.forEach((id, j) => { if (overall(s.by.get(id), slot) * roleFit(slot, s.by.get(id).role) > overall(s.by.get(ids[b]), slot) * roleFit(slot, s.by.get(ids[b]).role)) b = j; }); out[k] = ids.splice(b, 1)[0] ?? null; }
    s.lineup = out;
  }
  sub(i, outId, inId) {
    const s = this.sides[i], k = s.lineup.indexOf(outId);
    if (k < 0 || s.subs >= MAX_SUBS || !s.bench.includes(inId)) return false;
    s.lineup[k] = inId; s.bench.splice(s.bench.indexOf(inId), 1); s.subs++; s.played.add(inId); s.off.add(outId); s.energy[inId] = Math.max(s.energy[inId], 88);
    this.say('sub', i, { out: outId, in: inId }); return true;
  }
  /** A coach without a person: reads the plans, the score and the legs. */
  coach(i) {
    const s = this.sides[i], o = this.sides[1 - i], r = this.rng, diff = s.goals - o.goals, m = this.minute;
    if (planEdge(s.next?.plan || s.plan, o.plan) < 0 && r.chance(s.brain * 0.75) || (diff < 0 && m > 60 && planEdge(s.plan, o.plan) < 1 && r.chance(s.brain * 0.5))) {
      const good = PLAN_IDS.filter((p) => PLANS[p].beats.includes(o.plan)); this.order(i, { plan: r.pick(good) }); this.say('replan', i, { plan: s.next?.plan });
    }
    const want = m > 62 ? (diff < 0 ? 'offensiva' : diff > 0 && m > 75 ? 'prudente' : 'equilibrata') : 'equilibrata';
    if (want !== s.mentality && r.chance(0.35 + s.brain * 0.5)) { this.order(i, { mentality: want }); this.say('mood', i, { mentality: want }); }
    if (m > 55 && s.subs < MAX_SUBS) {
      const tired = s.lineup.filter(Boolean).filter((id) => s.by.get(id).role !== 'GK' && s.energy[id] < 71).sort((a, b) => s.energy[a] - s.energy[b]);
      for (const id of tired.slice(0, 2)) {
        const slot = SHAPES[s.shape][s.lineup.indexOf(id)][0], now = overall(s.by.get(id), slot) * (0.72 + 0.28 * s.energy[id] / 100);
        const b = s.bench.map((q) => [q, overall(s.by.get(q), slot) * roleFit(slot, s.by.get(q).role) * (0.72 + 0.28 * s.energy[q] / 100)]).sort((x, y) => y[1] - x[1])[0];
        if (b && b[1] > now - 1.5) this.sub(i, id, b[0]);
      }
    }
  }
  talk(i, tone) { // half-time words: each tone fits a different score and different men
    const s = this.sides[i], d = s.goals - this.sides[1 - i].goals; let v = { calma: d < 0 ? 0.6 : 0.2, carica: d <= 0 ? 0.8 : -0.1, critica: d < 0 ? 0.3 : d === 0 ? 0.1 : 0.9 }[tone];
    let react = 0; for (const id of s.lineup) { const t = id && s.by.get(id).trait; if (tone === 'critica') react += t === 'timido' ? -0.35 : t === 'testacalda' ? -0.25 : t === 'leader' ? 0.25 : t === 'studioso' ? 0.2 : 0; if (tone === 'carica') react += t === 'solare' || t === 'testacalda' ? 0.18 : t === 'freddo' ? -0.1 : 0; if (tone === 'calma') react += t === 'timido' ? 0.3 : t === 'freddo' ? 0.12 : 0; }
    s.talk = clamp(v + react, -1, 1.5); return s.talk;
  }

  // ------------------------------------------------------------ clock
  /** Runs until something needs the caller; with `step` it also stops after every quiet minute. */
  next(step = false) {
    if (this.over) return { type: 'end' };
    if (this.queue.length) return this.#moment(this.queue.shift());
    if (this.minute === 0) { this.minute = 0.01; this.say('kickoff', 0); }
    for (;;) {
      if (this.period === 1 && this.minute >= 45) { this.period = 2; this.say('half', null, { score: this.score }); for (const s of this.sides) for (const id of s.lineup) if (id) s.energy[id] = Math.min(100, s.energy[id] + 7); return { type: 'half' }; }
      if (this.minute >= 90) return this.#finish();
      this.minute = Math.floor(this.minute) + 1;
      this.#tire();
      const poss = this.possession(); this.sides[0].st.poss += poss; this.sides[1].st.poss += 1 - poss;
      this.momentum *= 0.965;
      for (const s of this.sides) if (s.next && this.minute >= s.next.at) { s.plan = s.next.plan; s.next = null; const e = this.say('plan', s.i, { plan: s.plan }); if (this.human === s.i) return { type: 'note', e }; }
      if (this.minute > 12 && this.minute % 9 === 0) for (const s of this.sides) if (s.i !== this.human) { const n = this.log.length; this.coach(s.i); if (this.human != null && this.log.length > n) return { type: 'note', e: this.log[n] }; }
      this.#ambient();
      if (this.queue.length) return this.#moment(this.queue.shift());
      const order = this.rng.chance(0.5) ? [0, 1] : [1, 0];
      for (const i of order) {
        const s = this.sides[i]; s.acc += this.pressure(i).rate;
        if (s.acc >= 1) { s.acc -= this.rng.range(0.75, 1.25); return this.#moment({ side: i, kind: this.#kind(i) }); }
      }
      if (this.log.length && this.log[this.log.length - 1].m === this.minute && this.human != null) return { type: 'note', e: this.log[this.log.length - 1] };
      if (step) return { type: 'minute' };
    }
  }
  #tire() {
    for (const s of this.sides) { const t = PLANS[s.plan].tire * (1 + INTENSITY[s.intensity] * 0.24) * (s.lineup.filter(Boolean).length < 11 ? 1.12 : 1);
      for (const id of s.lineup) { if (!id) continue; const p = s.by.get(id); const k = p.role === 'GK' ? 0.25 : 1; s.energy[id] = Math.max(20, s.energy[id] - 0.47 * t * k * (1.42 - p.a.sta / 130) * (p.trait === 'instancabile' ? 0.8 : 1) * (p.age > 31 ? 1.12 : 1)); } }
  }
  #ambient() {
    const r = this.rng;
    for (const s of this.sides) {
      const hot = 0.085 * (1 + INTENSITY[s.intensity] * 0.35) * (this.derby ? 1.3 : 1);
      if (r.chance(hot)) { s.st.fouls++; const id = r.pick(s.lineup.filter((q) => q && s.by.get(q).role !== 'GK')), p = s.by.get(id); if (r.chance(0.11 + (p.trait === 'testacalda' ? 0.14 : 0))) this.#card(s.i, id); }
      if (r.chance(0.0011)) { const id = r.pick(s.lineup.filter((q) => q && s.by.get(q).role !== 'GK')); if (id) { s.energy[id] = Math.min(s.energy[id], 38); s.hurt = [...(s.hurt || []), id]; this.say('injury', s.i, { id }); if (s.i !== this.human && s.subs < MAX_SUBS && s.bench.length) { const slot = SHAPES[s.shape][s.lineup.indexOf(id)][0]; this.sub(s.i, id, s.bench.slice().sort((a, b) => overall(s.by.get(b), slot) * roleFit(slot, s.by.get(b).role) - overall(s.by.get(a), slot) * roleFit(slot, s.by.get(a).role))[0]); } } }
    }
  }
  #card(i, id, straight = false) {
    const s = this.sides[i]; if (!s.lineup.includes(id)) return; s.cards[id] = (s.cards[id] || 0) + 1; s.rate[id] -= 0.4;
    if (straight || s.cards[id] >= 2) { s.st.red++; s.lineup[s.lineup.indexOf(id)] = null; s.off.add(id); s.rate[id] -= 1.2; s.sent = [...(s.sent || []), id]; this.say('red', i, { id }); this.momentum = clamp(this.momentum + (i ? 0.4 : -0.4), -1, 1); if (id && s.by.get(id).role === 'GK') this.reshape(i, s.shape); } else { s.st.yellow++; this.say('yellow', i, { id }); }
  }
  #kind(i) {
    const s = this.sides[i], o = this.sides[1 - i], w = { ...PLANS[s.plan].moments };
    if (o.mentality === 'offensiva') w.contropiede = (w.contropiede || 0) + 1.6; if (o.plan === 'pressing') w.contropiede += 0.7; if (o.mentality === 'prudente') { w.contropiede *= 0.4; w.manovra += 0.8; }
    const last = s.lastKind; if (last) w[last] *= 0.55; const k = this.rng.weighted([...Object.entries(w), ['punizione', 0.9]]); s.lastKind = k; return k;
  }
  #moment({ side, kind, seq }) {
    const s = this.sides[side], e = this.edge(side); this.count++;
    s.st.kinds[kind] = (s.st.kinds[kind] || 0) + 1; s.st.moments++; if (e > 0) s.st.edgeUp++; if (e < 0) s.st.edgeDown++;
    const spec = { kind, seed: hashSeed(this.seed, 'moment', this.count), att: this.team(side), def: this.team(1 - side), minute: this.minute };
    const o = this.sides[1 - side];
    const why = seq ? seq : kind === 'contropiede' && o.mentality === 'offensiva' ? 'open' : e > 0 ? 'edge' : e < 0 ? 'despite' : Math.abs(this.momentum) > 0.45 && (side ? -1 : 1) * this.momentum > 0 ? 'momentum' : this.mid(side) > this.mid(1 - side) + 3 ? 'quality' : 'plan';
    this.current = { side, kind, why };
    return { type: 'moment', side, kind, why, spec, minute: this.minute, plans: [s.plan, o.plan] };
  }
  /** Applies what happened on the pitch. */
  resolve(d) {
    const { side, kind, why } = this.current, s = this.sides[side], o = this.sides[1 - side], g = side ? -1 : 1, R = (i, id, v) => { if (id && this.sides[i].rate[id] != null) this.sides[i].rate[id] = clamp(this.sides[i].rate[id] + v, 3, 10); };
    s.st.shots += d.shots; s.st.xg += d.xg; if (['goal', 'saved', 'corner'].includes(d.type) && d.shots) s.st.on++;
    const e = { kind, why, res: d.type, by: d.by, shooter: d.shooter, xg: d.xg };
    R(side, d.from, d.type === 'tackled' || d.type === 'intercepted' ? -0.12 : 0); if (d.passes > 1) R(side, d.assist, 0.1);
    if (d.type === 'goal') {
      s.goals++; const pen = kind === 'rigore'; s.scorers.push({ id: d.shooter, m: this.minute, pen, assist: d.assist }); R(side, d.shooter, 1.15); R(side, d.assist, 0.7);
      o.lineup.forEach((id, k) => { const sl = SHAPES[o.shape][k][0]; if (sl === 'GK' || sl[0] === 'D') R(1 - side, id, -0.28); }); this.momentum = clamp(this.momentum * 0.4 + g * 0.55, -1, 1);
      this.say('goal', side, { ...e, assist: d.assist, header: d.header, dist: d.dist, pen, score: this.score });
    } else {
      if (d.type === 'saved' || (d.type === 'corner' && d.shots)) { R(1 - side, d.by, 0.45); }
      if (d.type === 'tackled' || d.type === 'intercepted' || d.type === 'blocked') R(1 - side, d.by, 0.24);
      if (d.type === 'wide' && d.xg > 0.3) R(side, d.shooter, -0.35);
      this.momentum = clamp(this.momentum + g * (d.shots ? 0.12 : -0.05), -1, 1);
      if (d.type === 'foul' || d.type === 'penalty') { o.st.fouls++; R(1 - side, d.by, d.type === 'penalty' ? -0.9 : -0.1); }
      this.say('chance', side, e);
      if (d.card) this.#card(1 - side, d.by);
      if (d.type === 'penalty') this.queue.push({ side, kind: 'rigore', seq: 'penalty' });
      if (d.type === 'foul' && d.y > 14) this.queue.push({ side, kind: 'punizione', seq: 'foul' });
      if (d.type === 'corner' || (d.type === 'blocked' && this.rng.chance(0.3))) { s.st.corners++; if (this.rng.chance(0.55)) this.queue.push({ side, kind: 'angolo', seq: 'corner' }); }
    }
    return this.log[this.log.length - 1];
  }
  #finish() {
    this.minute = 90;
    if (this.knockout && this.score[0] === this.score[1] && !this.pens) return { type: 'shootout' };
    this.over = true; this.say('full', null, { score: this.score }); return { type: 'end' };
  }
  /** One kick of a shoot-out, as a playable moment. */
  penaltySpec(i, n) {
    const t = this.team(i), order = t.lineup.filter((p) => p && p.slot !== 'GK').sort((a, b) => b.a.sho + b.a.com * 0.6 - a.a.sho - a.a.com * 0.6), who = order[n % order.length];
    const lineup = t.lineup.map((p) => p && (p === who ? { ...p, a: { ...p.a, sho: p.a.sho + 0.01 } } : { ...p, a: { ...p.a, sho: p.slot === 'GK' ? p.a.sho : Math.min(p.a.sho, 5), com: Math.min(p.a.com, 5) } }));
    return { kind: 'rigore', seed: hashSeed(this.seed, 'pens', i, n), att: { ...t, lineup }, def: this.team(1 - i), minute: 120, shootout: true };
  }
  settlePens(p) { this.pens = p; }
  get winner() { const [a, b] = this.score; if (a !== b) return a > b ? 0 : 1; return this.pens ? (this.pens[0] > this.pens[1] ? 0 : 1) : null; }
  best() { let b = null; for (const s of this.sides) for (const id of s.played) if (!b || s.rate[id] > b.v) b = { side: s.i, id, v: s.rate[id] }; return b; }
}
export function shootoutDone([a, b], [na, nb]) { // kicks scored and taken
  if (na <= 5 && nb <= 5) { if (a > b + (5 - nb) || b > a + (5 - na)) return true; return na === 5 && nb === 5 && a !== b; }
  return na === nb && a !== b;
}
/** Plays a match to the end with nobody at the controls. */
export function simulate(match) {
  for (let guard = 0; guard < 400; guard++) {
    const n = match.next();
    if (n.type === 'end') break;
    if (n.type === 'half') { for (const i of [0, 1]) { const d = match.sides[i].goals - match.sides[1 - i].goals; match.talk(i, d < 0 ? 'carica' : d > 0 ? 'critica' : 'calma'); match.coach(i); } continue; }
    if (n.type === 'shootout') {
      const s = [0, 0], k = [0, 0]; while (!shootoutDone(s, k)) { const i = k[0] <= k[1] ? 0 : 1; const sp = match.penaltySpec(i, k[i]); const d = autoplay(new Moment(sp), new Policy(new Rng(sp.seed ^ 99), match.sides[i].vision)); if (d.type === 'goal') s[i]++; k[i]++; }
      match.settlePens(s); continue;
    }
    if (n.type === 'moment') match.resolve(autoplay(new Moment(n.spec), new Policy(new Rng(n.spec.seed ^ 0x5bd1), match.sides[n.side].vision)));
  }
  return match;
}
