/**
 * Boss fights in three phases. Each boss has its own attack cycle per phase; every
 * attack is marked or travels slowly enough to be dodged. Phases only move forward
 * during a fight and start over when the boss gives up and goes home.
 */
import { ALIENS } from './data.js';
import { clamp, dist } from './ai.js';

const TAU = Math.PI * 2;

/** Attack cycles. Same id = same feel in every fight, so patterns can be learned. */
export const BOSS_KITS = {
  // Hollow Regent: drags ships in, then fills the space around itself
  singularitas: { color: '#a86bff', cycles: [['barrage', 'ring'], ['pull', 'spiral', 'barrage'], ['pull', 'spiral', 'web', 'ring2']] },
  // Umbral Colossus: heavy charges and blasts that walk across the field
  mindfire: { color: '#22d3ee', cycles: [['walk', 'barrage'], ['charge', 'fan', 'walk'], ['charge', 'walk3', 'charge', 'spiral']] },
  // Spinneret Empress: closes webs around the target and calls her brood
  emperor_kristallon: { color: '#ffc02e', cycles: [['web', 'fan'], ['brood', 'web', 'barrage'], ['web', 'brood', 'ring', 'charge']] },
  // Story bosses: the same families, taught step by step
  slag_colossus: { color: '#ff8a3d', cycles: [['walk', 'barrage'], ['charge', 'walk', 'fan'], ['charge', 'walk3', 'barrage']] },
  hollow_herald: { color: '#7dd3fc', cycles: [['fan', 'ring'], ['pull', 'fan', 'barrage'], ['pull', 'spiral', 'ring']] },
  blighted_matron: { color: '#b9c77a', cycles: [['web', 'fan'], ['brood', 'web', 'fan'], ['web', 'ring', 'charge']] },
};
const PAUSE = [4.2, 3.7, 3.1];
const BROOD_MAX = 3;
const BROOD_WAVES = 3;

export const phaseFor = (ratio) => (ratio > 0.66 ? 1 : ratio > 0.33 ? 2 : 3);

/** Moves a boss to `phase` if it is ahead of the current one, and tells the player once. */
export function enterPhase(engine, b, phase, key, color) {
  if (phase <= (b.bossPhase || 1)) return false;
  b.bossPhase = phase;
  b.cast = null;
  engine.emit('impact', { x: b.x, y: b.y, radius: 220, color });
  const p = engine.state.player;
  if (dist(b.x, b.y, p.x, p.y) > 1300) return true; // someone else's fight
  engine.emit('alert', { x: b.x, y: b.y });
  const title = engine.tr('bossPhase', { n: phase });
  engine.state.streakBanner = { title, sub: engine.tr(`phase_${key}_${phase}`), color, timer: 2.8 };
  engine.log(`${b.name} · ${title}`, color);
  return true;
}

/** Bolts all around, with gaps wide enough for a ship. */
export function boltRing(engine, b, { count = 18, gaps = 2, width = 3, speed = 230, dmg, color, turn = null }) {
  const base = turn ?? engine.rng() * TAU;
  const every = count / gaps;
  for (let i = 0; i < count; i++) {
    if (i % every < width) continue;
    engine.addBolt(b, base + (i / count) * TAU, speed, dmg, color);
  }
}

/** A row of blasts that walks from the boss toward `ang`. */
export function blastWalk(engine, b, ang, { steps = 5, gap = 120, r = 80, dmg, color }) {
  for (let i = 1; i <= steps; i++) {
    engine.addHazard({
      kind: 'circle', x: b.x + Math.cos(ang) * gap * i, y: b.y + Math.sin(ang) * gap * i,
      r, dur: 0.75 + i * 0.17, dmg, color, ownerId: b.id,
    });
  }
}

