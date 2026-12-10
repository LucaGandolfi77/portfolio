/* The four realms as plain data: floors, walls, set pieces, braziers, souls, enemies, pickups,
   gates, bosses and exits. buildWorld() turns a zone into the collision world; the renderer
   builds the look from the same data (zone-view.js). Pure logic. Yaw 0 faces +Z. */
import { createWorld, addCircle, addBox, addFloor } from '../sim/world.js';

const PI = Math.PI;
/* collision radius / footprint of each set piece model */
const SOLID = {
  column_lotus: { r: 0.75 }, column_broken: { r: 0.75 }, obelisk: { r: 0.8 }, palm_tree: { r: 0.3 },
  sphinx_statue: { box: [2.4, 5.2] }, solar_brazier: { r: 0.7 }, confession_altar: { box: [1.1, 0.8] },
  farinata_sarcophagus: { box: [1.6, 2.8] }, ugonebu_tomb: { r: 1.6 }, minos_judge: { r: 1.0 },
  osiris_throne: { box: [5, 4] }, ulyses_pillar: { r: 1.6 }, golden_scales: { r: 0.9 }, lovers_scribes: { r: 0.9 }, wall_block: { box: [4, 1] },
};

function side(walls, x0, x1, z, t = 1) { walls.push({ x: (x0 + x1) / 2, z, sx: Math.abs(x1 - x0), sz: t }); }
function along(walls, x, z0, z1, t = 1) { walls.push({ x, z: (z0 + z1) / 2, sx: t, sz: Math.abs(z1 - z0) }); }

