/** Ordinary enemies: approach, warn, strike, rest. All of them read their numbers from data/enemies.js. */
import { ENEMIES, SMALL } from '../data/enemies.js';
import { dist, face, turn, wrap } from './math.js';

export function spawnFoe(S, kind, x, z, wait = 0, small = false) {
  const e = ENEMIES[kind], hp = e.hp * (small ? SMALL.hp : 1) * S.diff.hp * (1 + 0.16 * (S.run.depth || 0));
  const f = { id: S.id++, kind, x, z, y: e.fly || 0, a: face(S.p.x - x, S.p.z - z), r: e.r * (small ? SMALL.size : 1), small, hp, max: hp, state: 'spawn', t: -wait, cd: S.rng.range(0.3, 1.3), stun: 0, frozen: 0, chill: 0, burn: 0, doubt: 0, charm: 0, warded: 0, hitT: 0, kx: 0, kz: 0, side: S.rng.next() < 0.5 ? 1 : -1, atk: null, tell: null, moving: 0 };
  S.foes.push(f); S.emit('spawn', { id: f.id, kind, x, z, wait, small }); return f;
}
const others = (S, f) => S.foes.filter((q) => q !== f && !q.dead && !q.hidden && q.state !== 'spawn');
function prey(S, f) {
  if (f.charm > 0) return others(S, f).filter((q) => q.charm <= 0).sort((a, b) => dist(a, f) - dist(b, f))[0] || null;
  const c = others(S, f).filter((q) => q.charm > 0 && dist(q, f) < 5).sort((a, b) => dist(a, f) - dist(b, f))[0];
  return c && dist(c, f) < dist(S.p, f) ? c : S.p;
}
export function foeStep(S, f, dt) {
  if (f.dead) return; const e = ENEMIES[f.kind]; f.hitT = Math.max(0, f.hitT - dt); f.warded = Math.max(0, f.warded - dt); f.doubt = Math.max(0, f.doubt - dt); f.chill = Math.max(0, f.chill - dt);
  if (f.state === 'spawn') { f.t += dt; if (f.t > 0.75) f.state = 'hunt'; return; }
  if (f.burn > 0) { f.burn -= dt; f.hp -= f.burnD * dt; if (f.hp <= 0) return S.kill(f); }
  if (f.kx || f.kz) { S.move(f, f.kx * dt * 5, f.kz * dt * 5, true); const k = Math.exp(-dt * 9); f.kx *= k; f.kz *= k; if (Math.hypot(f.kx, f.kz) < 0.05) f.kx = f.kz = 0; }
  if (f.pull) { const k = Math.min(1, dt / Math.max(f.pull.t, dt)); S.move(f, (f.pull.x - f.x) * k * 0.6, (f.pull.z - f.z) * k * 0.6, true); if ((f.pull.t -= dt) <= 0) f.pull = null; }
  if (f.charm > 0) { f.charm -= dt; if (f.charm <= 0) { f.charm = 0; f.stun = 0.5; S.cancel(f); f.state = 'hunt'; S.emit('uncharm', { id: f.id }); } }
  if (f.frozen > 0) { f.frozen -= dt; f.moving = 0; return; } if (f.stun > 0) { f.stun -= dt; f.moving = 0; return; }
  const slow = (f.chill > 0 ? 0.55 : 1) * S.diff.speed, T = prey(S, f); dt *= f.chill > 0 ? 0.75 : 1; f.cd -= dt; f.moving = 0;
  if (f.state === 'dive') return dive(S, f, dt, T);
  if (!T) return; const d = dist(f, T), to = face(T.x - f.x, T.z - f.z);
  if (f.state === 'tell') {
    const t = f.tell, a = f.atk; f.t += dt; if (t) { if (a.at !== 'target') { t.x = f.x; t.z = f.z; } if (t.time - t.t > (a.lock ?? 0.16) && a.shape !== 'none' && !a.sweep && a.at !== 'self' && a.at !== 'target') { f.a = turn(f.a, to, dt * Math.min(5.5, e.turn ?? 9)); t.a = f.a; } }
    if (f.t >= f.tellT) strike(S, f, T); return;
  }
  if (f.state === 'dash') { f.t -= dt; const v = f.atk.dash / 0.26; S.move(f, Math.sin(f.a) * v * dt, Math.cos(f.a) * v * dt, true); f.moving = 1; if (f.t <= 0) rest(S, f); return; }
  if (f.state === 'rest') { f.t -= dt; if (f.t <= 0) f.state = 'hunt'; return; }
  // hunt
  if (e.ward && (f.wardT = (f.wardT || 0) - dt) <= 0) { f.wardT = 0.4; const q = others(S, f).filter((o) => !o.boss && o.kind !== 'velata' && (o.charm > 0) === (f.charm > 0) && dist(o, f) < e.ward).sort((a, b) => b.max - a.max)[0]; f.link = q ? q.id : 0; if (q) q.warded = 0.6; }
  if (e.blink && f.charm <= 0 && d < e.blink && (f.blinkT = (f.blinkT ?? 0)) <= S.t) { const [s] = S.spots(1); S.emit('blink', { id: f.id, x: f.x, z: f.z, x2: s.x, z2: s.z }); f.x = s.x; f.z = s.z; f.blinkT = S.t + 4.5; f.cd = Math.max(f.cd, 0.7); return; }
  f.a = turn(f.a, to, dt * (e.turn ?? 6));
  const go = e.atk.filter((a) => d < a.near && d > (a.far || 0) && !(a.dive && f.kind === 'palombaro' && d < 5)), busy = S.foes.filter((q) => q.state === 'tell' && q.charm <= 0).length;
  if (f.cd <= 0 && go.length && (f.charm > 0 || busy < S.diff.tokens)) return begin(S, f, S.rng.pick(go), T);
  // keep the distance it likes, circling when there
  const v = e.speed * slow * (f.small ? SMALL.speed : 1); let mx = 0, mz = 0; const gap = d - e.keep;
  if (Math.abs(gap) > 0.5) { const s = Math.sign(gap) * Math.min(1, Math.abs(gap)); mx = Math.sin(to) * s; mz = Math.cos(to) * s; } if (e.keep > 3 || Math.abs(gap) <= 0.5) { mx += Math.cos(to) * f.side * 0.6; mz -= Math.sin(to) * f.side * 0.6; }
  const l = Math.hypot(mx, mz) || 1; const ox = f.x, oz = f.z; S.move(f, mx / l * v * dt, mz / l * v * dt, true); const got = Math.hypot(f.x - ox, f.z - oz); f.moving = Math.min(1, got / (v * dt + 1e-6)); if (got < v * dt * 0.4) f.side *= -1;
}
function begin(S, f, a, T) {
  f.atk = a; f.t = 0; f.moving = 0;
  if (a.dive) { f.state = 'dive'; f.hidden = true; f.t = 0.7; S.emit('sink', { id: f.id, x: f.x, z: f.z }); return; }
  f.state = 'tell'; if (!ENEMIES[f.kind].turn) f.a = face(T.x - f.x, T.z - f.z); f.tellT = a.tell * S.diff.tell * (f.charm > 0 ? 0.5 : 1);
  S.emit('windup', { id: f.id, atk: a.id, time: f.tellT });
  if (a.shape === 'none') return; const lead = a.at === 'target' && T === S.p ? 0.45 : 0;
  const swing = a.sweep ? f.side : 0, base = a.sweep ? -(a.sweep - 1) / 2 : 0, one = (k) => S.tell({ shape: a.shape, inner: a.inner || 0, x: a.at === 'target' ? T.x + S.p.vx * lead : f.x, z: a.at === 'target' ? T.z + S.p.vz * lead : f.z, a: f.a + swing * (base + k) * a.wide * 1.5, reach: a.reach, wide: a.wide, time: (f.charm > 0 ? a.tell * 0.5 : a.tell) + k * 0.24, side: f.charm > 0 ? 'player' : 'foe', owner: f.id, dmg: a.dmg * (f.doubt > 0 ? 0.5 : 1) * (f.small ? SMALL.dmg : 1), by: f.kind, puddle: a.puddle, pull: a.pull, look: a.id });
  f.tell = one(0); f.more = []; for (let k = 1; k < (a.sweep || 1); k++) f.more.push(one(k));   // the blows after the first, side by side
}
function strike(S, f, T) {
  const a = f.atk; f.tell = null; S.emit('attack', { id: f.id, kind: f.kind, atk: a.id, x: f.x, z: f.z, a: f.a });
  if (a.gone) return S.kill(f, true); if (a.chain) return begin(S, f, a.chain, T);
  if (a.orbs) for (let i = 0; i < a.orbs; i++) { const off = (i - (a.orbs - 1) / 2) * 0.42; S.orbs.push({ id: S.id++, x: f.x + Math.sin(f.a) * 0.6, z: f.z + Math.cos(f.a) * 0.6, a: face(T.x - f.x, T.z - f.z) + off, v: a.speed, home: a.home || 0, life: 4.5, r: 0.24, dmg: a.dmg * (f.doubt > 0 ? 0.5 : 1), by: f.kind, charm: f.charm > 0 }); }
  if (a.dash) { f.state = 'dash'; f.t = 0.26; } else { if (a.step) S.move(f, Math.sin(f.a) * a.step, Math.cos(f.a) * a.step, true); rest(S, f); }
}
function rest(S, f) { f.state = 'rest'; f.t = f.atk.rec; f.cd = f.atk.cd * S.diff.pace * (f.small ? SMALL.pause : 1) + f.atk.rec; }
/** the diver goes under, follows, and comes up under your feet */
function dive(S, f, dt, T) {
  if (!f.tell) { f.t -= dt; const q = T || S.p; const d = dist(f, q); if (d > 0.6) S.move(f, (q.x - f.x) / d * 7 * dt, (q.z - f.z) / d * 7 * dt, true); if (f.t <= 0) { const a = f.atk; f.tell = S.tell({ shape: 'circle', x: f.x, z: f.z, reach: a.reach, time: a.tell, dmg: a.dmg, by: f.kind, side: f.charm > 0 ? 'player' : 'foe', owner: f.id, look: a.id, then: () => { f.hidden = false; f.tell = null; f.a = face(S.p.x - f.x, S.p.z - f.z); S.emit('rise', { id: f.id, x: f.x, z: f.z }); rest(S, f); } }); } }
}
export { wrap };
