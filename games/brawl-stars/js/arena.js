/* Arena layouts and collision helpers. Pure data + maths, no DOM/Three. */

export const ARENA_W = 24;
export const ARENA_H = 14;

const wall = (x, z, w, d, kind = 'A') => ({ x, z, w, d, kind });
const bush = (x, z, r = 1.2) => ({ x, z, r });
const crate = (x, z) => ({ x, z });

const GEM_GRAB = {
  id: 'gemgrab',
  name: 'Gem Grab',
  subtitle: '3 vs 3 · raccogli 10 gemme',
  width: ARENA_W,
  height: ARENA_H,
  mine: { x: 0, z: 0 },
  spawns: { blue: { x: -10.2, z: 0 }, red: { x: 10.2, z: 0 } },
  walls: [
    wall(-4.8, -3.8, 2.4, 1.1), wall(-4.8, 3.8, 2.4, 1.1),
    wall(4.8, -3.8, 2.4, 1.1), wall(4.8, 3.8, 2.4, 1.1),
    wall(0, -5.4, 3.2, 1.0, 'B'), wall(0, 5.4, 3.2, 1.0, 'B'),
    wall(-8.4, -2.3, 1.0, 3.0, 'B'), wall(-8.4, 2.3, 1.0, 3.0, 'B'),
    wall(8.4, -2.3, 1.0, 3.0, 'B'), wall(8.4, 2.3, 1.0, 3.0, 'B'),
    wall(-2.2, 0, 1.1, 1.1), wall(2.2, 0, 1.1, 1.1),
    wall(-6.6, -5.4, 2.0, 1.0), wall(6.6, 5.4, 2.0, 1.0)
  ],
  bushes: [
    bush(-6.2, 0, 1.55), bush(6.2, 0, 1.55),
    bush(0, -3.9, 1.35), bush(0, 3.9, 1.35),
    bush(-10.8, -4.6, 1.25), bush(10.8, 4.6, 1.25),
    bush(-3.2, 5.6, 1.2), bush(3.2, -5.6, 1.2)
  ],
  crates: [crate(-10.4, -5.5), crate(10.4, 5.5), crate(-10.4, 5.5), crate(10.4, -5.5), crate(0, 2.6), crate(0, -2.6)],
  pickupSpots: [
    { x: -7.0, z: 4.8 }, { x: 7.0, z: -4.8 }, { x: -2.4, z: -5.6 },
    { x: 2.4, z: 5.6 }, { x: 9.4, z: 0 }, { x: -9.4, z: 0 }
  ]
};

const SHOWDOWN = {
  id: 'showdown',
  name: 'Showdown',
  subtitle: 'Solo · 6 brawler, vince l\'ultimo',
  width: ARENA_W,
  height: ARENA_H,
  mine: null,
  spawns: {
    solo: [
      { x: -10.4, z: -5.2 }, { x: 10.4, z: -5.2 }, { x: -10.4, z: 5.2 },
      { x: 10.4, z: 5.2 }, { x: 0, z: -5.9 }, { x: 0, z: 5.9 }
    ]
  },
  walls: [
    wall(-5.4, -3.0, 2.2, 1.0), wall(5.4, 3.0, 2.2, 1.0),
    wall(-5.4, 3.0, 2.2, 1.0), wall(5.4, -3.0, 2.2, 1.0),
    wall(0, 0, 2.2, 2.2, 'B'),
    wall(-2.8, 0, 1.0, 2.4, 'B'), wall(2.8, 0, 1.0, 2.4, 'B'),
    wall(0, -3.4, 1.0, 1.0), wall(0, 3.4, 1.0, 1.0),
    wall(-8.4, 0, 1.0, 2.0), wall(8.4, 0, 1.0, 2.0)
  ],
  bushes: [
    bush(-7.4, -4.6, 1.4), bush(7.4, 4.6, 1.4), bush(-7.4, 4.6, 1.4), bush(7.4, -4.6, 1.4),
    bush(-2.2, -5.4, 1.2), bush(2.2, 5.4, 1.2), bush(0, 1.8, 1.1)
  ],
  crates: [
    crate(-9.0, -2.0), crate(9.0, 2.0), crate(-9.0, 2.0), crate(9.0, -2.0),
    crate(-3.0, -5.0), crate(3.0, 5.0), crate(-3.0, 5.0), crate(3.0, -5.0),
    crate(0, -5.8), crate(0, 5.8), crate(-6.6, 0), crate(6.6, 0)
  ],
  pickupSpots: []
};