/* ------------------------------------------------------------------ Zone 1: Inferno */
function isfet() {
  const pieces = [], walls = [], rays = [];
  const W = 14, END = 178;
  along(walls, -W - 0.5, -6, END); along(walls, W + 0.5, -6, END);
  side(walls, -W, W, -6.5);
  /* riverbank */
  for (const [x, z] of [[-7, 9], [-9, 3], [9, 4], [10.5, 11], [-11, 13]]) pieces.push({ model: 'palm_tree', x, z, rot: x * 0.7 });
  pieces.push({ model: 'column_broken', x: 5.6, z: 6.2, rot: 0.6 });
  pieces.push({ model: 'obelisk', x: -4, z: -2 }, { model: 'obelisk', x: 4, z: -2 });
  /* after the river: sphinx avenue */
  for (const z of [30, 38]) { pieces.push({ model: 'sphinx_statue', x: -9, z, rot: PI / 2 }); pieces.push({ model: 'sphinx_statue', x: 9, z, rot: -PI / 2 }); }
  /* Min-Os' pylon */
  side(walls, -W, -6.2, 48); side(walls, 6.2, W, 48);
  walls.push({ x: -4.2, z: 48, sx: 4, sz: 3, hidden: true }, { x: 4.2, z: 48, sx: 4, sz: 3, hidden: true });
  /* colonnade of the sandstorm */
  for (let z = 54; z <= 90; z += 6) {
    for (const x of [-5, 5]) pieces.push({ model: 'column_lotus', x, z });
    for (const x of [-10, 10]) if (!(x === -10 && z >= 66 && z <= 72)) pieces.push({ model: 'column_lotus', x, z: z + 3 });
    rays.push([0, z + 3, 1], [x7(z), z, 0.8]);
  }
  /* sarcophagi field */
  pieces.push({ model: 'sphinx_statue', x: -10, z: 96, rot: PI / 2 });
  for (const [x, z, r] of [[-3, 102, 0.3], [6, 112, 1.2], [-9, 116, 2.0], [3, 124, 0.7], [-6, 130, 2.4], [10, 132, 0.2]]) pieces.push({ model: 'column_broken', x, z, rot: r });
  for (const [x, z] of [[-11, 104], [11, 122], [-11, 128]]) pieces.push({ model: 'obelisk', x, z });
  /* the Herald's arena, closed by pylons at both ends */
  side(walls, -W, -6.2, 140); side(walls, 6.2, W, 140);
  walls.push({ x: -4.2, z: 140, sx: 4, sz: 3, hidden: true }, { x: 4.2, z: 140, sx: 4, sz: 3, hidden: true });
  side(walls, -W, -6.2, 174); side(walls, 6.2, W, 174);
  walls.push({ x: -4.2, z: 174, sx: 4, sz: 3, hidden: true }, { x: 4.2, z: 174, sx: 4, sz: 3, hidden: true });
  for (const [x, z] of [[-9, 148], [9, 148], [-9, 166], [9, 166]]) pieces.push({ model: 'column_lotus', x, z });
  rays.push([-4, 150, 1.2], [5, 160, 1.2], [0, 32, 1], [-6, 108, 1], [5, 120, 1]);

  return {
    id: 'isfet', look: 'isfet', ground: 'sand',
    bounds: { minX: -W, maxX: W, minZ: -6, maxZ: END },
    floors: [{ minX: -W, maxX: W, minZ: -6, maxZ: END, y0: 0 }],
    spawn: { x: 0, z: 0, yaw: 0 },
    pieces, walls, rays,
    river: { minZ: 16.5, maxZ: 23.5 },
    storm: { minZ: 52, maxZ: 94 },
    braziers: [
      { id: 'b1', x: 2.6, z: 5, cat: { x: 5.6, y: 2.75, z: 6.2, yaw: -2.4 } },
      { id: 'b2', x: 8, z: 97, cat: { x: 10.6, y: 0, z: 98.4, yaw: -2.2 } },
    ],
    npcs: [
      { id: 'kharon', model: 'kharon_skiff', x: 0, z: 20, yaw: PI / 2, range: 6.5, y: 0.1 },
      { id: 'minos', model: 'minos_judge', x: 0, z: 44, yaw: PI, range: 4.5 },
      { id: 'lovers', model: 'lovers_scribes', x: -11.6, z: 69, yaw: PI / 2, range: 4.2, perch: { x: -12, y: 0, z: 74.5, yaw: 2.5 } },
      { id: 'farinata', model: 'farinata_sarcophagus', x: -7, z: 108, yaw: PI / 2, range: 4, perch: { x: -9, y: 2.75, z: 116, yaw: 2 } },
      { id: 'ugonebu', model: 'ugonebu_tomb', x: 8, z: 128, yaw: -PI / 2, range: 4.2, perch: { x: 10, y: 2.75, z: 132, yaw: -2.4 } },
    ],
    enemies: [
      { type: 'jackal_sentinel', x: 0, z: 62, yaw: PI }, { type: 'jackal_sentinel', x: -2.5, z: 76, yaw: PI }, { type: 'jackal_sentinel', x: 2.5, z: 78, yaw: PI },
      { type: 'jackal_sentinel', x: 3, z: 86, yaw: PI }, { type: 'wandering_shade', x: 7.5, z: 66 },
      { type: 'wandering_shade', x: -7, z: 82 }, { type: 'jackal_sentinel', x: 5, z: 106, yaw: PI },
      { type: 'anubis_guardian', x: 0, z: 118, yaw: PI }, { type: 'jackal_sentinel', x: -4, z: 127, yaw: PI },
      { type: 'wandering_shade', x: 9, z: 112 }, { type: 'jackal_sentinel', x: -6, z: 34, yaw: PI },
    ],
    /* New Game+ brings company */
    ngEnemies: [
      { type: 'jackal_sentinel', x: -3, z: 64, yaw: PI }, { type: 'anubis_guardian', x: 0, z: 100, yaw: PI },
      { type: 'jackal_sentinel', x: 4, z: 132, yaw: PI }, { type: 'jackal_sentinel', x: -4, z: 30, yaw: PI },
    ],
    pickups: [
      { id: 'clay_scarab', x: -6.2, z: 10, model: 'heart_scarab' },
      { id: 'lotus_spirit', x: -12.6, z: 93.6, model: 'canopic_jar', hidden: true },
    ],
    gates: [
      { id: 'gate_minos', x: 0, z: 48, flag: 'judged', closedText: 'The gate is shut. Min-Os has not judged you yet.' },
      { id: 'gate_herald_in', x: 0, z: 140, arena: true },
      { id: 'gate_herald_out', x: 0, z: 174, boss: 'ammit_herald', closedText: 'The pylon will not open while the Herald speaks.' },
    ],
    boss: { type: 'ammit_herald', x: 0, z: 160, yaw: PI, trigger: 142.5, arena: { minZ: 141, maxZ: 173 }, gate: 'gate_herald_in' },
    exit: { z: 176, to: 'truths' },
    inscriptions: [{ key: 'riverbank', x: 0, z: -4.5 }, { key: 'colonnade', x: 0, z: 50.5 }, { key: 'herald', x: 0, z: 137.5 }],
  };
}
const x7 = z => ((z / 6) % 2 ? -7.5 : 7.5);

