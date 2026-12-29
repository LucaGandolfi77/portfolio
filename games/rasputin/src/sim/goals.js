/** Rooms that ask for something other than an empty floor. One per place, described by `goal` in data/places.js.
 *  Enemies keep coming while the task is open; the moment it is done the room is over and whoever is left goes with it.
 *  A task can be slow, never impossible: nothing here can be lost, used up or left out of reach. */
import { ENEMIES } from '../data/enemies.js';
import { dist, face } from './math.js';

export const GOAL = {
  carillon: { hp: 330, r: 0.6, tune: 0.52 },                               // music boxes that wind the guards up again: shoot them
  argani:   { hp: 520, pause: 5, r: 0.62, first: 5, every: 4.4, row: 2.1, warn: 1.9, dmg: 14, left: 6.4 },   // the ice goes, row by row, behind you: break the winches
  portali:  { time: 42, pause: 6, first: 8.5, every: 7.4, speed: 13, ahead: 17, dmg: 17, foe: 45 },            // signal gantries sweep the wagon: roll under them until the tunnel
  leve:     { pause: 5, r: 0.34, reach: 1.7, time: 2.6, slip: 0.55, burst: 0.7, again: 4, dmg: 13 },         // stand by the levers in the order of their numbers
  valvole:  { r: 0.5, reach: 3.5, half: 0.5, first: 6, every: 7.5, warn: 1.5, blow: 3.1, dmg: 13 }, // cast beside a valve to close it; a Prodigy does it at once
};
const DODGE_SAFE = 0.1;   // the first part of a roll, where the prophecy may answer (see DODGE in sim.js)
const things = (g) => g.things.filter((q) => !q.done);

export function goalStart(S) {
  const z = S.zone, d = z.goal; if (!d) return null;
  const c = GOAL[d.kind], hp = (c.hp || 0) * S.diff.hp * (1 + 0.16 * (S.run.depth || 0));
  const g = { kind: d.kind, t: 0, k: 0, i: -1, wait: 0.9, earned: 0, purse: z.waves.flat().reduce((n, [kind, m]) => n + ENEMIES[kind].gold * m, 0), next: c.first ?? 0, beam: null, things: [] };
  g.things = (d.at || []).map(([x, zz], n) => ({ id: S.id++, kind: d.kind, goal: true, x, z: zz, r: c.r, hp, full: hp, t: -1, n: n + 1, p: 0, hot: 0, cool: 0, done: false }));
  if (d.kind === 'leve') { const L = g.things; for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(S.rng.next() * (i + 1)); [L[i].n, L[j].n] = [L[j].n, L[i].n]; } }
  if (hp) S.props.push(...g.things);
  g.total = g.things.length; S.emit('goal', { kind: g.kind, n: g.total }); return g;
}
/** how far along, 0..1, and how many pieces are done: for the bar on the screen */
export const goalState = (g) => ({ n: g.things.filter((q) => q.done).length, of: g.total, k: g.total ? g.things.reduce((s, q) => s + (q.done ? 1 : q.full ? 1 - q.hp / q.full : q.p), 0) / g.total : Math.min(1, g.t / GOAL[g.kind].time) });
/** the piece to deal with now (nearest, or the one whose turn it is) */
export const goalNext = (S) => { const L = S.goal && !S.done ? things(S.goal) : []; return S.goal?.kind === 'leve' ? L.sort((a, b) => a.n - b.n)[0] : L.sort((a, b) => dist(a, S.p) - dist(b, S.p))[0]; };

export function goalStep(S, dt) {
  const g = S.goal, c = GOAL[g.kind]; g.t += dt; flow(S, g, dt); STEP[g.kind](S, g, c, dt);
  if (!S.done && (g.total ? !things(g).length : g.t >= c.time)) finish(S, g);
}
/** enemies come when the floor is nearly clear, in the order written for the room, over and over */
function flow(S, g, dt) {
  const w = S.zone.waves, few = S.foes.filter((f) => !(f.charm > 0)).length <= 1; g.wait -= few ? dt : dt * 0.12; if (g.wait > 0 || S.foes.length > 6) return;
  g.i++; g.wait = GOAL[g.kind].pause ?? 3.2; S.wave = g.i % w.length; S.send(w[S.wave]);
}
function finish(S, g) {
  for (const f of S.foes) if (!f.dead) { S.cancel(f); f.dead = true; S.emit('die', { id: f.id, kind: f.kind, x: f.x, z: f.z, a: f.a, gold: 0 }); }
  S.tells.length = S.orbs.length = S.puddles.length = 0; g.beam = null; S.gold += Math.max(0, g.purse - g.earned); g.earned = g.purse; S.emit('goaldone', { kind: g.kind }); S.clear();
}
function piece(S, q) { q.done = true; q.p = 1; S.emit('goalpart', { kind: q.kind, id: q.id, x: q.x, z: q.z, n: S.goal.things.filter((o) => o.done).length, of: S.goal.total }); }