const ATTACKS = {
  barrage(engine, a, t, c) {
    for (let i = 0; i < 4; i++) {
      const lead = 0.6 + i * 0.5;
      const ang = engine.rng() * TAU;
      const off = i === 0 ? 0 : 120;
      engine.addHazard({
        kind: 'circle', x: t.x + (t.vx || 0) * lead * 0.85 + Math.cos(ang) * off, y: t.y + (t.vy || 0) * lead * 0.85 + Math.sin(ang) * off,
        r: 105, dur: 1.15 + i * 0.28, dmg: a.dmg * 1.6, color: c, ownerId: a.id,
      });
    }
  },
  ring(engine, a, t, c) { boltRing(engine, a, { dmg: a.dmg * 0.7, color: c }); },
  ring2(engine, a, t, c) {
    boltRing(engine, a, { dmg: a.dmg * 0.7, color: c });
    a.cast = { kind: 'echo', t: 0.7 };
  },
  fan(engine, a, t, c) {
    const base = Math.atan2(t.y - a.y, t.x - a.x);
    for (let i = -3; i <= 3; i++) engine.addBolt(a, base + i * 0.2, 300, a.dmg * 0.7, c);
  },
  spiral(engine, a) { a.cast = { kind: 'spiral', t: 2, next: 0, ang: engine.rng() * TAU, dir: engine.rng() < 0.5 ? 1 : -1 }; },
  pull(engine, a, t, c) {
    a.cast = { kind: 'pull', t: 1.9 };
    engine.addHazard({ kind: 'circle', x: a.x, y: a.y, r: 215, dur: 1.9, dmg: a.dmg * 1.7, color: c, ownerId: a.id, anchor: true });
  },
  web(engine, a, t, c) {
    // Six of seven places around the target: the open one is the way out
    const open = Math.floor(engine.rng() * 7);
    const turn = engine.rng() * TAU;
    for (let i = 0; i < 7; i++) {
      if (i === open) continue;
      const ang = turn + (i / 7) * TAU;
      engine.addHazard({ kind: 'circle', x: t.x + Math.cos(ang) * 165, y: t.y + Math.sin(ang) * 165, r: 72, dur: 1.5, dmg: a.dmg * 1.2, color: c, ownerId: a.id });
    }
    engine.addHazard({ kind: 'circle', x: t.x, y: t.y, r: 95, dur: 1.75, dmg: a.dmg * 1.4, color: c, ownerId: a.id });
  },
  walk(engine, a, t, c) { blastWalk(engine, a, Math.atan2(t.y - a.y, t.x - a.x), { dmg: a.dmg * 1.4, color: c }); },
  walk3(engine, a, t, c) {
    const ang = Math.atan2(t.y - a.y, t.x - a.x);
    // Wide enough to leave a clear lane between two lines from about 200 units out
    for (const off of [-0.85, 0, 0.85]) blastWalk(engine, a, ang + off, { dmg: a.dmg * 1.3, color: c });
  },
  charge(engine, a, t) {
    const ang = Math.atan2(t.y + (t.vy || 0) * 0.4 - a.y, t.x + (t.vx || 0) * 0.4 - a.x);
    a.dashAng = ang;
    a.windT = 0.95;
    engine.addHazard({ kind: 'line', x: a.x, y: a.y, x2: a.x + Math.cos(ang) * 420, y2: a.y + Math.sin(ang) * 420, r: 52, dur: 1.15, dmg: a.dmg * 1.9, color: '#fb923c', ownerId: a.id });
  },
  brood(engine, a) {
    const mine = engine.state.aliens.filter((o) => o.bossId === a.id).length;
    if ((a.broods || 0) >= BROOD_WAVES || mine >= BROOD_MAX) return false;
    a.broods = (a.broods || 0) + 1;
    for (let i = mine; i < BROOD_MAX; i++) {
      const ang = engine.rng() * TAU;
      engine.spawnAlien('protegit', a.x + Math.cos(ang) * 130, a.y + Math.sin(ang) * 130, { bossId: a.id, ambush: true, mode: 'fight', homeX: a.homeX, homeY: a.homeY, ...(a.mission ? { hp: 500, maxHp: 500, shield: 150, maxShield: 150, dmg: 50 } : {}) });
    }
    return true;
  },
};

/** Phase changes and attacks that last more than one frame. Runs on every frame of the fight. */
export function updateBoss(engine, a, t, dt) {
  const kit = BOSS_KITS[a.typeId];
  if (!kit) return;
  if (enterPhase(engine, a, phaseFor(a.hp / a.maxHp), a.typeId, kit.color)) {
    a.step = 0;
    a.specialCd = 1.6; // a breath before the new pattern starts
    a.enraged = a.bossPhase === 3;
  }
  const c = a.cast;
  if (!c) return;
  c.t -= dt;
  if (c.kind === 'spiral') {
    c.next -= dt;
    if (c.next <= 0) {
      c.next = 0.13;
      c.ang += 0.36 * c.dir;
      for (const off of [0, Math.PI]) engine.addBolt(a, c.ang + off, 220, a.dmg * 0.55, kit.color);
    }
  } else if (c.kind === 'pull') {
    const p = engine.state.player;
    const d = dist(a.x, a.y, p.x, p.y);
    if (p.alive && !p.inPeaceZone && d > 60 && d < 560) {
      // Slower than any ship under power: flying away always works
      p.x += ((a.x - p.x) / d) * 85 * dt;
      p.y += ((a.y - p.y) / d) * 85 * dt;
    }
    const mark = engine.state.hazards.find((h) => h.anchor && h.ownerId === a.id);
    if (mark) { mark.x = a.x; mark.y = a.y; }
  } else if (c.kind === 'echo' && c.t <= 0) {
    boltRing(engine, a, { dmg: a.dmg * 0.7, color: kit.color });
  }
  if (c.t <= 0) a.cast = null;
}