/* ------------------------------------------------------------------ Zone 2: Purgatorio */
export const TERRACE = { count: 6, step: 22, flat: 14, rise: 2.5 };
export const terraceZ = t => t * TERRACE.step + 4;
export const terraceY = t => t * TERRACE.rise;
export function altarSpots() {
  const out = [];
  for (let t = 0; t < TERRACE.count; t++) for (let k = 0; k < 7; k++) out.push({ i: out.length, t, x: k % 2 ? 8.4 : -8.4, z: terraceZ(t) + 1.5 + k * 1.85, yaw: k % 2 ? -PI / 2 : PI / 2 });
  return out;
}

function truths() {
  const pieces = [], walls = [], floors = [], rays = [];
  const W = 11, TOP = terraceZ(TERRACE.count - 1) + TERRACE.flat, END = TOP + 16;
  floors.push({ minX: -W, maxX: W, minZ: -8, maxZ: terraceZ(0) + TERRACE.flat, y0: 0 });
  for (let t = 1; t < TERRACE.count; t++) {
    const z0 = terraceZ(t - 1) + TERRACE.flat;
    floors.push({ minX: -W, maxX: W, minZ: z0, maxZ: terraceZ(t), y0: terraceY(t - 1), y1: terraceY(t), stairs: true });
    floors.push({ minX: -W, maxX: W, minZ: terraceZ(t), maxZ: terraceZ(t) + TERRACE.flat, y0: terraceY(t) });
  }
  const topY = terraceY(TERRACE.count - 1);
  floors.push({ minX: -W, maxX: W, minZ: TOP, maxZ: END, y0: topY });
  /* walls, with a gap to Uly-Ses' terrace (east, terrace 3) and a hidden niche (west, terrace 5) */
  const ulZ0 = terraceZ(3) + 4, ulZ1 = terraceZ(3) + 10;
  const nicheZ = terraceZ(5) + 7;
  along(walls, W + 0.5, -8, ulZ0); along(walls, W + 0.5, ulZ1, END);
  along(walls, -W - 0.5, -8, nicheZ - 0.8); along(walls, -W - 0.5, nicheZ + 0.8, END);
  side(walls, -W, W, -8.5);
  /* niche */
  side(walls, -W - 3, -W, nicheZ - 1.3, 1); side(walls, -W - 3, -W, nicheZ + 1.3, 1); along(walls, -W - 3.3, nicheZ - 1.3, nicheZ + 1.3, 1);
  floors.push({ minX: -W - 3, maxX: -W, minZ: nicheZ - 1.3, maxZ: nicheZ + 1.3, y0: topY });
  /* Uly-Ses' platform */
  const ulY = terraceY(3);
  floors.push({ minX: W, maxX: W + 24, minZ: terraceZ(3) - 6, maxZ: terraceZ(3) + 20, y0: ulY });
  side(walls, W, W + 24, terraceZ(3) - 6.5); side(walls, W, W + 24, terraceZ(3) + 20.5); along(walls, W + 24.5, terraceZ(3) - 6, terraceZ(3) + 20);
  along(walls, W + 0.5, terraceZ(3) - 6, ulZ0, 1); along(walls, W + 0.5, ulZ1, terraceZ(3) + 20, 1);
  for (const [dx, dz] of [[5, -2], [19, -2], [5, 16], [19, 16]]) pieces.push({ model: 'column_lotus', x: W + dx, z: terraceZ(3) + dz, y: ulY });
  /* upper gate */
  side(walls, -W, -6.2, TOP + 4); side(walls, 6.2, W, TOP + 4);
  walls.push({ x: -4.2, z: TOP + 4, sx: 4, sz: 3, hidden: true }, { x: 4.2, z: TOP + 4, sx: 4, sz: 3, hidden: true });
  /* columns along the terraces */
  for (let t = 0; t < TERRACE.count; t++) {
    for (const x of [-10, 10]) pieces.push({ model: 'column_lotus', x, z: terraceZ(t) + 0.8, y: terraceY(t) });
    rays.push([0, terraceZ(t) + 7, 1.1]);
  }
  pieces.push({ model: 'obelisk', x: -6, z: -4 }, { model: 'obelisk', x: 6, z: -4 });
  for (const a of altarSpots()) pieces.push({ model: 'confession_altar', x: a.x, z: a.z, rot: a.yaw, y: terraceY(a.t), altar: a.i });
  return {
    id: 'truths', look: 'truths', ground: 'marble',
    bounds: { minX: -W - 3.5, maxX: W + 25, minZ: -8, maxZ: END },
    floors, spawn: { x: 0, z: -3, yaw: 0 }, pieces, walls, rays,
    braziers: [{ id: 'b3', x: 3, z: 0, cat: { x: 5.2, y: 0, z: 1.2, yaw: -2.2 } }],
    npcs: [{ id: 'ulyses', model: 'ulyses_pillar', x: W + 12, z: terraceZ(3) + 7, yaw: -PI / 2, range: 7, boss: 'ulyses', perch: { x: W + 2, y: ulY, z: terraceZ(3) + 15, yaw: -2.2 } }],
    enemies: [
      { type: 'ushabti_warden', x: 3, z: 14, yaw: PI }, { type: 'wandering_shade', x: 5, z: 9 },
      { type: 'ushabti_warden', x: -3, z: terraceZ(1) + 6, yaw: PI }, { type: 'jackal_sentinel', x: 4, z: terraceZ(1) + 11, yaw: PI },
      { type: 'ushabti_warden', x: 0, z: terraceZ(2) + 7, yaw: PI }, { type: 'wandering_shade', x: -5, z: terraceZ(2) + 3 },
      { type: 'ushabti_warden', x: -4, z: terraceZ(3) + 9, yaw: PI }, { type: 'jackal_sentinel', x: 3, z: terraceZ(3) + 4, yaw: PI },
      { type: 'ushabti_warden', x: 2, z: terraceZ(4) + 7, yaw: PI }, { type: 'wandering_shade', x: 6, z: terraceZ(4) + 11 },
      { type: 'ushabti_warden', x: -3, z: terraceZ(5) + 5, yaw: PI }, { type: 'jackal_sentinel', x: 4, z: terraceZ(5) + 10, yaw: PI },
    ],
    ngEnemies: [
      { type: 'jackal_sentinel', x: -3, z: terraceZ(2) + 9, yaw: PI }, { type: 'anubis_guardian', x: 0, z: terraceZ(4) + 4, yaw: PI },
      { type: 'jackal_sentinel', x: 3, z: terraceZ(5) + 3, yaw: PI },
    ],
    pickups: [{ id: 'heart_scarab_30b', x: -W - 2, z: nicheZ, y: topY, model: 'heart_scarab', hidden: true }],
    altars: altarSpots().map(a => ({ ...a, y: terraceY(a.t) })),
    gates: [{ id: 'gate_truths', x: 0, z: TOP + 4, minAltars: 7, closedText: 'The gate of the Two Truths opens for seven spoken truths. Find the altars.' }],
    boss: { type: 'ulyses', x: W + 12, z: terraceZ(3) + 7, yaw: -PI / 2, optional: true, arena: { minX: W + 1, maxX: W + 24 } },
    exit: { z: END - 3, to: 'fire' },
    inscriptions: [{ key: 'terraces', x: 0, z: -7.5 }, { key: 'pillar', x: W + 0.9, z: ulZ0 - 1.5 }],
  };
}

