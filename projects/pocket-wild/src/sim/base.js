// The base around Lina's lamp: buildings, creature jobs, needs, mood, production and raids.
// Coordinates here are metres from the lamp (u east, v south).
import { clamp, turnTo } from './rng.js';
import { HOME } from './world.js';
import { SP } from '../data/species.js';
import { BUILDINGS, RECIPES, CROPS, LAMP, ITEMS } from '../data/items.js';

const R = 30, W = R * 2;
const APT = [0, 8, 14, 22];
const OUT_MAX = 15;
const sum = (o) => Object.values(o || {}).reduce((a, b) => a + b, 0);
const FOODS = ['zuppa', 'pane', 'bacca'];

export const footprint = (type, rot) => { const d = BUILDINGS[type]; return rot % 2 ? [d.d, d.w] : [d.w, d.d]; };

export class Base {
  constructor(sim) {
    this.sim = sim;
    this.S = sim.S.base;
    this.think = 0;
    this.rebuild();
  }

  get blds() { return this.S.blds; }
  get lamp() { return LAMP[Math.max(1, this.S.lamp)]; }
  get radius() { return this.lamp.r; }
  get crew() { return this.sim.mobs.filter((m) => m.side === 'crew'); }
  room() { return this.S.lamp > 0 && this.sim.S.crew.filter((c) => c.at === 'base').length < this.lamp.crew; }
  byId(id) { return this.blds.find((b) => b.id === id); }
  world(b) { return { x: HOME.x + b.u, z: HOME.z + b.v }; }
  countOf(type) { return this.blds.reduce((n, b) => n + (b.type === type ? 1 : 0), 0); }

  // ------------------------------------------------------------ building
  /** Snaps a free point (metres from the lamp) to the piece's grid. */
  snap(type, u, v, rot) {
    const d = BUILDINGS[type];
    if (d.edge) return rot % 2 ? [Math.round(u / 2) * 2, Math.round((v - 1) / 2) * 2 + 1] : [Math.round((u - 1) / 2) * 2 + 1, Math.round(v / 2) * 2];
    if (d.floor || d.roof) return [Math.round((u - 1) / 2) * 2 + 1, Math.round((v - 1) / 2) * 2 + 1];
    const [w, h] = footprint(type, rot);
    return [Math.round(u - w / 2) + w / 2, Math.round(v - h / 2) + h / 2];
  }

  /** null when the piece fits, otherwise a reason. */
  blocked(type, u, v, rot, ignore) {
    const d = BUILDINGS[type], [w, h] = footprint(type, rot);
    if (this.S.lamp < 1) return 'lamp';
    if (!this.sim.tech(d.tech)) return 'tech';
    if (!ignore && this.countOf(type) >= d.max) return 'max';
    if (Math.hypot(u, v) + Math.max(w, h) / 2 > this.radius + 0.6) return 'far';
    if (!d.edge && !d.floor && !d.roof && Math.hypot(Math.max(0, Math.abs(u) - w / 2), Math.max(0, Math.abs(v) - h / 2)) < 2.2) return 'lampzone';
    if (d.edge && Math.hypot(u, v) < 2.4) return 'lampzone';
    for (const b of this.blds) {
      if (b === ignore) continue;
      const e = BUILDINGS[b.type];
      if (d.edge) { if (e.edge && b.u === u && b.v === v && b.rot % 2 === rot % 2) return 'overlap'; continue; }
      if (e.edge || !!d.floor !== !!e.floor || !!d.roof !== !!e.roof) continue;
      const [bw, bh] = footprint(b.type, b.rot);
      if (Math.abs(b.u - u) < (bw + w) / 2 - 0.05 && Math.abs(b.v - v) < (bh + h) / 2 - 0.05) return 'overlap';
    }
    if (!ignore && !this.sim.has(d.cost)) return 'cost';
    return null;
  }

  build(type, u, v, rot = 0) {
    [u, v] = this.snap(type, u, v, rot);
    if (this.blocked(type, u, v, rot)) return null;
    const d = BUILDINGS[type];
    this.sim.take(d.cost);
    const b = { id: this.sim.S.uid++, type, u, v, rot, hp: d.hp, s: {} };
    if (type === 'orto') b.s = { crop: 'bacca', st: 'empty', w: 0, g: 0 };
    this.blds.push(b);
    this.rebuild();
    this.sim.count('built');
    this.sim.count('built_' + type);
    this.sim.xp(4);
    const p = this.world(b);
    this.sim.emit('built', { id: b.id, type, x: p.x, z: p.z });
    return b;
  }

  move(id, u, v, rot) {
    const b = this.byId(id);
    if (!b) return false;
    [u, v] = this.snap(b.type, u, v, rot);
    if (this.blocked(b.type, u, v, rot, b)) return false;
    Object.assign(b, { u, v, rot });
    this.freeJobs(b);
    this.rebuild();
    this.sim.emit('built', { id, type: b.type, x: HOME.x + u, z: HOME.z + v, moved: true });
    return true;
  }

  remove(id) {
    const b = this.byId(id);
    if (!b) return false;
    this.collect(b, true);
    for (const [k, n] of Object.entries(BUILDINGS[b.type].cost)) this.sim.give(k, Math.ceil(n * 0.75));
    if (b.s.in) for (const [k, n] of Object.entries(b.s.in)) this.sim.give(k, n);
    this.blds.splice(this.blds.indexOf(b), 1);
    this.freeJobs(b);
    this.rebuild();
    this.sim.emit('removed', { id });
    return true;
  }

  freeJobs(b) { for (const m of this.crew) if (m.job?.b === b || m.bed === b) { m.job = null; m.bed = null; m.path = null; } }