/** gold in these rooms is a fixed purse, so that staying longer never pays */
export function goalGold(S, n) { const g = S.goal; if (!g || S.zi !== g.zi) return n; const k = Math.max(0, Math.min(n, g.purse - g.earned)); g.earned += k; return k; }
export function goalHit(S, q, dmg) { if (q.done) return; q.hp -= dmg; q.hot = 0.14; S.emit('ping', { x: q.x, z: q.z, y: 1.1 }); if (q.hp <= 0) { q.hp = 0; S.props = S.props.filter((o) => o !== q); piece(S, q); } }
/** every spell pushes the nearest open valve; a Prodigy shuts it in one go */
export function goalCast(S, prodigy) {
  const g = S.goal, c = GOAL.valvole; if (g?.kind !== 'valvole' || S.done || S.hold) return; const q = things(g).filter((o) => dist(o, S.p) < c.reach).sort((a, b) => dist(a, S.p) - dist(b, S.p))[0]; if (!q) return;
  q.p = Math.min(1, q.p + (prodigy ? 1 : c.half)); if (q.p >= 1) { for (const t of S.tells) if (t.owner === q.id) t.dead = true; piece(S, q); } else S.emit('goalturn', { id: q.id, x: q.x, z: q.z });
}

const STEP = {
  carillon(S, g, c, dt) { if ((g.k -= dt) <= 0) { g.k = c.tune; const L = things(g); g.beat = (g.beat || 0) + 1; const q = L[g.beat % L.length]; if (q) S.emit('tinkle', { x: q.x, z: q.z, k: g.beat }); } for (const q of g.things) q.hot = Math.max(0, q.hot - dt); },
  argani(S, g, c, dt) {
    for (const q of g.things) q.hot = Math.max(0, q.hot - dt); const z = S.zone; S.ice ??= { zi: S.zi, z: z.z1 }; if ((g.next -= dt) > 0 || S.ice.z - c.row < z.z0 + c.left) return;
    g.next = c.every; const mid = S.ice.z - c.row / 2;
    S.tell({ shape: 'line', x: z.x0, z: mid, a: Math.PI / 2, reach: z.x1 - z.x0, wide: c.row / 2, time: c.warn, dmg: 0, soft: true, look: 'floe', by: 'ghiaccio', then: () => {
      S.ice.z -= c.row; const p = S.p, edge = S.ice.z; S.emit('floe', { z: edge, x0: z.x0, x1: z.x1 });
      if (p.z > edge - p.r) { S.hurt(c.dmg, 'ghiaccio'); p.z = edge - p.r - 0.25; p.vx = p.vz = 0; p.slowT = Math.max(p.slowT, 0.8); S.unstick(p); }
      for (const f of S.foes) if (!f.dead && !f.fly && f.z > edge - f.r * 0.5) { S.emit('sink', { id: f.id, x: f.x, z: f.z }); S.kill(f); }
    } });
  },
  portali(S, g, c, dt) {
    const z = S.zone, p = S.p; if (!g.beam && (g.next -= dt) <= 0 && c.time - g.t > 3) { g.next = c.every - 2.6; g.beam = { z: z.z0 - c.ahead, v: c.speed }; g.k++; S.emit('beam', { n: g.k }); }
    const b = g.beam; if (!b) return; const was = b.z; b.z += b.v * S.dtE; const pass = (o) => was < o.z && b.z >= o.z;
    if (pass(p)) { if (p.dodgeT > 0) { if (!p.sharp && p.dodgeT > DODGE_SAFE) S.hurt(0, 'portale'); S.emit('under', { x: p.x, z: p.z }); } else S.hurt(c.dmg, 'portale'); }
    for (const f of S.foes) if (!f.dead && !f.hidden && f.state !== 'spawn' && pass(f)) { S.strike(f, c.foe, { magic: true, from: 0, push: 5 }); S.stagger(f, 0.9); }
    if (b.z > z.z1 + 9) g.beam = null;
  },
  leve(S, g, c, dt) {
    const p = S.p, now = goalNext(S); for (const q of g.things) {
      q.cool = Math.max(0, q.cool - dt); if (q.done) continue; const near = p.down <= 0 && dist(q, p) < c.reach;
      if (q === now) { if (near && p.hitT <= 0) { if (!q.p) S.emit('goalturn', { id: q.id, x: q.x, z: q.z }); q.p = Math.min(1, q.p + dt / c.time); if (q.p >= 1) piece(S, q); } else q.p = Math.max(0, q.p - dt / c.time * c.slip); }
      else if (near && !q.cool) { q.hot += dt; if (q.hot > c.burst) { q.hot = 0; q.cool = c.again; S.emit('goalwrong', { id: q.id, x: q.x, z: q.z }); S.tell({ shape: 'circle', x: q.x, z: q.z, reach: 2.5, time: 0.9, dmg: c.dmg, look: 'steam', by: 'leva' }); } } else q.hot = Math.max(0, q.hot - dt);
    }
  },
  valvole(S, g, c, dt) { if ((g.next -= dt) > 0) return; g.next = c.every; for (const q of things(g)) S.tell({ shape: 'circle', x: q.x, z: q.z, reach: c.blow, time: c.warn, dmg: c.dmg, look: 'steam', by: 'valvola', owner: q.id }); S.emit('hissing'); },
};