/* ------------------------------------------------------------------ Zone 3: the wall of fire */
/* Dante's last trial before Eden is a wall of fire; the Duat's is a lake of it. A causeway crosses
   the burning water to an island where Apep, the serpent of night, waits for the sun's barque;
   beyond it, on the far shore, the barque of Ra waits for you. */
export const LAKE = { W: 16, causeway: 3, islandZ0: 66, islandZ1: 96, islandW: 12, farZ: 104 };
function fire() {
  const { W, causeway: C, islandZ0, islandZ1, islandW, farZ } = LAKE;
  const END = 120;
  const pieces = [], walls = [], rays = [];
  along(walls, -W - 0.5, -6, END); along(walls, W + 0.5, -6, END);
  side(walls, -W, W, -6.5); side(walls, -W, W, END + 0.5);
  /* the burning water stops you at its edge (no walls drawn: the lake is the wall) */
  const lake = (x0, x1, z0, z1) => walls.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, sx: x1 - x0, sz: z1 - z0, hidden: true });
  lake(-W, -C, 12, islandZ0); lake(C, W, 12, islandZ0);
  lake(-W, -islandW, islandZ0, islandZ1); lake(islandW, W, islandZ0, islandZ1);
  lake(-W, -C, islandZ1, farZ); lake(C, W, islandZ1, farZ);
  /* pylons closing the island */
  for (const z of [islandZ0, islandZ1]) walls.push({ x: -2.8, z, sx: 0.6, sz: 3, hidden: true }, { x: 2.8, z, sx: 0.6, sz: 3, hidden: true });
  /* drowned colonnade standing in the fire, obelisks on the shores */
  for (let z = 18; z <= 60; z += 8) for (const x of [-7, 7]) pieces.push({ model: 'column_lotus', x, z, y: -0.4 });
  pieces.push({ model: 'column_lotus', x: -7, z: 100, y: -0.4 });
  for (const [x, z] of [[-9, 2], [9, 2], [-9, 112], [9, 112]]) pieces.push({ model: 'obelisk', x, z });
  for (const [x, z, r] of [[-9, 70, 0.4], [9, 72, 1.9], [-9.5, 91, 2.6], [9, 92, 0.9]]) pieces.push({ model: 'column_broken', x, z, rot: r });
  pieces.push({ model: 'sphinx_statue', x: -11, z: 8, rot: PI / 2 }, { model: 'sphinx_statue', x: 11, z: 8, rot: -PI / 2 });
  for (let z = 20; z <= 60; z += 10) rays.push([0, z, 1.1]);
  rays.push([0, 80, 1.4], [-5, 110, 1.2]);
  return {
    id: 'fire', look: 'fire', ground: 'basalt',
    bounds: { minX: -W, maxX: W, minZ: -6, maxZ: END },
    floors: [
      { minX: -W, maxX: W, minZ: -6, maxZ: 12, y0: 0 },
      { minX: -C, maxX: C, minZ: 12, maxZ: islandZ0, y0: 0 },
      { minX: -islandW, maxX: islandW, minZ: islandZ0, maxZ: islandZ1, y0: 0 },
      { minX: -C, maxX: C, minZ: islandZ1, maxZ: farZ, y0: 0 },
      { minX: -W, maxX: W, minZ: farZ, maxZ: END, y0: 0 },
    ],
    spawn: { x: 0, z: -2, yaw: 0 }, pieces, walls, rays,
    lake: { minX: -W, maxX: W, minZ: 12, maxZ: farZ },
    braziers: [{ id: 'b5', x: 3, z: 3, cat: { x: 5.4, y: 0, z: 4.4, yaw: -2.2 } }],
    /* the barque is moored in the fire beside the far end of the causeway */
    npcs: [{ id: 'ra', model: 'ra_barque', x: 8, z: 99.5, yaw: 0, range: 6.5, y: -0.2 }],
    enemies: [
      { type: 'ushabti_warden', x: 0, z: 26, yaw: PI }, { type: 'jackal_sentinel', x: -1, z: 40, yaw: PI },
      { type: 'jackal_sentinel', x: 1, z: 42, yaw: PI }, { type: 'anubis_guardian', x: 0, z: 58, yaw: PI },
      { type: 'wandering_shade', x: -9, z: 6 },
    ],
    /* flame geysers on the causeway: a warning glow, then a column of fire (enemies burn too) */
    hazards: [
      { x: 0, z: 20, r: 1.7, period: 3.4, offset: 0 }, { x: -1.4, z: 32, r: 1.6, period: 3.4, offset: 1.1 },
      { x: 1.4, z: 36, r: 1.6, period: 3.4, offset: 2.2 }, { x: 0, z: 48, r: 1.8, period: 2.8, offset: 0.6 },
      { x: -1.2, z: 54, r: 1.5, period: 2.8, offset: 2.0 }, { x: 0, z: 100, r: 1.8, period: 3.0, offset: 1.4 },
    ],
    ngEnemies: [{ type: 'jackal_sentinel', x: -1, z: 22, yaw: PI }, { type: 'ushabti_warden', x: 0, z: 50, yaw: PI }, { type: 'jackal_sentinel', x: 1, z: 102, yaw: PI }],
    pickups: [{ id: 'ember_ankh', x: 10, z: 82, model: 'heart_scarab' }],
    gates: [
      { id: 'gate_apep_in', x: 0, z: islandZ0, arena: true },
      { id: 'gate_apep_out', x: 0, z: islandZ1, boss: 'apep', closedText: 'The pylon will not open while the serpent coils across the sun’s road.' },
    ],
    boss: { type: 'apep', x: 0, z: 86, yaw: PI, trigger: islandZ0 + 2.5, arena: { minZ: islandZ0 + 1, maxZ: islandZ1 - 1 }, gate: 'gate_apep_in' },
    inscriptions: [{ key: 'lake', x: 0, z: -5.5 }, { key: 'apep', x: 0, z: islandZ0 - 2.5 }],
  };
}