  rebuild() {
    this.solid = new Uint8Array(W * W);
    this.edges = new Set();
    this.foeEdges = new Set();
    this.floors = new Set();
    this.roofs = new Set();
    this.boxes = [];
    const mark = (u, v, w, h) => { for (let i = Math.ceil(u - w / 2 + R - 0.5); i < u + w / 2 + R - 0.5; i++) for (let j = Math.ceil(v - h / 2 + R - 0.5); j < v + h / 2 + R - 0.5; j++) if (i >= 0 && j >= 0 && i < W && j < W) this.solid[j * W + i] = 1; };
    mark(0, 0, 2, 2);
    for (const b of this.blds) {
      const d = BUILDINGS[b.type], [w, h] = footprint(b.type, b.rot);
      if (d.floor) { this.floors.add(b.u + ',' + b.v); continue; }
      if (d.roof) { this.roofs.add(b.u + ',' + b.v); continue; }
      if (d.edge) {
        const gate = b.type === 'cancello';
        if (d.solid === false && !gate) { // doorway: only the posts are solid
          for (const s of [-0.85, 0.85]) this.boxes.push(b.rot % 2 ? { u: b.u, v: b.v + s, w: 0.2, h: 0.2, b } : { u: b.u + s, v: b.v, w: 0.2, h: 0.2, b });
          continue;
        }
        const set = gate ? this.foeEdges : this.edges;
        // a 2 m piece spans two 1 m cell borders
        for (const s of [-0.5, 0.5]) set.add(b.rot % 2 ? `v${b.u},${b.v + s}` : `h${b.u + s},${b.v}`);
        this.boxes.push(b.rot % 2 ? { u: b.u, v: b.v, w: 0.26, h: 2, b, gate } : { u: b.u, v: b.v, w: 2, h: 0.26, b, gate });
        continue;
      }
      if (d.solid === false) continue;
      mark(b.u, b.v, w, h);
      this.boxes.push({ u: b.u, v: b.v, w: w * 0.86, h: h * 0.86, b });
    }
  }

  floorAt(x, z) {
    if (!this.floors.size) return 0;
    const u = Math.floor((x - HOME.x) / 2) * 2 + 1, v = Math.floor((z - HOME.z) / 2) * 2 + 1;
    return this.floors.has(u + ',' + v) ? 0.12 : 0;
  }
  roofed(u, v) { return this.roofs.has(Math.floor(u / 2) * 2 + 1 + ',' + (Math.floor(v / 2) * 2 + 1)); }

  collide(p, r, friend) {
    const u = p.x - HOME.x, v = p.z - HOME.z;
    if (Math.abs(u) > R + 2 || Math.abs(v) > R + 2) return;
    const d = Math.hypot(u, v);
    if (d < 1.25 + r && d > 1e-3) { p.x = HOME.x + u / d * (1.25 + r); p.z = HOME.z + v / d * (1.25 + r); }
    for (const b of this.boxes) {
      if ((b.gate && friend) || b.b.hp <= 0) continue;
      const du = p.x - HOME.x - b.u, dv = p.z - HOME.z - b.v, hw = b.w / 2, hh = b.h / 2;
      const cu = clamp(du, -hw, hw), cv = clamp(dv, -hh, hh), eu = du - cu, ev = dv - cv, q = Math.hypot(eu, ev);
      if (q >= r) continue;
      if (q > 1e-4) { p.x += eu / q * (r - q); p.z += ev / q * (r - q); } else if (hw - Math.abs(du) < hh - Math.abs(dv)) p.x += (du < 0 ? -1 : 1) * (hw - Math.abs(du) + r); else p.z += (dv < 0 ? -1 : 1) * (hh - Math.abs(dv) + r);
    }
  }

  // ------------------------------------------------------------ pathfinding
  open(i, j) { return i >= 0 && j >= 0 && i < W && j < W && !this.solid[j * W + i]; }
  wall(i, j, di, dj) { // crossing from cell (i,j) to its orthogonal neighbour
    return di ? this.edges.has(`v${i + (di > 0 ? 1 : 0) - R},${j - R + 0.5}`) : this.edges.has(`h${i - R + 0.5},${j + (dj > 0 ? 1 : 0) - R}`);
  }

