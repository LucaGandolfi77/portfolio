/** Bosses are written as little scripts: each `yield` is a wait in seconds, everything between two waits happens at once.
 *  Every blow is announced by a tell, so the prophecy never lies. */
import { BOSSES } from '../data/enemies.js';
import { dist, face, turn, TAU } from './math.js';
import { spawnFoe } from './foes.js';

export const BEAT = 60 / 108;
export function bossStart(S, kind) {
  const b = BOSSES[kind], z = S.zone, hp = b.hp * S.diff.hp * (kind === 'maesta' ? (1 + Math.min(10, S.run.refusals || 0) * 0.025) * (S.choice.chiave === 'tieni' ? 0.88 : 1) : 1);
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
function* tired(S, f, t, k = 1.7) { t *= 0.4 + 0.6 * Math.min(1, S.diff.pace + 0.1); anim(f, 'tired'); f.look = false; f.spin = 0; f.open = k; S.emit('open', { kind: f.kind, t }); yield t; f.open = 0; anim(f, 'wind'); S.emit('shut', { kind: f.kind }); yield 0.5; }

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
  /** Admiral Stoppa in a walking icebreaker: every heavy step leaves a hole in the floor. */
  * ammiraglio(S, f, enter = false) {
    const crack = (r = 1.7, t = 9) => (k) => { if (Math.hypot(k.x - S.p.x, k.z - S.p.z) < r + 0.9) { const a = face(S.p.x - k.x || 0.01, S.p.z - k.z), d = r + 1 - Math.hypot(k.x - S.p.x, k.z - S.p.z); S.move(S.p, Math.sin(a) * d, Math.cos(a) * d); } S.holes.push({ id: S.id++, x: k.x, z: k.z, r, t, open: true }); S.emit('crack', { id: S.id - 1, x: k.x, z: k.z, r }); };
    if (enter) { anim(f, 'roar'); S.holes = []; f.look = true; glide(S, f, f.cx, f.cz - 4, 1); yield 1.1; hit(S, f, { shape: 'circle', reach: 6, time: 1, dmg: 18, look: 'steam' }); yield 1.2; for (let i = 0; i < f.phase; i++) spawnFoe(S, 'palombaro', f.cx + (i ? 7 : -7), f.cz + 3, i * 0.3); }
    f.safe = false; let last = -1;
    for (let n = 0; n < 3; n++) {
      let k = S.rng.int(4); if (k === last) k = (k + 1) % 4; last = k; f.look = true;
      if (k === 0) { for (let i = 0; i < 3 + f.phase; i++) { anim(f, i % 2 ? 'stompL' : 'stompR'); hit(S, f, { shape: 'circle', x: S.p.x + S.p.vx * 0.25, z: S.p.z + S.p.vz * 0.25, reach: 2.1, time: 0.95, dmg: 17, look: 'ice', then: crack(1.5, 7 + f.phase * 2) }); yield 0.72; } yield 0.6; }
      else if (k === 1) { for (let i = 0; i < 1 + f.phase; i++) { f.look = false; const a = aim(S, f); f.a = a; anim(f, 'ready'); const R = Math.min(16, dist(f, S.p) + 5); hit(S, f, { shape: 'line', a, reach: R, wide: 2, time: 1.0, dmg: 22, look: 'ram' }); yield 1.0 * S.diff.tell; anim(f, 'charge'); glide(S, f, f.x + Math.sin(a) * R, f.z + Math.cos(a) * R, 0.5, true); yield 0.62; } yield* tired(S, f, 3); }
      else if (k === 2) { anim(f, 'harpoon'); f.look = true; yield 0.4; for (let w = 0; w < 2; w++) { const a = aim(S, f), m = 3 + f.phase * 2; f.look = false; for (let i = 0; i < m; i++) hit(S, f, { shape: 'line', a: a + (i - (m - 1) / 2) * 0.42, reach: 17, wide: 0.5, time: 0.95, dmg: 15, look: 'harpoon' }); yield 1.05 * S.diff.tell; f.look = true; yield 0.35; } yield 0.5; }
      else { anim(f, 'roar'); hit(S, f, { shape: 'circle', reach: 4.6, time: 0.9, dmg: 16, look: 'steam', puddle: 2 }); yield 1; const m = 12 + f.phase * 3; for (let w = 0; w < 2; w++) { for (let i = 0; i < m; i++) orb(S, f, (i + w * 0.5) / m * TAU, 4.6); S.emit('fan', { x: f.x, z: f.z, a: f.a }); yield 0.9; } yield* tired(S, f, 2.2, 1.5); }
      anim(f, 'walk'); f.look = true; const a = aim(S, f) + (S.rng.next() < 0.5 ? 2 : -2); glide(S, f, S.p.x + Math.sin(a) * 6, S.p.z + Math.cos(a) * 6, 1.7); yield 1.8;
    }
  },
  /** General Golubev never leaves his seat: his grandmother's gun does the walking. Three lanes, one is always safe. */
  * generale(S, f, enter = false) {
    const z = S.zone, L = (z.x1 - z.x0) / 3, lane = (i) => z.x0 + L * (i + 0.5), top = z.z0 + 3.4; f.x = f.cx; f.z = z.z0 + 2.6; f.a = 0; f.look = false;
    if (enter) { anim(f, 'roar'); yield 0.8; hit(S, f, { shape: 'circle', reach: 6, time: 1, dmg: 16, look: 'steam' }); yield 0.6; for (let i = 0; i < 2; i++) spawnFoe(S, f.phase > 1 ? 'corvo' : 'guardia', lane(i * 2), z.z1 - 5, i * 0.2); yield 0.8; }
    f.safe = false; let last = -1;
    for (let n = 0; n < 3; n++) {
      let k = S.rng.int(4); if (k === last) k = (k + 1) % 4; last = k;
      if (k === 0) { let free = S.rng.int(3); for (let v = 0; v < 3 + f.phase; v++) { free = (free + 1 + S.rng.int(2)) % 3; anim(f, 'load'); f.lane = free; for (let i = 0; i < 3; i++) if (i !== free) hit(S, f, { shape: 'line', x: lane(i), z: top, a: 0, reach: z.z1 - top, wide: L / 2 - 0.12, time: 1.15 - f.phase * 0.08, dmg: 20, look: 'cannon' }); yield (1.15 - f.phase * 0.08) * S.diff.tell; anim(f, 'fire'); S.emit('cannon', { x: f.x, z: f.z }); yield 0.45; } yield* tired(S, f, 3.2, 1.8); }
      else if (k === 1) { anim(f, 'mortar'); yield 0.5; for (let i = 0; i < 6 + f.phase * 2; i++) { const me = i % 2 === 0; hit(S, f, { shape: 'circle', x: me ? S.p.x : S.rng.range(z.x0 + 1, z.x1 - 1), z: me ? S.p.z : S.rng.range(top + 2, z.z1 - 1.5), reach: 1.9, time: 1.2, dmg: 15, look: 'shell', puddle: f.phase ? 1.6 : 0 }); yield 0.42; } yield 1; }
      else if (k === 2) { anim(f, 'sweep'); yield 0.6; const dir = S.rng.next() < 0.5 ? 1 : -1, m = 16 + f.phase * 6; for (let i = 0; i < m; i++) { orb(S, f, dir * (-0.62 + 1.24 * i / (m - 1)), 7, { dmg: 9 }); if (i % 3 === 0) S.emit('fan', { x: f.x, z: f.z, a: 0 }); yield 0.13; } yield 0.7; yield* tired(S, f, 2.4, 1.5); }
      else { anim(f, 'mortar'); for (let w = 0; w < 2 + (f.phase > 1 ? 1 : 0); w++) { const odd = w % 2; for (let i = 0; i < 4; i++) hit(S, f, { shape: 'line', x: z.x0, z: top + 2 + (i * 2 + odd) * 2.05, a: Math.PI / 2, reach: z.x1 - z.x0, wide: 0.95, time: 1.2, dmg: 15, look: 'steam' }); yield 1.35 * S.diff.tell; } yield 0.6; }
      anim(f, 'idle'); yield 0.7;
    }
  },
  /** Minister Kolokolov keeps the time. The floor is a clock and its hands are real. */
  * ministro(S, f, enter = false) {
    const B = 60 / 96, go = (x, zz) => { S.emit('blink', { id: f.id, x: f.x, z: f.z, x2: x, z2: zz }); f.x = x; f.z = zz; };
    if (enter) { go(f.cx, f.cz); anim(f, 'bow'); yield 0.9; S.emit('bell', { m: 38 }); hit(S, f, { shape: 'circle', reach: 5, time: 1, dmg: 16, look: 'ring' }); yield 1.2; spawnFoe(S, f.phase > 1 ? 'corazziere' : 'velata', f.cx - 6, f.cz - 3, 0); }
    f.safe = false; let last = -1;
    for (let n = 0; n < 3; n++) {
      let k = S.rng.int(4); if (k === last) k = (k + 1) % 4; last = k; f.look = true;
      if (k === 0) { go(f.cx, f.cz); anim(f, 'conduct'); f.look = false; yield B; let a = aim(S, f) + 0.9, m = a + 2.4; const d = S.rng.next() < 0.5 ? 1 : -1; for (let i = 0; i < 8 + f.phase * 3; i++) { hit(S, f, { shape: 'line', x: f.cx, z: f.cz, a, reach: 11.4, wide: 0.75, time: B * 1.5, dmg: 15, look: 'hand' }); hit(S, f, { shape: 'line', x: f.cx, z: f.cz, a: m, reach: 7.5, wide: 1.05, time: B * 1.5, dmg: 15, look: 'hand' }); if (f.phase > 1) hit(S, f, { shape: 'line', x: f.cx, z: f.cz, a: a + Math.PI, reach: 11.4, wide: 0.75, time: B * 1.5, dmg: 15, look: 'hand' }); S.emit('tick', { i }); a += d * 0.52; m += d * 0.26; yield B; } yield B; yield* tired(S, f, 3); }
      else if (k === 1) { anim(f, 'bell'); yield B; for (let r = 0; r < 1 + f.phase; r++) { let safe = S.rng.int(4); for (let i = 0; i < 4; i++) { if (i === safe) continue; const a = i / 4 * TAU + TAU / 8; hit(S, f, { shape: 'circle', x: f.cx + Math.sin(a) * 6, z: f.cz + Math.cos(a) * 6, reach: 4.9, time: B * 2.6, dmg: 17, look: 'ring' }); } yield B * 2.6 * S.diff.tell; S.emit('bell', { m: 45 - r * 2 }); yield B; } yield B; }
      else if (k === 2) { anim(f, 'conduct'); const s = S.rng.int(12); for (let i = 0; i < 12; i++) { const a = (s + i) / 12 * TAU; for (const R of f.phase ? [8.6, 4.4] : [8.6]) hit(S, f, { shape: 'circle', x: f.cx + Math.sin(a) * R, z: f.cz + Math.cos(a) * R, reach: 2.1, time: B * 2.2, dmg: 14, look: 'petal' }); S.emit('tick', { i }); yield B * 0.42; } yield B * 2; const m = 12; for (let i = 0; i < m; i++) orb(S, f, i / m * TAU, 5.2); S.emit('bell', { m: 50 }); yield B; yield* tired(S, f, 2.2, 1.5); }
      else { anim(f, 'bell'); f.look = true; for (let i = 0; i < 2 + f.phase; i++) { const a = aim(S, f); hit(S, f, { shape: 'cone', a, reach: 8.5, wide: 0.5, time: B * 1.7, dmg: 16, look: 'wave' }); f.look = false; yield B * 1.7 * S.diff.tell; for (let j = -1; j <= 1; j++) orb(S, f, a + j * 0.35, 7); S.emit('bell', { m: 52 + i * 3, v: 1.4 }); f.look = true; yield B * 0.6; } }
      const a = S.rng.next() * TAU; yield B * 0.6; go(f.cx + Math.sin(a) * 6.5, f.cz + Math.cos(a) * 6.5); anim(f, 'idle'); yield B * 1.6;
    }
  },
  /** His Perpetual Majesty, wound by every death you turned down. */
  * maesta(S, f, enter = false) {
    if (enter) { anim(f, 'roar'); f.look = true; glide(S, f, f.cx, f.cz, 1); yield 1.2; hit(S, f, { shape: 'ring', inner: 5, reach: 12.5, time: 1.4, dmg: 18, look: 'steam' }); yield 1.6; if (S.choice.chiave === 'carica') { S.emit('debt', { x: f.x, z: f.z }); f.safe = false; yield* tired(S, f, 4.2, 1.8); } else if (f.phase === 1) for (let i = 0; i < 2; i++) spawnFoe(S, 'guardia', f.cx + (i ? 7 : -7), f.cz, i * 0.2); }
    f.safe = false; let last = -1; const ghosts = Math.min(8, 3 + Math.floor((S.run.refusals || 0) / 2));
    for (let n = 0; n < 3; n++) {
      let k = S.rng.int(5); if (k === last) k = (k + 1) % 5; last = k; f.look = true;
      if (k === 0) { // decree: two crossed strokes, signed three times
        for (let i = 0; i < 3 + f.phase; i++) { anim(f, i % 2 ? 'cutL' : 'cutR'); const a = aim(S, f), o = i % 2 ? Math.PI / 4 : 0; f.look = false; for (let j = 0; j < 4; j++) hit(S, f, { shape: 'line', a: a + o + j * Math.PI / 2, reach: 14, wide: 0.8, time: 0.95, dmg: 17, look: 'decree' }); yield 1.0 * S.diff.tell; f.look = true; yield 0.25; } yield* tired(S, f, 2.6); }
      else if (k === 1) { // the boiler breathes out: only one place in the hall is spared
        glide(S, f, f.cx, f.cz, 0.8); yield 0.9; for (let i = 0; i < 1 + f.phase; i++) { anim(f, 'roar'); const a = S.rng.next() * TAU, x = f.cx + Math.sin(a) * 7, z = f.cz + Math.cos(a) * 7; hit(S, f, { shape: 'ring', x, z, inner: 3, reach: 20, time: 2.1, dmg: 24, look: 'steam' }); S.emit('spare', { x, z, r: 3 }); yield 2.2 * S.diff.tell; } yield* tired(S, f, 3, 1.8); }
      else if (k === 2) { // the deaths you refused come to collect
        anim(f, 'call'); yield 0.7; for (let i = 0; i < ghosts; i++) { orb(S, f, aim(S, f) + (i - (ghosts - 1) / 2) * 0.5, 3.6, { home: 1.3, life: 6, dmg: 10, soul: true }); yield 0.22; } yield 1.8; }
      else if (k === 3) { for (let i = 0; i < 2 + f.phase; i++) { f.look = false; const a = aim(S, f); f.a = a; anim(f, 'ready'); const R = Math.min(13, dist(f, S.p) + 3); hit(S, f, { shape: 'line', a, reach: R, wide: 1.7, time: 0.9, dmg: 20, look: 'ram' }); yield 0.9 * S.diff.tell; anim(f, 'charge'); glide(S, f, f.x + Math.sin(a) * R, f.z + Math.cos(a) * R, 0.4, true); yield 0.45; hit(S, f, { shape: 'circle', x: f.x + Math.sin(a) * R * 0, z: f.z, reach: 4, time: 0.75, dmg: 15, look: 'ring' }); f.look = true; yield 0.95; } yield* tired(S, f, 2.4); }
      else { anim(f, 'call'); const m = 9 + f.phase * 3, d = S.rng.next() < 0.5 ? 1 : -1; for (let w = 0; w < 5; w++) { for (let i = 0; i < m; i++) orb(S, f, i / m * TAU + d * w * 0.2, 4.4); S.emit('fan', { x: f.x, z: f.z, a: f.a }); yield 0.62; } yield 0.8; }
      anim(f, 'walk'); f.look = true; const a = aim(S, f) + (S.rng.next() < 0.5 ? 1.4 : -1.4); glide(S, f, S.p.x + Math.sin(a) * 5, S.p.z + Math.cos(a) * 5, 1.6); yield 1.7;
    }
  },
};
export { SCRIPTS };
