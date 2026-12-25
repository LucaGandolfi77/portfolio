/** The unanswered. Each kind has one rule, and only the rule: the player can learn it. */
import type { World } from './world';
import type { ShadeKind } from './types';

export interface Shade {
  id: number; kind: ShadeKind; x: number; z: number; yaw: number; mode: string; t: number; seen: number; unseen: number; home: [number, number]; goal: [number, number] | null;
  speed: number; near: number; burn: number; alive: number; life: number; scripted: boolean; reach: number; moving: number; heard: number;
}
let NEXT = 1;
export function makeShade(kind: ShadeKind, x: number, z: number, scripted = false): Shade {
  return { id: NEXT++, kind, x, z, yaw: 0, mode: 'idle', t: 0, seen: 0, unseen: 0, home: [x, z], goal: null, speed: 0, near: 99, burn: 0, alive: 0, life: 75, scripted, reach: 0, moving: 0, heard: 0 };
}
export const RULES = { waiting: { speed: 1.05, back: 1.3, reach: 1.15 }, receiver: { walk: .75, hunt: 2.35, reach: .85 }, spill: { speed: 1.85, reach: .55, light: .34 }, extension: { speed: .72, reach: 1.1 } };

function walk(w: World, s: Shade, gx: number, gz: number, v: number, dt: number, ghost = false): boolean {
  const dir = w.place.way(s.x, s.z, gx, gz, true); if (!dir) { s.moving = 0; return true; }
  if (!ghost) for (const d of w.place.doors) if (!d.open && !d.locked && Math.hypot(d.x + (d.axis === 'x' ? d.w / 2 : 0) - s.x, d.z + (d.axis === 'z' ? d.w / 2 : 0) - s.z) < .95) { s.t += dt; s.moving = 0; if (s.t > 1.6) { s.t = 0; w.openDoor(d, true, s.kind); } return false; }
  s.x += dir[0] * v * dt; s.z += dir[1] * v * dt; s.moving = v; const want = Math.atan2(-dir[0], -dir[1]); let d = want - s.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); s.yaw += Math.max(-4 * dt, Math.min(4 * dt, d)); return false;
}

/** is this point inside Emma's sight right now? */
export function inView(w: World, x: number, z: number, half = .5): boolean {
  const p = w.emma, dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d < .4) return true; if (d > 34 || p.pitch < -.62) return false;
  const dot = (-Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz) / d; return dot > Math.cos(half) && w.place.sees(p.x, p.z, x, z);
}