const TRAINING = {
  id: 'training',
  name: 'Training',
  subtitle: 'Campo libero · prova le abilità',
  width: ARENA_W,
  height: ARENA_H,
  mine: null,
  spawns: { blue: { x: 0, z: 2.5 } },
  walls: [wall(-5.8, 0, 1.0, 4.0), wall(5.8, 0, 1.0, 4.0), wall(0, -3.4, 4.0, 1.0, 'B')],
  bushes: [bush(-8.4, -4.6, 1.2), bush(8.4, 4.6, 1.2)],
  crates: [crate(-7.8, 4.8), crate(7.8, -4.8)],
  pickupSpots: [{ x: 0, z: 0 }]
};

export const ARENAS = { gemgrab: GEM_GRAB, showdown: SHOWDOWN, training: TRAINING };

export function getArena(mode) {
  return ARENAS[mode] || GEM_GRAB;
}

export function inBounds(x, z, pad = 0) {
  return x >= -ARENA_W / 2 + pad && x <= ARENA_W / 2 - pad && z >= -ARENA_H / 2 + pad && z <= ARENA_H / 2 - pad;
}

function circleRect(x, z, r, rect) {
  const hx = rect.w / 2, hz = rect.d / 2;
  const dx = Math.max(Math.abs(x - rect.x) - hx, 0);
  const dz = Math.max(Math.abs(z - rect.z) - hz, 0);
  return dx * dx + dz * dz < r * r;
}

export function collidesWall(x, z, r, arena) {
  if (!inBounds(x, z, r + 0.1)) return true;
  for (const w of arena.walls) if (circleRect(x, z, r, w)) return true;
  return false;
}

export function moveWithCollision(actor, dx, dz, arena) {
  const r = actor.radius || 0.4;
  let moved = false;
  if (!collidesWall(actor.x + dx, actor.z, r, arena)) {
    actor.x += dx;
    moved = true;
  }
  if (!collidesWall(actor.x, actor.z + dz, r, arena)) {
    actor.z += dz;
    moved = true;
  }
  // small slide when both axes are blocked
  if (!moved && (dx || dz)) {
    const perpX = -dz, perpZ = dx;
    if (!collidesWall(actor.x + perpX * 0.7, actor.z + perpZ * 0.7, r, arena)) {
      actor.x += perpX * 0.7;
      actor.z += perpZ * 0.7;
      moved = true;
    }
  }
  return moved;
}

export function segmentHitsWall(x1, z1, x2, z2, arena, steps = 18) {
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (collidesWall(x1 + (x2 - x1) * t, z1 + (z2 - z1) * t, 0.06, arena)) return true;
  }
  return false;
}

export function inBush(x, z, arena) {
  for (const b of arena.bushes) {
    const dx = x - b.x, dz = z - b.z;
    if (dx * dx + dz * dz < b.r * b.r) return true;
  }
  return false;
}

export function clampToArena(x, z, pad = 0.4) {
  return {
    x: Math.max(-ARENA_W / 2 + pad, Math.min(ARENA_W / 2 - pad, x)),
    z: Math.max(-ARENA_H / 2 + pad, Math.min(ARENA_H / 2 - pad, z))
  };
}

export function nearestFree(x, z, arena, radius = 0.5) {
  if (!collidesWall(x, z, radius, arena)) return { x, z };
  for (let ring = 0.6; ring < 4; ring += 0.6) {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const px = x + Math.cos(a) * ring, pz = z + Math.sin(a) * ring;
      if (!collidesWall(px, pz, radius, arena)) return { x: px, z: pz };
    }
  }
  return clampToArena(x, z);
}