/* ------------------------------------------------------------------ Zone 4: Paradiso */
function scales() {
  const pieces = [], walls = [], rays = [];
  const W = 12, END = 96;
  along(walls, -W - 0.5, -6, END); along(walls, W + 0.5, -6, END); side(walls, -W, W, -6.5); side(walls, -W, W, END + 0.5);
  for (let z = 8; z <= 64; z += 7) { pieces.push({ model: 'column_lotus', x: -6.5, z, s: 1.3 }); pieces.push({ model: 'column_lotus', x: 6.5, z, s: 1.3 }); rays.push([0, z + 3.5, 1.3]); }
  for (const [x, z] of [[-9, 76], [9, 76], [-9, 88], [9, 88]]) pieces.push({ model: 'obelisk', x, z });
  pieces.push({ model: 'golden_scales', x: -4.5, z: 76, scales: true });
  pieces.push({ model: 'sphinx_statue', x: -9, z: 2, rot: PI / 2 }, { model: 'sphinx_statue', x: 9, z: 2, rot: -PI / 2 });
  return {
    id: 'scales', look: 'scales', ground: 'gold',
    bounds: { minX: -W, maxX: W, minZ: -6, maxZ: END },
    floors: [{ minX: -W, maxX: W, minZ: -6, maxZ: END, y0: 0 }, { minX: -3, maxX: 3, minZ: 82.5, maxZ: 86.5, y0: 0.6 }],
    spawn: { x: 0, z: -3, yaw: 0 }, pieces, walls, rays,
    braziers: [{ id: 'b4', x: 3, z: 1, cat: { x: 5.4, y: 0, z: 2, yaw: -2.2 } }],
    npcs: [{ id: 'osiris', model: 'osiris_throne', x: 0, z: 86, yaw: PI, range: 8 }],
    enemies: [
      { type: 'anubis_guardian', x: 0, z: 26, yaw: PI }, { type: 'anubis_guardian', x: -3.5, z: 46, yaw: PI },
      { type: 'jackal_sentinel', x: 4, z: 36, yaw: PI }, { type: 'anubis_guardian', x: 3.5, z: 60, yaw: PI },
      { type: 'wandering_shade', x: -8, z: 30 },
    ],
    ngEnemies: [{ type: 'ushabti_warden', x: -3, z: 32, yaw: PI }, { type: 'jackal_sentinel', x: 3, z: 52, yaw: PI }, { type: 'jackal_sentinel', x: -3, z: 54, yaw: PI }],
    pickups: [],
    gates: [],
    weighing: { scales: { x: -4.5, z: 76 }, cam: { x: 1.5, y: 4.4, z: 65.5 } },
    inscriptions: [{ key: 'hall', x: 0, z: -5.5 }],
  };
}