/** Next attack of the cycle; returns the pause before the following one. */
export function bossAttack(engine, a, t) {
  const kit = BOSS_KITS[a.typeId];
  const phase = a.bossPhase || 1;
  const cycle = kit.cycles[phase - 1];
  let name = cycle[(a.step || 0) % cycle.length];
  a.step = (a.step || 0) + 1;
  if (ATTACKS[name](engine, a, t, kit.color) === false) {
    name = 'barrage';
    ATTACKS.barrage(engine, a, t, kit.color);
  }
  a.lastAttack = name;
  return PAUSE[phase - 1];
}

/** Back home: the boss is whole again and the next fight starts from phase 1. */
export function resetBoss(a) {
  a.hp = a.maxHp;
  a.shield = a.maxShield;
  a.bossPhase = 1;
  a.enraged = false;
  a.broods = 0;
  a.cast = null;
  a.step = 0;
}

/** Summoned aliens fall with their boss, so they never outlive the fight or pay on their own. */
export function dismissBrood(engine, boss) {
  const s = engine.state;
  for (let i = s.aliens.length - 1; i >= 0; i--) {
    const o = s.aliens[i];
    if (o.bossId !== boss.id) continue;
    engine.emit('explosion', { x: o.x, y: o.y, size: o.size, unit: o.id });
    if (s.targetId === o.id) { s.targetId = null; s.autoFire = false; }
    s.aliens.splice(i, 1);
  }
}

export const isBossType = (typeId) => !!(ALIENS[typeId]?.isBoss && BOSS_KITS[typeId]);

/** The Leviathan's phase follows its armour first, then its hull. */
export function leviathanPhase(lv) {
  const alive = lv.segments.filter((sg) => sg.alive).length;
  if (lv.hp < lv.maxHp * 0.5) return 3;
  return alive <= lv.segments.length / 2 ? 2 : 1;
}

export function dreadnoughtPhase(dn) {
  if (!dn.shieldsDown) return 1;
  return dn.hp < dn.maxHp * 0.5 ? 3 : 2;
}

/** Extra patterns of the Leviathan head from phase 2 on. */
export function leviathanSpecial(engine, lv, p, dt) {
  const phase = lv.bossPhase || 1;
  if (phase < 2) return;
  lv.specialCd = (lv.specialCd ?? 2) - dt;
  if (lv.specialCd > 0 || dist(lv.x, lv.y, p.x, p.y) > 620) return;
  lv.specialCd = phase === 3 ? 3.4 : 5;
  lv.step = (lv.step || 0) + 1;
  if (phase === 3 && lv.step % 2 === 0) {
    const ang = Math.atan2(p.y - lv.y, p.x - lv.x);
    for (const off of [-0.4, 0.4]) blastWalk(engine, lv, ang + off, { steps: 5, dmg: 640, color: '#e879f9' });
  } else {
    boltRing(engine, lv, { count: 20, gaps: 2, width: 3, speed: 240, dmg: 380, color: '#e879f9' });
  }
}

/** Core exposed: the mothership adds rotating guns, then blasts that sweep the approach. */
export function dreadnoughtSpecial(engine, dn, p, dt) {
  const phase = dn.bossPhase || 1;
  if (phase < 2) return;
  dn.specialCd = (dn.specialCd ?? 2.5) - dt;
  if (dn.sweepT > 0) {
    dn.sweepT -= dt;
    dn.sweepNext = (dn.sweepNext || 0) - dt;
    if (dn.sweepNext <= 0) {
      dn.sweepNext = 0.16;
      dn.sweepAng = (dn.sweepAng || 0) + 0.31;
      for (let i = 0; i < 3; i++) engine.addBolt(dn, dn.sweepAng + (i / 3) * TAU, 230, 360, '#facc15');
    }
  }
  if (dn.specialCd > 0 || dist(dn.x, dn.y, p.x, p.y) > 620) return;
  dn.specialCd = phase === 3 ? 5 : 6.5;
  dn.step = (dn.step || 0) + 1;
  if (phase === 3 && dn.step % 2 === 0) {
    const ang = Math.atan2(p.y - dn.y, p.x - dn.x);
    for (const off of [-0.85, 0, 0.85]) blastWalk(engine, dn, ang + off, { steps: 5, dmg: 700, color: '#fb923c' });
  } else {
    dn.sweepT = 2;
  }
}

export const bossSpeed = (phase, base) => base * clamp(1 + (phase - 1) * 0.35, 1, 1.7);