  /** A* on 1 m cells; ends next to the goal when the goal itself is solid. Returns [[u,v]...] or null. */
  path(u0, v0, u1, v1, near = 0) {
    const cell = (a) => clamp(Math.floor(a + R), 0, W - 1);
    let si = cell(u0), sj = cell(v0);
    const gi = cell(u1), gj = cell(v1);
    if (!this.open(si, sj)) { out: for (let r = 1; r < 4; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (this.open(si + a, sj + b)) { si += a; sj += b; break out; } }
    const g = new Float32Array(W * W).fill(1e9), from = new Int32Array(W * W).fill(-1), heap = [];
    const h = (i, j) => { const a = Math.abs(i - gi), b = Math.abs(j - gj); return Math.max(a, b) + 0.41 * Math.min(a, b); };
    const push = (f, k) => { heap.push([f, k]); let n = heap.length - 1; while (n) { const q = (n - 1) >> 1; if (heap[q][0] <= heap[n][0]) break; [heap[q], heap[n]] = [heap[n], heap[q]]; n = q; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let n = 0; for (;;) { let c = 2 * n + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[n][0] <= heap[c][0]) break; [heap[c], heap[n]] = [heap[n], heap[c]]; n = c; } } return top; };
    const s = sj * W + si;
    g[s] = 0; push(h(si, sj), s);
    let best = s, bh = h(si, sj);
    const goalD = Math.max(near, this.open(gi, gj) ? 0 : 1.5);
    while (heap.length) {
      const [f, k] = pop(), i = k % W, j = (k / W) | 0, hh = h(i, j);
      if (f - hh > g[k] + 1e-3) continue;
      if (hh < bh) { bh = hh; best = k; }
      if (hh <= goalD) { best = k; break; }
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        if ((!a && !b) || !this.open(i + a, j + b)) continue;
        if (a && b) { if (!this.open(i + a, j) || !this.open(i, j + b) || this.wall(i, j, a, 0) || this.wall(i, j, 0, b) || this.wall(i + a, j, 0, b) || this.wall(i, j + b, a, 0)) continue; } else if (this.wall(i, j, a, b)) continue;
        const q = (j + b) * W + i + a, c = g[k] + (a && b ? 1.41 : 1);
        if (c < g[q] - 1e-4) { g[q] = c; from[q] = k; push(c + h(i + a, j + b), q); }
      }
    }
    const reached = bh <= goalD + 0.01, out = [];
    for (let k = best; k !== -1 && k !== s; k = from[k]) out.push([(k % W) - R + 0.5, ((k / W) | 0) - R + 0.5]);
    out.reverse();
    out.reached = reached;
    return out;
  }

  // ------------------------------------------------------------ crew
  enter(c) {
    const s = this.sim, st = s.crewStats(c), a = s.rng.range(0, 6.283);
    const m = s.mob({ sp: c.sp, lvl: c.lvl, side: 'crew', rec: c, uid: c.uid, x: HOME.x + Math.cos(a) * 3.4, z: HOME.z + Math.sin(a) * 3.4, scale: c.alpha ? 1.2 : 1 });
    Object.assign(m, { max: st.hp, hp: Math.max(1, c.hp), atk: st.atk, def: st.def, job: null, path: null, carry: null, task: 'idle', idleT: s.rng.range(0, 2), emo: null });
    if (c.hp <= 0) { m.st = 'faint'; }
    return m;
  }
  leave(c) {
    const m = this.crew.find((q) => q.rec === c);
    if (!m) return;
    if (m.carry) this.sim.give(m.carry.id, m.carry.n);
    c.hp = Math.max(1, m.hp);
    this.sim.kill(m);
  }
  send(c) { if (this.room()) { c.at = 'base'; this.enter(c); } else c.at = 'box'; }
  store() { for (const m of this.crew) m.rec.hp = Math.max(1, m.hp); }
  petted(m) { m.job = null; m.path = null; m.task = 'happy'; m.taskT = 1.6; m.emo = 'love'; m.anim = 'happy'; }
  faint(m) { m.job = null; m.path = null; m.task = 'sleep'; m.taskT = 30; m.hp = m.max * 0.2; m.rec.mood = Math.max(0, m.rec.mood - 10); m.carry = null; }

  apt(m, job) { return m.d.jobs[job] || 0; }
  speed(m, job) {
    const a = this.apt(m, job), r = m.rec;
    return (APT[a] || 4) * (0.55 + 0.65 * r.mood / 100) * (1 + 0.025 * (m.lvl - 1)) * (r.rest < 15 ? 0.6 : 1) * (r.food < 5 ? 0.5 : 1) * (m.rec.alpha ? 1.2 : 1);
  }

  has(type) { return this.blds.some((b) => b.type === type && b.hp > 0); }
  nearest(type, m, f) {
    let best = null, bd = 1e9;
    for (const b of this.blds) if (b.type === type && b.hp > 0 && (!f || f(b))) { const d = Math.hypot(b.u - (m.x - HOME.x), b.v - (m.z - HOME.z)); if (d < bd) { bd = d; best = b; } }
    return best;
  }

  /** All the work available to this creature, scored. */
  offers(m) {
    const inv = this.sim.S.inv, out = [], u = m.x - HOME.x, v = m.z - HOME.z;
    const busy = (b, k) => this.crew.reduce((n, q) => n + (q !== m && q.job?.b === b && (!k || q.job.k === k) ? 1 : 0), 0);
    const add = (k, job, b, pr, o = {}) => {
      const a = this.apt(m, job);
      if (!a && job !== 'carry') return;
      if (m.rec.off && m.rec.off[job]) return;
      out.push({ k, job, b, score: a * 7 + pr - Math.hypot(b.u - u, b.v - v) * 0.22, ...o });
    };
    const chest = this.has('cassa');
    for (const b of this.blds) {
      if (b.hp <= 0) { if (!busy(b)) add('repair', this.apt(m, 'craft') ? 'craft' : 'carry', b, 14); continue; }
      const d = BUILDINGS[b.type], n = sum(b.s.out);
      if (n > 0 && chest && !busy(b, 'haul') && b.type !== 'cassa') add('haul', 'carry', b, 2 + n * 0.9);
      if (d.yields && n < OUT_MAX && busy(b, 'work') < d.slots) add('work', d.job, b, 4);
      if (b.type === 'orto') {
        const free = busy(b) < d.slots;
        if (b.s.st === 'empty' && free) add('sow', 'sow', b, 9);
        if (b.s.st === 'sown' && free) add('water', 'water', b, 10);
        if (b.s.st === 'ripe' && free && chest) add('reap', this.apt(m, 'sow') ? 'sow' : 'carry', b, 11);
      }
      if (b.s.rec && b.s.left !== 0 && n < OUT_MAX) {
        const r = RECIPES[b.s.rec];
        if (r && !busy(b, 'craft') && (b.s.in || Object.entries(r.in).every(([k, q]) => (inv[k] || 0) >= q))) add('craft', r.job, b, 8);
      }
      if (b.type === 'campana' && !busy(b)) add('guard', 'guard', b, 5);
      if (b.type === 'carillon' && !busy(b)) add('sing', 'sing', b, 5);
    }
    return out.sort((a, b) => b.score - a.score);
  }

  /** Where a worker stands for a building. */
  spot(b, k, m) {
    const [w, h] = footprint(b.type, b.rot), a = b.rot * Math.PI / 2;
    if (b.type === 'orto') { const s = ((m.id * 7 + Math.floor((b.s.w || 0) / 9)) % 5) / 4 - 0.5; return [b.u + s * (w - 1.4), b.v + (m.id % 2 ? 0.4 : -0.4) * (h - 1.6)]; }
    if (b.type === 'campana' && k === 'guard') return [b.u + Math.sin(a) * 1.7, b.v + Math.cos(a) * 1.7];
    const o = m.id % 2 && k === 'work' ? 0.62 : 0, f = Math.abs(Math.sin(a) * w + Math.cos(a) * h) / 2 + 0.35 + m.r * 0.7;
    return [b.u + Math.sin(a) * f + Math.cos(a) * o, b.v + Math.cos(a) * f - Math.sin(a) * o];
  }

  go(m, u, v, near = 0) {
    m.path = this.path(m.x - HOME.x, m.z - HOME.z, u, v, near);
    m.pi = 0;
    if (m.path.reached && this.open(Math.floor(u + R), Math.floor(v + R))) m.path.push([u, v]);
    m.goal = [u, v];
    m.stuck = 0;
    return m.path.reached;
  }

  /** Follows the path. True once arrived. */
  follow(m, dt, sp) {
    const q = m.path;
    if (!q || m.pi >= q.length) { m.speed = 0; return true; }
    const [u, v] = q[m.pi], x = HOME.x + u, z = HOME.z + v, dx = x - m.x, dz = z - m.z, d = Math.hypot(dx, dz);
    const st = sp * dt;
    if (d < Math.max(0.22, st)) { m.pi++; m.stuck = 0; if (m.pi >= q.length) { m.speed = 0; return true; } } else {
      m.yaw = turnTo(m.yaw, Math.atan2(dx, dz), dt * 9);
      m.x += dx / d * st; m.z += dz / d * st;
      m.stuck += dt;
      if (m.stuck > 4) { m.pi++; m.stuck = 0; }
    }
    m.speed = sp;
    m.y = this.sim.ground(m.x, m.z) + this.floorAt(m.x, m.z);
    return false;
  }

  face(m, b, dt) { m.yaw = turnTo(m.yaw, Math.atan2(HOME.x + b.u - m.x, HOME.z + b.v - m.z), dt * 8); }

  step(dt) {
    const sim = this.sim;
    this.stepFields(dt);
    this.stepRaid(dt);
    if (this.helper) this.stepHelper(dt);
    const music = this.crew.some((m) => m.job?.k === 'sing' && m.arrived), n = this.crew.length;
    for (const m of this.crew) {
      m.flash = Math.max(0, m.flash - dt);
      const r = m.rec, asleep = m.task === 'sleep';
      r.food = Math.max(0, r.food - dt * (asleep ? 0.05 : 0.17));
      r.rest = clamp(r.rest + dt * (asleep ? (m.bed ? 1.5 : 0.7) : -0.14), 0, 100);
      m.hp = Math.min(m.max, m.hp + dt * m.max * (asleep ? 0.03 : 0.008));
      let want = 42 + (r.food > 25 ? 16 : -14) + (r.rest > 25 ? 10 : -12) + (this.countOf('cuccia') >= n ? 10 : 0) + (music ? 14 : 0) + Math.min(8, (r.trust || 0) * 0.1) + (sim.lit(0) ? 4 : 0) + (m.roof ? 6 : 0);
      if (n > this.lamp.crew) want -= 15;
      r.mood = clamp(r.mood + clamp(want - r.mood, -1, 1) * dt * 0.22, 0, 100);
      this.live(m, dt);
    }
  }

  live(m, dt) {
    const sim = this.sim, r = m.rec, walk = Math.max(1.7, m.d.walk * 1.45), run = Math.min(m.d.run, 5.4);
    if (this.sim.raid && this.fight(m, dt, run)) return;
    if (m.task === 'happy' || m.task === 'play') { m.taskT -= dt; m.speed = 0; m.anim = 'happy'; if (m.taskT <= 0) { m.task = 'idle'; m.emo = null; } return; }
    if (m.task === 'sleep') {
      if (m.path && !this.follow(m, dt, walk)) { m.anim = 'walk'; return; }
      if (m.bed) { const b = m.bed; m.x += (HOME.x + b.u - m.x) * Math.min(1, dt * 4); m.z += (HOME.z + b.v - m.z) * Math.min(1, dt * 4); m.y = sim.ground(m.x, m.z) + this.floorAt(m.x, m.z) + 0.3; }
      m.path = null; m.anim = 'sleep'; m.emo = 'zzz'; m.taskT -= dt;
      m.roof = this.roofed(m.x - HOME.x, m.z - HOME.z);
      if ((r.rest > 96 || (!sim.night && r.rest > 60)) && m.taskT <= 0) { m.task = 'idle'; m.bed = null; m.emo = null; m.y = sim.ground(m.x, m.z); }
      return;
    }
    if (m.task === 'eat') {
      if (m.path && !this.follow(m, dt, walk * 1.2)) { m.anim = 'walk'; return; }
      if (m.path) { m.path = null; const f = this.foodFor(m); if (!f) { m.task = 'idle'; m.emo = 'hungry'; m.noFood = 20; return; } sim.S.inv[f]--; m.eating = f; m.taskT = 3.2; }
      m.anim = 'eat'; m.speed = 0; m.taskT -= dt;
      if (m.taskT <= 0) { const it = ITEMS[m.eating]; r.food = Math.min(100, r.food + it.food * 2.2); r.mood = Math.min(100, r.mood + (it.food > 20 ? 10 : 2) + (m.eating === m.d.diet ? 4 : 0)); m.task = 'idle'; m.emo = 'yum'; m.emoT = 2; }
      return;
    }
    m.noFood = Math.max(0, (m.noFood || 0) - dt);
    if (m.emoT > 0) { m.emoT -= dt; if (m.emoT <= 0) m.emo = null; }
    // needs come before work, unless hands are full
    if (!m.carry) {
      if (r.food < 30 && m.noFood <= 0) {
        const bowl = this.nearest('ciotola', m);
        if (bowl && this.foodFor(m)) { this.quit(m); m.task = 'eat'; this.go(m, ...this.spot(bowl, 'eat', m), 0.5); return; }
        m.emo = 'hungry'; m.emoT = 3; m.noFood = 9;
      }
      const lateGuard = this.apt(m, 'guard') > 0 && r.rest > 30;
      if (r.rest < 12 || (sim.night && r.rest < 88 && !lateGuard)) {
        this.quit(m); m.task = 'sleep'; m.taskT = 4;
        const taken = new Set(this.crew.filter((q) => q !== m && q.bed).map((q) => q.bed.id));
        m.bed = this.nearest('cuccia', m, (b) => !taken.has(b.id));
        if (m.bed) this.go(m, m.bed.u, m.bed.v, 1.5); else { const a = m.id * 2.4; this.go(m, Math.cos(a) * 3.6, Math.sin(a) * 3.6, 0.5); }
        return;
      }
    }
    if (m.job) { this.work(m, dt, walk); return; }
    m.idleT -= dt;
    if (m.idleT <= 0) {
      m.idleT = sim.rng.range(0.7, 1.3);
      if (r.mood < 26 && sim.rng.chance(0.55)) { m.task = 'play'; m.taskT = 5; m.emo = 'sad'; return; }
      const o = this.offers(m)[0];
      if (o) { this.start(m, o); return; }
      const a = sim.rng.range(0, 6.283), q = sim.rng.range(3, Math.min(10, this.radius - 3));
      if (sim.rng.chance(0.35)) this.go(m, Math.cos(a) * q, Math.sin(a) * q);
    }
    if (m.path && !this.follow(m, dt, m.d.walk)) m.anim = 'walk'; else { m.path = null; m.anim = 'idle'; m.speed = 0; m.y = sim.ground(m.x, m.z) + this.floorAt(m.x, m.z); }
  }

  foodFor(m) {
    const inv = this.sim.S.inv, d = m.d.diet;
    if (ITEMS[d]?.food && inv[d] > 0) return d;
    return FOODS.find((f) => inv[f] > 0) || null;
  }

  quit(m) { m.job = null; m.path = null; m.arrived = false; }

  start(m, o) {
    m.job = o; m.arrived = false; m.path = null; m.emo = null;
    m.phase = o.k === 'craft' && !o.b.s.in ? 'fetch' : 'go';
    if (m.phase === 'fetch') {
      const c = this.nearest('cassa', m);
      if (c) { this.go(m, ...this.spot(c, 'haul', m), 0.5); return; }
      this.load(o.b); m.phase = 'go';
    }
    if (!this.go(m, ...this.spot(o.b, o.k, m), 0.4) && !m.path.length) { m.job = null; m.idleT = 3; }
  }

  load(b) { const r = RECIPES[b.s.rec]; if (r && !b.s.in && this.sim.pay(r.in)) { b.s.in = { ...r.in }; b.s.w = 0; return true; } return !!b.s.in; }

  work(m, dt, walk) {
    const j = m.job, b = j.b, sim = this.sim;
    if (!this.blds.includes(b)) { this.quit(m); return; }
    if (!m.arrived) {
      if (!this.follow(m, dt, m.carry ? walk * 0.95 : walk * 1.15)) { m.anim = m.carry ? 'carry' : 'walk'; return; }
      if (m.phase === 'fetch') {
        if (!RECIPES[b.s.rec] || !this.load(b)) { this.quit(m); return; }
        m.carry = { id: Object.keys(RECIPES[b.s.rec].in)[0], n: 0 };
        m.phase = 'go'; this.go(m, ...this.spot(b, j.k, m), 0.4);
        sim.emit('pick', { x: m.x, y: m.y, z: m.z });
        return;
      }
      if (m.phase === 'deliver') {
        if (m.carry) { sim.give(m.carry.id, m.carry.n, m.x, m.y + 1, m.z); if (m.carry.more) for (const [k, n] of Object.entries(m.carry.more)) sim.give(k, n, m.x, m.y + 1, m.z); sim.count('hauled'); sim.emit('stow', { x: m.x, y: m.y, z: m.z, id: m.carry.id }); }
        m.carry = null; this.done(m, 0.5); return;
      }
      if (m.phase === 'go' && j.k === 'craft') m.carry = null;
      m.arrived = true; m.path = null; m.workT = 0;
    }
    this.face(m, b, dt);
    m.speed = 0; m.workT += dt;
    const v = this.speed(m, j.job) * dt;
    m.anim = { work: j.job, sow: 'sow', water: 'water', craft: j.job, reap: 'eat', guard: 'guard', sing: 'sing', repair: 'craft', haul: 'eat' }[j.k];
    const w = this.world(b);
    if (j.k === 'haul') {
      if (m.workT > 0.8) {
        const out = b.s.out || {}, ks = Object.keys(out).filter((k) => out[k] > 0);
        if (!ks.length) { this.quit(m); return; }
        const cap = 5 + this.apt(m, 'carry') * 4; let left = cap; const got = {};
        for (const k of ks) { const n = Math.min(left, out[k]); if (n > 0) { out[k] -= n; if (!out[k]) delete out[k]; got[k] = n; left -= n; } }
        const [id, ...rest] = Object.keys(got);
        m.carry = { id, n: got[id], more: rest.length ? Object.fromEntries(rest.map((k) => [k, got[k]])) : null };
        this.deliver(m);
      }
      return;
    }
    if (j.k === 'work') {
      const d = BUILDINGS[b.type];
      b.s.w = (b.s.w || 0) + v;
      if (b.s.w >= d.work) {
        b.s.w = 0;
        this.produce(b, d.yields);
        if (b.type === 'cava' && sim.rng.chance(0.3)) this.produce(b, { [sim.rng.chance(0.55) ? 'argilla' : 'rame']: 2 }, true);
        if (b.type === 'ceppaia' && sim.rng.chance(0.3)) this.produce(b, { fibra: 2 }, true);
        this.done(m, 1.2, w);
      }
    } else if (j.k === 'sow') {
      b.s.w += v; if (b.s.st !== 'empty') { this.quit(m); return; }
      if (b.s.w >= 45) { b.s.st = 'sown'; b.s.w = 0; this.done(m, 1, w); }
    } else if (j.k === 'water') {
      b.s.w += v * (this.has('cisterna') ? 2 : 1); if (b.s.st !== 'sown') { this.quit(m); return; }
      if (b.s.w >= 45) { b.s.st = 'grow'; b.s.w = 0; b.s.g = 0; this.done(m, 1, w); }
    } else if (j.k === 'reap') {
      if (b.s.st !== 'ripe') { this.quit(m); return; }
      b.s.w += v * 1.6;
      if (b.s.w >= 26) {
        const y = CROPS[b.s.crop].yields, [id, n] = Object.entries(y)[0];
        b.s.st = 'empty'; b.s.w = 0;
        m.carry = { id, n }; sim.count('reaped'); sim.count('jobs');
        this.deliver(m);
      }
    } else if (j.k === 'craft') {
      const r = RECIPES[b.s.rec];
      if (!r || !b.s.in) { this.quit(m); return; }
      b.s.w = (b.s.w || 0) + v;
      if (b.s.w >= r.work) { this.finish(b); this.done(m, 1.5, w); }
    } else if (j.k === 'repair') {
      b.fix = (b.fix || 0) + v;
      if (b.fix > 60) { b.fix = 0; b.hp = BUILDINGS[b.type].hp; this.rebuild(); sim.emit('fixed', { id: b.id, ...w }); this.done(m, 1.5, w); }
    } else if (j.k === 'guard' || j.k === 'sing') {
      if (m.workT > 24) { this.done(m, 0.8, w); }
    }
  }

  deliver(m) {
    const c = this.nearest('cassa', m);
    if (!c) { this.sim.give(m.carry.id, m.carry.n); m.carry = null; this.quit(m); return; }
    m.phase = 'deliver'; m.arrived = false;
    this.go(m, ...this.spot(c, 'haul', m), 0.5);
  }

  produce(b, y, extra) {
    b.s.out = b.s.out || {};
    for (const [k, n] of Object.entries(y)) { b.s.out[k] = (b.s.out[k] || 0) + n; this.S.made[k] = (this.S.made[k] || 0) + n; this.sim.count('made_' + k, n); }
    if (!extra) this.sim.emit('made', { id: b.id, item: Object.keys(y)[0], x: HOME.x + b.u, z: HOME.z + b.v });
  }

  finish(b) {
    const r = RECIPES[b.s.rec];
    b.s.in = null; b.s.w = 0;
    if (b.s.left > 0) b.s.left--;
    this.produce(b, r.out);
    this.sim.xp(3);
  }

  /** One job completed: this is where living colour comes from. */
  done(m, k, w) {
    const r = m.rec, sim = this.sim;
    sim.addColour(0.12 * k * (0.4 + r.mood / 100));
    sim.xpCrew(r, 2.2 * k);
    sim.count('jobs');
    if (w) { sim.emit('jobdone', { x: w.x, z: w.z, uid: m.uid }); sim.xp(0.6); }
    this.quit(m);
    m.idleT = 0.35;
  }

  // ------------------------------------------------------------ fields and orders
  stepFields(dt) {
    for (const b of this.blds) if (b.type === 'orto' && b.s.st === 'grow') {
      b.s.g += dt;
      if (b.s.g >= CROPS[b.s.crop].grow) { b.s.st = 'ripe'; b.s.w = 0; this.sim.emit('ripe', { id: b.id }); }
    }
  }

  setCrop(id, crop) { const b = this.byId(id); if (!b || !CROPS[crop] || !this.sim.tech(CROPS[crop].tech)) return false; if (b.s.crop !== crop) b.s = { ...b.s, crop, st: 'empty', w: 0, g: 0 }; return true; }

  /** n = how many times; -1 repeats for ever. */
  order(id, rec, n) {
    const b = this.byId(id), r = RECIPES[rec];
    if (!b || !r || r.station !== b.type || !this.sim.tech(r.tech)) return false;
    if (b.s.rec !== rec && b.s.in) { for (const [k, q] of Object.entries(b.s.in)) this.sim.give(k, q); b.s.in = null; b.s.w = 0; }
    if (b.s.rec === rec && n > 0 && b.s.left > 0) b.s.left = Math.min(99, b.s.left + n); else b.s.left = n;
    b.s.rec = rec;
    this.sim.count('orders');
    return true;
  }
  cancel(id) { const b = this.byId(id); if (!b) return; if (b.s.in) for (const [k, q] of Object.entries(b.s.in)) this.sim.give(k, q); b.s.in = null; b.s.rec = null; b.s.left = 0; b.s.w = 0; }

  /** The player works at a bench with their own hands. */
  help(id) { const b = this.byId(id); if (!b) return false; this.helper = { b, x: this.sim.P.x, z: this.sim.P.z }; return true; }
  stepHelper(dt) {
    const { b, x, z } = this.helper, P = this.sim.P;
    if (!this.blds.includes(b) || Math.hypot(P.x - x, P.z - z) > 0.4 || P.st !== 'free' || !b.s.rec || b.s.left === 0) { this.helper = null; return; }
    if (!b.s.in && !this.load(b)) { this.helper = null; this.sim.emit('nomats', {}); return; }
    P.anim = 'gather'; P.yaw = Math.atan2(HOME.x + b.u - P.x, HOME.z + b.v - P.z);
    const r = RECIPES[b.s.rec];
    b.s.w = (b.s.w || 0) + dt * 24;
    if (b.s.w >= r.work) { this.finish(b); this.collect(b); this.sim.count('crafted'); }
  }

  collect(b, quiet) {
    const out = b.s.out;
    if (!out || !sum(out)) return false;
    const w = this.world(b);
    for (const [k, n] of Object.entries(out)) this.sim.give(k, n, w.x, this.sim.P.y + 1, w.z);
    b.s.out = {};
    if (!quiet) this.sim.emit('collect', w);
    return true;
  }
  /** Sowing and watering with your own hands: slower than a creature, but no field ever waits for one. */
  tend(id) {
    const b = this.byId(id), P = this.sim.P;
    if (!b || b.type !== 'orto' || P.st !== 'free' || (b.s.st !== 'empty' && b.s.st !== 'sown')) return false;
    const w = this.world(b), k = b.s.st === 'empty' ? 'sow' : 'water';
    P.st = 'gather'; P.t = P.dur = 0.9; P.anim = 'gather'; P.node = null; P.yaw = Math.atan2(w.x - P.x, w.z - P.z);
    b.s.w = 0; b.s.g = 0; b.s.st = k === 'sow' ? 'sown' : 'grow';
    this.sim.emit('tend', { k, ...w });
    return true;
  }
  harvestBy(b) { const [id, n] = Object.entries(CROPS[b.s.crop].yields)[0], w = this.world(b); b.s.st = 'empty'; b.s.w = 0; this.sim.give(id, n, w.x, this.sim.P.y + 1, w.z); this.sim.count('reaped'); this.sim.emit('collect', w); }
  repair(b) { b.hp = BUILDINGS[b.type].hp; this.rebuild(); }

  useAt(x, z) {
    const u = x - HOME.x, v = z - HOME.z;
    if (Math.abs(u) > R || Math.abs(v) > R) return null;
    let best = null, bd = 1.5;
    if (Math.hypot(u, v) < (this.S.lamp ? 3 : 4.6)) { best = { kind: 'lamp', d: 0.9 }; }
    for (const b of this.blds) {
      const d = BUILDINGS[b.type];
      if (d.edge || d.floor || d.roof) continue;
      const [w, h] = footprint(b.type, b.rot), q = Math.hypot(Math.max(0, Math.abs(u - b.u) - w / 2), Math.max(0, Math.abs(v - b.v) - h / 2));
      if (q > bd) continue;
      const craft = Object.values(RECIPES).some((r) => r.station === b.type);
      if (b.type === 'orto' && b.s.st === 'ripe') { best = { kind: 'harvest', b, d: q }; bd = q; } else if (sum(b.s.out) > 0 && !craft) { best = { kind: 'collect', b, d: q }; bd = q; } else if (craft || b.type === 'orto' || b.type === 'ceppaia' || b.type === 'cava') { best = { kind: 'station', b, d: q }; bd = q; }
    }
    return best;
  }

  // ------------------------------------------------------------ lamp
  lampNext() { return LAMP[this.S.lamp + 1] || null; }
  canUpgrade() { const n = this.lampNext(); return !!n && this.sim.S.colour >= (n.colour || 0) && this.sim.has(n.in || {}); }
  upgrade() {
    const n = this.lampNext();
    if (!n || !this.canUpgrade()) return false;
    this.sim.take(n.in || {});
    this.S.lamp++;
    this.S.hp = this.lampHp;
    this.sim.xp(25 * this.S.lamp);
    this.sim.emit('lamp', { lvl: this.S.lamp });
    if (this.S.lamp === 2) this.S.nextRaid = this.sim.day + (this.sim.dayT < 0.45 ? 0 : 1); // enough daylight left to get ready
    return true;
  }
  get lampHp() { return 300 + 100 * this.S.lamp; }
  pour(n) { n = Math.min(n, this.sim.S.inv.colore || 0); if (!n) return 0; this.sim.S.inv.colore -= n; this.sim.addColour(n * 3); this.sim.emit('pour', { n }); return n; }

  // ------------------------------------------------------------ raids
  stepRaid(dt) {
    const sim = this.sim, S = this.S;
    if (!sim.raid) {
      if (S.lamp >= 2 && S.nextRaid && sim.day >= S.nextRaid && sim.dayT > 0.79 && sim.dayT < 0.86 && !sim.draw && !sim.boss) {
        const waves = 2 + Math.min(2, S.lamp - 2), a = sim.rng.range(0, 6.283);
        sim.raid = { t: -22, wave: 0, waves, a, killed: 0, total: 0 };
        sim.emit('raidwarn', { a });
      }
      return;
    }
    const r = sim.raid;
    r.t += dt;
    const left = sim.mobs.filter((m) => m.side === 'raid').length;
    if (r.t >= 0 && r.wave < r.waves && (r.t > 34 || !left)) {
      r.wave++; r.t = 0.01;
      const n = Math.round((3 + S.lamp + r.wave) * sim.diff.raid);
      for (let i = 0; i < n; i++) {
        const a = r.a + sim.rng.range(-0.5, 0.5) + (r.wave === 3 ? Math.PI : 0), d = this.radius + sim.rng.range(12, 18);
        const sp = r.wave === r.waves && i === 0 ? 'gommone' : sim.rng.chance(0.35) ? 'strappo' : 'macchia';
        sim.mob({ sp, blot: true, stained: true, side: 'raid', lvl: Math.max(1, sim.P.lvl - 1), x: HOME.x + Math.cos(a) * d, z: HOME.z + Math.sin(a) * d, el: null, st: 'march' });
        r.total++;
      }
      sim.emit('wave', { n: r.wave, of: r.waves });
    }
    if (r.wave >= r.waves && (!left ? r.t > 1 : r.t > 80)) this.endRaid(true); // whatever is left dries up by itself
  }

  endRaid(won) {
    const sim = this.sim;
    sim.raid = null;
    this.S.nextRaid = sim.day + 2;
    this.S.raids++;
    for (const m of [...sim.mobs]) if (m.side === 'raid') sim.kill(m);
    if (won) { sim.count('raids'); sim.addColour(12 + 4 * this.S.lamp); sim.xp(50 + 20 * this.S.lamp); sim.give('colore', 4); for (const m of this.crew) m.rec.mood = Math.min(100, m.rec.mood + 12); } else {
      for (const k of Object.keys(sim.S.inv)) if (!k.startsWith('foglio')) sim.S.inv[k] = Math.floor(sim.S.inv[k] * 0.85);
      for (const m of this.crew) m.rec.mood = Math.max(5, m.rec.mood - 22);
    }
    this.S.hp = this.lampHp;
    sim.emit('raidend', { won });
  }

  targetPos(t) {
    if (t.b === 'lamp') return { x: HOME.x, z: HOME.z, y: this.sim.ground(HOME.x, HOME.z), r: 1.3, bld: 'lamp' };
    const b = this.byId(t.b);
    return b && b.hp > 0 ? { ...this.world(b), y: 0, r: Math.min(...footprint(b.type, b.rot)) / 2, bld: b } : null;
  }

  raider(m, dt) {
    const sim = this.sim, P = sim.P;
    m.lookT = (m.lookT || 0) - dt;
    if (m.lookT <= 0) {
      m.lookT = 0.8;
      m.target = { b: 'lamp' };
      let bd = 7;
      if (P.st !== 'faint') { const d = Math.hypot(P.x - m.x, P.z - m.z); if (d < bd) { bd = d; m.target = 'player'; } }
      for (const q of sim.mobs) if ((q.side === 'ally' || (q.side === 'crew' && q.fighting)) && !q.ridden) { const d = Math.hypot(q.x - m.x, q.z - m.z); if (d < Math.min(bd, 4)) { bd = d; m.target = q.id; } }
      if (m.d.hover === undefined || m.sp !== 'strappo') for (const b of this.boxes) if (b.b.hp > 0) { const d = Math.hypot(Math.max(0, Math.abs(m.x - HOME.x - b.u) - b.w / 2), Math.max(0, Math.abs(m.z - HOME.z - b.v) - b.h / 2)); if (d < m.r + 0.45 && bd > 2) { bd = 2; m.target = { b: b.b.id }; } }
    }
    const f = sim.targetPos(m);
    if (!f) { m.lookT = 0; return; }
    const d = Math.hypot(f.x - m.x, f.z - m.z) - f.r - m.r;
    if (d < m.reach) {
      m.speed = 0; m.yaw = turnTo(m.yaw, Math.atan2(f.x - m.x, f.z - m.z), dt * 6); m.anim = 'idle';
      if (m.cd <= 0) { m.st = 'strike'; m.t = 0.95; m.hitAt = 0.42; m.struck = false; m.cd = sim.rng.range(1.6, 2.6); m.anim = 'attack'; m.animT = -0.12; }
    } else { sim.walk(m, f.x, f.z, m.d.run * 0.8, dt); m.anim = 'run'; }
    if (m.st === 'chase') m.st = 'march';
  }

  damage(b, n) {
    if (b === 'lamp') { this.S.hp -= n; this.sim.emit('lamphit', { hp: this.S.hp / this.lampHp }); if (this.S.hp <= 0) this.endRaid(false); return; }
    b.hp -= n;
    const w = this.world(b);
    this.sim.emit('bldhit', { id: b.id, ...w });
    if (b.hp <= 0) { b.hp = 0; this.freeJobs(b); this.rebuild(); this.sim.emit('broken', { id: b.id, ...w }); }
  }

  fight(m, dt, run) {
    const sim = this.sim, g = this.apt(m, 'guard');
    m.fighting = g > 0;
    if (m.carry) { sim.give(m.carry.id, m.carry.n); m.carry = null; }
    if (m.job || m.task !== 'idle') { this.quit(m); m.task = 'idle'; m.bed = null; m.emo = null; }
    m.cd -= dt; m.skillCd -= dt;
    if (m.busy > 0) { m.busy -= dt; m.t -= dt; return true; }
    if (!g) {
      const a = m.id * 2.4;
      if (Math.hypot(m.x - HOME.x, m.z - HOME.z) > 4.6) { m.rt = (m.rt || 0) - dt; if (m.rt <= 0 || !m.path) { m.rt = 1.5; this.go(m, Math.cos(a) * 2.9, Math.sin(a) * 2.9, 0.6); } this.follow(m, dt, run); m.anim = 'run'; } else { m.speed = 0; m.anim = 'idle'; m.emo = 'scared'; }
      return true;
    }
    let f = null, bd = this.has('campana') ? 26 : 14;
    for (const q of sim.mobs) if (q.side === 'raid') { const d = Math.hypot(q.x - m.x, q.z - m.z); if (d < bd) { bd = d; f = q; } }
    if (!f) { m.speed = 0; m.anim = 'guard'; return true; }
    const d = bd - f.r - m.r;
    if (m.skillCd <= 0 && d < 5 && m.d.skill.kind !== 'heal') { sim.useSkill(m, f); m.st = 'idle'; return true; }
    if (d < m.reach) {
      m.yaw = turnTo(m.yaw, Math.atan2(f.x - m.x, f.z - m.z), dt * 9); m.speed = 0;
      if (m.cd <= 0) { m.cd = 1.4 - 0.15 * g; m.busy = 0.55; m.anim = 'attack'; m.animT = 0; sim.hurtMob(f, m.atk * (0.9 + 0.2 * g), m.el, m.id); }
    } else { m.rt = (m.rt || 0) - dt; if (m.rt <= 0 || !m.path) { m.rt = 0.6; this.go(m, f.x - HOME.x, f.z - HOME.z, 0.5); if (!m.path.length) m.path = [[f.x - HOME.x, f.z - HOME.z]]; } this.follow(m, dt, run); m.anim = 'run'; }
    return true;
  }
}

export { SP };
