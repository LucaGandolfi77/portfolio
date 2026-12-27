/** Bosses are written as little scripts: each `yield` is a wait in seconds, everything between two waits happens at once.
 *  Every blow is announced by a tell, so the prophecy never lies. */
import { BOSSES } from '../data/enemies.js';
import { dist, face, turn, TAU } from './math.js';
import { spawnFoe } from './foes.js';

export const BEAT = 60 / 108;
export function bossStart(S, kind) {
  const b = BOSSES[kind], z = S.zone, hp = b.hp * S.diff.hp * (kind === 'maesta' ? 1 + Math.min(10, S.run.refusals || 0) * 0.025 : 1);
  const f = { id: S.id++, kind, boss: true, x: (z.x0 + z.x1) / 2, z: (z.z0 + z.z1) / 2 - 3, y: 0, a: 0, r: b.r, hp, max: hp, phase: 0, state: 'intro', anim: 'idle', animT: 0, wait: 1.6, charm: 0, stun: 0, frozen: 0, chill: 0, burn: 0, doubt: 0, warded: 0, hitT: 0, moving: 0, open: 0, safe: true, cx: (z.x0 + z.x1) / 2, cz: (z.z0 + z.z1) / 2 };
  f.run = SCRIPTS[kind](S, f); S.foes.push(f); return f;
}
export function bossStep(S, f, dt) {
  if (f.dead) return; const b = BOSSES[f.kind]; f.hitT = Math.max(0, f.hitT - dt); f.chill = Math.max(0, f.chill - dt); f.doubt = Math.max(0, f.doubt - dt); f.animT += dt;
  if (f.burn > 0) { f.burn -= dt; if (!f.safe) f.hp -= f.burnD * dt; if (f.hp <= 0) return S.kill(f); }
  const next = b.phases[f.phase + 1]; if (next && f.hp < f.max * next) { f.hp = f.max * next; f.phase++; f.safe = true; f.open = 0; S.tells.length = 0; S.orbs.length = 0; f.glide = null; S.emit('phase', { i: f.phase, kind: f.kind }); f.run = SCRIPTS[f.kind](S, f, true); f.wait = 0; }
  dt *= f.chill > 0 ? 0.82 : 1;
  if (f.glide) { const g = f.glide; g.t += dt; const k = Math.min(1, g.t / g.time), e = g.hard ? k : k * k * (3 - 2 * k); f.x = g.x0 + (g.x1 - g.x0) * e; f.z = g.z0 + (g.z1 - g.z0) * e; f.moving = 1; if (k >= 1) { f.glide = null; f.moving = 0; } }
  if (f.look) f.a = turn(f.a, face(S.p.x - f.x, S.p.z - f.z), dt * 5); if (f.spin) f.a += f.spin * dt;
  f.wait -= dt; let guard = 0; while (f.wait <= 0 && guard++ < 20) { const r = f.run.next(); if (r.done) { f.run = SCRIPTS[f.kind](S, f); break; } f.wait += r.value; }
}
// ------------------------------------------------------------------ words the scripts use
const anim = (f, n) => { f.anim = n; f.animT = 0; };
const hit = (S, f, o) => S.tell({ by: f.kind, owner: f.id, x: f.x, z: f.z, ...o, dmg: (o.dmg || 0) * (f.doubt > 0 ? 0.7 : 1) });
function glide(S, f, x, z, time, hard = false) { const q = S.zone, R = (q.round || 99) - f.r - 0.2, d = Math.hypot(x - f.cx, z - f.cz); if (d > R) { x = f.cx + (x - f.cx) * R / d; z = f.cz + (z - f.cz) * R / d; } x = Math.max(q.x0 + f.r, Math.min(q.x1 - f.r, x)); z = Math.max(q.z0 + f.r, Math.min(q.z1 - f.r, z)); f.glide = { x0: f.x, z0: f.z, x1: x, z1: z, t: 0, time, hard }; }
function orb(S, f, a, v, o = {}) { S.orbs.push({ id: S.id++, x: f.x + Math.sin(a) * f.r, z: f.z + Math.cos(a) * f.r, a, v, home: 0, life: 6, r: 0.26, dmg: 11, by: f.kind, ghost: true, ...o }); }
const aim = (S, f) => face(S.p.x - f.x, S.p.z - f.z);
/** she runs down: the key is exposed and every hit counts more */
function* tired(S, f, t, k = 1.7) { anim(f, 'tired'); f.look = false; f.spin = 0; f.open = k; S.emit('open', { kind: f.kind, t }); yield t; f.open = 0; anim(f, 'wind'); S.emit('shut', { kind: f.kind }); yield 0.5; }