export function stepShade(w: World, s: Shade, dt: number): void {
  const p = w.emma, k = w.pace; s.alive += dt; s.near = Math.hypot(s.x - p.x, s.z - p.z); s.moving = 0; if (w.safe) return;
  if (s.kind === 'waiting') {
    const looked = inView(w, s.x, s.z, .42) && (w.place.def.env.outdoor ? s.near < 30 : true); s.yaw = Math.atan2(p.x - s.x, p.z - s.z) + Math.PI;
    if (looked) { s.seen += dt; s.unseen = 0; if (s.seen > .55) { s.mode = 'comes'; walk(w, s, p.x, p.z, RULES.waiting.speed * k * (1 + Math.min(1, s.seen * .09)), dt); } }
    else {
      s.unseen += dt; s.seen = Math.max(0, s.seen - dt * 1.5);
      if (s.unseen > 1.1) { s.mode = 'goes'; if (!s.scripted && s.unseen > 4) s.life -= dt * 5; if (Math.hypot(s.x - s.home[0], s.z - s.home[1]) > .4) walk(w, s, s.home[0], s.home[1], RULES.waiting.back, dt); }
    }
    s.reach = s.near < RULES.waiting.reach && (looked || s.seen > .4) ? s.reach + dt : Math.max(0, s.reach - dt); if (s.reach > .5) w.lose(s);
  } else if (s.kind === 'receiver') {
    if (s.goal && s.mode === 'hunt') { if (walk(w, s, s.goal[0], s.goal[1], RULES.receiver.hunt * k, dt) || s.alive - s.heard > 14) { s.mode = 'listen'; s.t = 0; s.goal = null; w.ev({ t: 'cry', id: 'receiver', x: s.x, z: s.z }); } }
    else if (s.mode === 'sniff') { s.t += dt; if (s.t > 2.6) { s.mode = 'idle'; s.t = 0; const from = w.place.distance(s.x, s.z, p.x, p.z); for (let i = 0; i < 12; i++) { const g = w.roam(s), way = w.place.way(s.x, s.z, g[0], g[1], true); if (way && w.place.distance(s.x + way[0] * .5, s.z + way[1] * .5, p.x, p.z) > from && Math.hypot(g[0] - p.x, g[1] - p.z) > 4) { s.goal = g; break; } } s.t = -4; } }
    else if (s.mode === 'listen') { s.t += dt; if (s.t > 4.2) { s.mode = 'idle'; s.t = 0; } }
    else { if (!s.goal) { s.t += dt; if (s.t > 2.4) { s.t = 0; s.goal = w.roam(s); } } else if (walk(w, s, s.goal[0], s.goal[1], RULES.receiver.walk * k, dt)) { s.goal = null; s.t = 0; } }
    // it cannot see: someone who keeps still and quiet is only a place where it stops, listens, and turns back
    const quiet = p.noise < .35 && p.panic < 88; if (quiet) { s.reach = Math.max(0, s.reach - dt); s.unseen = Math.max(0, s.unseen - dt); if (s.near < 1.35 && s.mode !== 'sniff' && s.moving && !s.unseen) { s.unseen = 9; s.mode = 'sniff'; s.t = 0; s.goal = null; w.ev({ t: 'cry', id: 'receiver', x: s.x, z: s.z }); } }
    else { s.reach = s.near < RULES.receiver.reach * 1.25 ? s.reach + dt * 2 : Math.max(0, s.reach - dt); if (s.reach > .5) w.lose(s); }
  } else if (s.kind === 'spill') {
    const lit = w.place.light(s.x, s.z), beam = w.beam(s.x, s.z);
    if (beam > .3) { s.burn += dt * beam; s.mode = 'burn'; } else s.burn = Math.max(0, s.burn - dt * .12);
    if (s.mode === 'burn' || lit > RULES.spill.light) { const a = Math.atan2(s.z - p.z, s.x - p.x); const tx = s.x + Math.cos(a) * 3, tz = s.z + Math.sin(a) * 3, v = 3.2; const nx = s.x + Math.cos(a) * v * dt, nz = s.z + Math.sin(a) * v * dt; if (!w.place.hit(nx, nz, .1)) { s.x = nx; s.z = nz; } else walk(w, s, tx, tz, v, dt, true); s.moving = v; if (beam < .1 && lit < .2) { s.t += dt; if (s.t > 1.6) { s.mode = 'idle'; s.t = 0; } } }
    else {
      const dir = w.place.way(s.x, s.z, p.x, p.z, true); if (dir) { const v = RULES.spill.speed * k * (p.crouch ? .8 : 1), nx = s.x + dir[0] * v * dt, nz = s.z + dir[1] * v * dt; if (w.place.light(nx, nz) < RULES.spill.light) { s.x = nx; s.z = nz; s.moving = v; s.mode = 'comes'; s.yaw = Math.atan2(-dir[0], -dir[1]); } else { s.mode = 'edge'; s.life -= dt; } }
    }
    if (s.burn > 1.5) { s.life = 0; w.ev({ t: 'cry', id: 'spill', x: s.x, z: s.z }); w.stats.burned++; }
    s.reach = s.near < RULES.spill.reach && p.lit < .3 ? s.reach + dt : 0; if (s.reach > .25) w.lose(s);
  } else {
    // the one that telephones moves only while its line is open, back first
    if (w.call?.def.voice === 'false') { s.mode = 'comes'; if (!inView(w, s.x, s.z, .6) || s.near > 3) walk(w, s, p.x, p.z, RULES.extension.speed * k, dt); s.yaw = Math.atan2(p.x - s.x, p.z - s.z); s.life = 6; } else { s.mode = 'still'; s.life -= dt * (inView(w, s.x, s.z) ? 14 : 24); }
    s.reach = s.near < RULES.extension.reach ? s.reach + dt : 0; if (s.reach > .7) w.lose(s);
  }
  if (!s.scripted) s.life -= dt * .5;
}