export const ZONES = { isfet: isfet(), truths: truths(), fire: fire(), scales: scales() };
export const ZONE_ORDER = ['isfet', 'truths', 'fire', 'scales'];
export const BRAZIER_ZONE = { b1: 'isfet', b2: 'isfet', b3: 'truths', b5: 'fire', b4: 'scales' };
export const solidOf = model => SOLID[model];

/* Builds the collision world. `open` says which gates are currently open (by id). */
export function buildWorld(zone, open = {}) {
  const w = createWorld();
  w.bounds = { ...zone.bounds };
  for (const f of zone.floors) addFloor(w, f);
  for (const wl of zone.walls) addBox(w, wl.x, wl.z, wl.sx, wl.sz, 'wall');
  for (const p of zone.pieces) {
    const s = SOLID[p.model];
    if (!s) continue;
    const k = p.s ?? 1;
    if (s.r) addCircle(w, p.x, p.z, s.r * k, p.model);
    else {
      const turned = Math.abs(Math.sin(p.rot || 0)) > 0.7;
      addBox(w, p.x, p.z, (turned ? s.box[1] : s.box[0]) * k, (turned ? s.box[0] : s.box[1]) * k, p.model);
    }
  }
  for (const b of zone.braziers) addCircle(w, b.x, b.z, 0.7, 'brazier');
  for (const n of zone.npcs) {
    const s = n.model && SOLID[n.model];
    if (s?.r) addCircle(w, n.x, n.z, s.r, n.id);
    else if (s?.box) addBox(w, n.x, n.z, Math.abs(Math.sin(n.yaw)) > 0.7 ? s.box[1] : s.box[0], Math.abs(Math.sin(n.yaw)) > 0.7 ? s.box[0] : s.box[1], n.id);
  }
  if (zone.river) w.river = addBox(w, 0, (zone.river.minZ + zone.river.maxZ) / 2, (zone.bounds.maxX - zone.bounds.minX) + 2, zone.river.maxZ - zone.river.minZ, 'river');
  w.gates = {};
  for (const g of zone.gates) {
    const b = addBox(w, g.x, g.z, 4.4, 0.8, g.id);
    b.off = !!open[g.id];
    w.gates[g.id] = b;
  }
  return w;
}