const SCRIPTS = {
  /** Countess Tremolova: a waltz. One is a step, two and three are blows. */
  * contessa(S, f, enter = false) {
    const B = BEAT;
    if (enter) { anim(f, 'bow'); f.look = true; glide(S, f, f.cx, f.cz, 0.8); yield 1.0; anim(f, 'wind'); hit(S, f, { shape: 'circle', reach: 4.5, time: 0.9, dmg: 16, look: 'ring' }); yield 1.1; if (f.phase === 1) for (let i = 0; i < 2; i++) spawnFoe(S, 'guardia', f.cx + (i ? 6 : -6), f.cz, i * 0.2); if (f.phase === 2) for (let i = 0; i < 2; i++) spawnFoe(S, 'valletto', f.cx + (i ? 6 : -6), f.cz, i * 0.2); }
    f.safe = false;
    const moves = ['giro', 'ventaglio', 'anelli', ...(f.phase > 0 ? ['petali'] : [])]; let last = -1;
    for (let round = 0; round < 2; round++) {
      let k = S.rng.int(moves.length); if (k === last) k = (k + 1) % moves.length; last = k; f.look = true;
      if (moves[k] === 'giro') { // three crossings of the floor, each announced one beat before
        for (let i = 0; i < 3 + (f.phase > 1 ? 1 : 0); i++) { f.look = false; const a = aim(S, f); f.a = a; anim(f, 'ready'); const R = Math.min(13, dist(f, S.p) + 4.5); hit(S, f, { shape: 'line', a, reach: R, wide: 1.05, time: B * 1.35, dmg: 17, look: 'spin' }); yield B * 1.35 * S.diff.tell; anim(f, 'spin'); f.spin = 16; glide(S, f, f.x + Math.sin(a) * R, f.z + Math.cos(a) * R, 0.34, true); yield 0.36; f.spin = 0; yield B * 0.55; }
        yield* tired(S, f, 2.6);
      } else if (moves[k] === 'ventaglio') { anim(f, 'fan'); f.look = true; yield B; const n = 7 + f.phase * 2; for (let w = 0; w < 3 + f.phase; w++) { const a = aim(S, f); for (let i = 0; i < n; i++) orb(S, f, a + (i - (n - 1) / 2 + (w % 2) * 0.5) * 0.27, 5.2 + f.phase * 0.5); S.emit('fan', { x: f.x, z: f.z, a }); yield B * 1.5; } yield B; }
      else if (moves[k] === 'anelli') { // one, two, three: the safe ring is where the last one was
        glide(S, f, f.cx, f.cz, B * 2); anim(f, 'spin'); f.look = false; f.spin = 6; yield B * 2; const out = S.rng.next() < 0.5, rings = [[0, 3.6], [3.6, 7], [7, 10.6]]; if (out) rings.reverse(); for (let r = 0; r < (f.phase ? 2 : 1); r++) for (const [i, o] of rings) { hit(S, f, { shape: i ? 'ring' : 'circle', inner: i, reach: o, time: B * 2, dmg: 16, look: 'ring' }); yield B * 1.5; } yield B; f.spin = 0; yield* tired(S, f, 2.2, 1.5); }
      else { anim(f, 'fan'); f.look = true; for (let i = 0; i < 5 + f.phase * 2; i++) { hit(S, f, { shape: 'circle', x: S.p.x + S.p.vx * 0.3, z: S.p.z + S.p.vz * 0.3, reach: 1.7, time: B * 2, dmg: 13, look: 'petal' }); yield B; } if (f.phase > 1) { const n = 16; for (let i = 0; i < n; i++) orb(S, f, i / n * TAU, 4.6); } yield B * 2; }
      anim(f, 'glide'); f.look = true; const a = aim(S, f) + (S.rng.next() < 0.5 ? 1 : -1) * 1.9; glide(S, f, S.p.x + Math.sin(a) * 5.5, S.p.z + Math.cos(a) * 5.5, B * 2.4); yield B * 2.5;
    }
  },
};
export { SCRIPTS };
