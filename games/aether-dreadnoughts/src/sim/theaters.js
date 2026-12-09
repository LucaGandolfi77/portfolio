/* Theaters: the weather and physics a battle is fought in. A theater changes gravity, drift currents, detection, and adds
 * telegraphed hazards (lightning, meteors) or moving rocks. Pure simulation: no rendering, no DOM. Looks live in render/themes.js. */
import { CLASSES, CLOUD_TOP, ARENA } from './data.js';

export const THEATERS = {
  sunset: {
    id: 'sunset', name: 'Golden Sunset', short: 'Classic', reward: 1,
    blurb: 'The classic cloud sea at dusk. No tricks.', hint: 'Clear skies.',
    gravity: 40, detect: 1
  },
  thunderhead: {
    id: 'thunderhead', name: 'Thunderhead Gauntlet', short: 'Storm', reward: 1.2,
    blurb: 'A permanent Tesla storm. Lightning hunts the tallest hulls: a glowing column warns you 1.8 s ahead. Coil ships drink the bolt.',
    hint: 'Lightning hunts the stratosphere. Leave glowing columns.',
    gravity: 40, detect: 0.9, storm: 0.95,
    hazard: { kind: 'bolt', every: 3.4, warn: 1.8, r: 90, dmg: 0.1 }
  },
  maelstrom: {
    id: 'maelstrom', name: 'Maelstrom of Gears', short: 'Vortex', reward: 1.25,
    blurb: 'A clockwork whirlpool drags every hull around its calm golden eye while islands orbit like cogs.',
    hint: 'The current sweeps ships round and inward; rocks orbit the eye.',
    gravity: 40, detect: 1, storm: 0.4,
    vortex: { x: 0, z: 0, eye: 300, R: 2300, peak: 15, pull: 0.25, dir: 1 }, orbit: { speed: 9, min: 650, max: 2400, skipMin: 1500, skipMax: 2100 }
  },
  midnight: {
    id: 'midnight', name: 'Midnight Lantern', short: 'Night', reward: 1.2,
    blurb: 'Moonless-brass night. Ships are seen at barely half the range, except by the light of a captured beacon or their own gunfire.',
    hint: 'Detection halved. Beacons light the ships around them for their owner.',
    gravity: 40, detect: 0.55, night: true, storm: 0.15
  },
  ring: {
    id: 'ring', name: 'Orbital Ring', short: 'Low-g', reward: 1.3,
    blurb: 'The thin air above a ringed world. Shells fly twice as far on shallow arcs, a solar wind pushes ships sideways, and meteors fall.',
    hint: 'Low gravity: long flat shells. Meteors fall; the solar wind pushes sideways.',
    gravity: 16, detect: 1, storm: 0, wind: { x: 7, z: 0 },
    hazard: { kind: 'meteor', every: 4.6, warn: 2.4, r: 135, dmg: 0.12 }
  }
};
export const THEATER_ORDER = ['sunset', 'thunderhead', 'maelstrom', 'midnight', 'ring'];

/* Seas of Naval Command. `swell` drives hull motion and the ocean shader, `spreadMul` widens the gunnery of a pitching deck. */
Object.assign(THEATERS, {
  bluewater: {
    id: 'bluewater', name: 'Blue Water', short: 'Day', reward: 1, naval: true,
    blurb: 'A bright open sea with a long swell and sharp visibility. The honest test of gunnery.', hint: 'Clear day. Long range, no tricks.',
    gravity: 40, detect: 1, storm: 0.1, swell: 0.4
  },
  squall: {
    id: 'squall', name: 'Iron Squall', short: 'Storm', reward: 1.15, naval: true,
    blurb: 'A gale under a black sky. Rain closes the horizon and heavy seas pitch the decks: every salvo scatters wider.', hint: 'Detection down 20%; guns spread 35% wider.',
    gravity: 40, detect: 0.8, storm: 0.9, swell: 1, spreadMul: 1.35
  },
  fogbank: {
    id: 'fogbank', name: 'Channel Fog', short: 'Fog', reward: 1.25, naval: true,
    blurb: 'A fog bank on a flat grey sea. Ships appear at a fraction of their range: radar and a steady nerve decide who fires first.', hint: 'Detection nearly halved. Radar sweeps matter.',
    gravity: 40, detect: 0.5, storm: 0.45, swell: 0.2, fog: true
  },
  moonstrait: {
    id: 'moonstrait', name: 'Moonlit Strait', short: 'Night', reward: 1.2, naval: true,
    blurb: 'A moonlit night: hulls are seen at half range, except near a lit buoy or by the flash of their own guns.', hint: 'Detection halved. Buoys light the ships around them for their owner.',
    gravity: 40, detect: 0.55, night: true, storm: 0.1, swell: 0.5
  }
});
export const NAVAL_THEATER_ORDER = ['bluewater', 'squall', 'fogbank', 'moonstrait'];

const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/* Give a freshly built world its theater: gravity, current field, orbiting islands. Call once after the islands exist. */
export function applyTheater(w, id, mode) {
  const T = THEATERS[id] || THEATERS.sunset;
  w.theater = T; w.gravity = T.gravity;
  w.hazards.length = 0; w.hzT = 5; w.windV = T.wind ? { x: T.wind.x, z: T.wind.z } : null;
  w.vortex = T.vortex ? { ...T.vortex } : null; w.orbiters.length = 0;
  if (T.orbit && w.vortex && (mode === 'domination' || mode === 'colossus')) {
    const v = w.vortex, o = T.orbit;
    for (const isl of w.islands) {
      const dx = isl.x - v.x, dz = isl.z - v.z, rad = Math.hypot(dx, dz);
      if (rad < o.min || rad > o.max || (rad > o.skipMin && rad < o.skipMax)) continue;
      w.orbiters.push({ isl, cx: v.x, cz: v.z, rad, a: Math.atan2(dz, dx), w: v.dir * o.speed / rad });
    }
  }
  return T;
}

