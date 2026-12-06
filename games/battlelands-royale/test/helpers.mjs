// Shared by the tests: builds the real map (same building list, same scenery rules) and a stub game context.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
export const L = require('../src/logic.js');
export const M = require('../src/map.js');

export function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export const WEAPONS = {
  fists: { range: 4, fireRate: 200, bulletSpeed: 0.6, ammo: Infinity },
  assaultRifle: { range: 19, fireRate: 200, bulletSpeed: 0.85, ammo: 30, damage: 6 },
  shotgun: { range: 9, fireRate: 800, bulletSpeed: 0.7, ammo: 8, damage: 5 },
  sniper: { range: 17, fireRate: 830, bulletSpeed: 1.2, ammo: 10, damage: 15 },
  kar99: { range: 17, fireRate: 1770, bulletSpeed: 1.3, ammo: 5, damage: 25 },
};

/** The full island: houses (random door sides), trees and rocks. */
export function buildWorld(seed, lowEnd = false) {
  const rng = mulberry(seed);
  const walls = [], houses = [];
  for (let i = 0; i < M.BUILDINGS.length; i++) {
    const [x, z, w, d, h] = M.BUILDINGS[i];
    const doorSide = M.pickDoorSide(i, rng);
    const ws = L.buildWalls(x, z, w, d, doorSide, 2.0, 0.3);
    houses.push({ x, z, w, d, h, doorSide, walls: ws });
    walls.push(...ws);
  }
  const sc = M.scenery(rng, lowEnd);
  const circles = [
    ...sc.trees.map((t) => ({ x: t.x, z: t.z, r: t.radius, br: t.radius * 0.5 })),
    ...sc.rocks.map((r) => ({ x: r.x, z: r.z, r: r.r, br: r.r * 0.8 })),
  ];
  const world = L.createWorld({ bound: 98, walls, circles });
  const nav = L.createNav(world);
  return { world, nav, houses, trees: sc.trees, rocks: sc.rocks, rng };
}

export function makeCtx(env, extra = {}) {
  return {
    world: env.world, nav: env.nav, rng: env.rng, time: 0, weapons: WEAPONS,
    player: { x: 0, z: 0, vx: 0, vz: 0, hp: 100 },
    enemies: [], bullets: [], pickups: [],
    zone: { currentX: 0, currentZ: 0, currentRadius: 110 },
    pathBudget: 99,
    shoot() {}, collect() {},
    ...extra,
  };
}