/* The drift current at (x, z): solar wind plus the vortex (calm eye, strongest on the rim, spiralling slightly inward). */
export function currentAt(w, x, z, out) {
  let cx = 0, cz = 0;
  const wv = w.windV;
  if (wv) { cx = wv.x; cz = wv.z; }
  const v = w.vortex;
  if (v) {
    const dx = x - v.x, dz = z - v.z, r = Math.hypot(dx, dz) + 1e-6;
    const f = v.peak * sstep(v.eye, v.eye * 2.4, r) * (1 - sstep(v.R * 0.55, v.R, r));
    cx += (-dz / r * v.dir - dx / r * v.pull) * f; cz += (dx / r * v.dir - dz / r * v.pull) * f;
  }
  out.x = cx; out.z = cz;
  return out;
}

export function hazardHits(h, s) {
  if (h.k === 'bolt') return s.y > 380;
  return true;
}

function pickTarget(w, hz) {
  const rng = w.rng, cand = [];
  for (let i = 0; i < w.ships.length; i++) {
    const s = w.ships[i];
    if (s.alive && s.cls !== 'zeppelin' && (hz.kind !== 'bolt' || s.y > 600)) cand.push(s);
  }
  let x, z;
  if (cand.length && rng.next() < (hz.kind === 'bolt' ? 0.85 : 0.65)) {
    const s = cand[(rng.next() * cand.length) | 0];
    x = s.x + Math.sin(s.h) * s.speed * hz.warn * 0.8 + rng.range(-1, 1) * hz.r * 0.35;
    z = s.z + Math.cos(s.h) * s.speed * hz.warn * 0.8 + rng.range(-1, 1) * hz.r * 0.35;
  } else { x = rng.range(-ARENA, ARENA) * 0.8; z = rng.range(-ARENA, ARENA) * 0.8; }
  return { x: Math.max(-ARENA, Math.min(ARENA, x)), z: Math.max(-ARENA, Math.min(ARENA, z)) };
}

function strike(w, h) {
  let hits = 0, top = CLOUD_TOP + 40;
  for (let i = 0; i < w.ships.length; i++) {
    const s = w.ships[i];
    if (!s.alive || Math.hypot(s.x - h.x, s.z - h.z) > h.r + s.W * 0.5) continue;
    if (h.k === 'bolt') {
      if (s.y < 380) continue;
      const sp = CLASSES[s.cls].special;
      top = Math.max(top, s.y); hits++;
      if (sp && sp.kind === 'arc') { s.reload[2] = 0; w.events.push({ t: 'absorb', id: s.id }); continue; }     // a Tesla coil drinks the bolt
      w.damage(s, s.maxHp * h.dmg * (s.y > 650 ? 1 : 0.4), null, 'bolt');
      s.rudderJam = Math.max(s.rudderJam, 3);
    } else if (h.k === 'pulse') {
      if (s.team === h.team) continue;
      top = Math.max(top, s.y); hits++;
      w.damage(s, s.maxHp * h.dmg, null, 'pulse');
      s.rudderJam = Math.max(s.rudderJam, 2.5); s.pressure = Math.min(95, s.pressure + 25);
    } else {
      const f = 1 - Math.hypot(s.x - h.x, s.z - h.z) / (h.r * 1.4);
      if (f <= 0) continue;
      top = Math.max(top, s.y); hits++;
      w.damage(s, s.maxHp * h.dmg * f, null, 'meteor');
      if (f > 0.5) s.leak = Math.max(s.leak, 0.5);
    }
  }
  w.events.push({ t: 'strike', k: h.k, x: h.x, y: h.k === 'bolt' ? top : h.k === 'pulse' ? (h.y || 330) : 420, z: h.z, hits, r: h.r });
}

export function stepTheater(w, dt) {
  for (let i = 0; i < w.orbiters.length; i++) {
    const o = w.orbiters[i];
    o.a += o.w * dt; o.isl.x = o.cx + Math.cos(o.a) * o.rad; o.isl.z = o.cz + Math.sin(o.a) * o.rad;
  }
  const hz = w.theater.hazard;
  if (hz) w.hzT -= dt;
  if (hz && w.hzT <= 0) {
    w.hzT = hz.every * (0.7 + 0.6 * w.rng.next());
    const p = pickTarget(w, hz), a = w.rng.next() * 6.283;
    w.hazards.push({ k: hz.kind, x: p.x, z: p.z, t: 0, T: hz.warn, r: hz.r, dmg: hz.dmg, ax: Math.cos(a), az: Math.sin(a) });
    w.events.push({ t: 'warn', k: hz.kind, x: p.x, y: 450, z: p.z });
  }
  for (let i = w.hazards.length - 1; i >= 0; i--) {
    const h = w.hazards[i]; h.t += dt;
    if (h.follow) { const f = w.byId(h.follow); if (f) { h.x = f.x; h.z = f.z; h.y = f.y; } }
    if (h.t >= h.T) { strike(w, h); w.hazards.splice(i, 1); }
  }
}
