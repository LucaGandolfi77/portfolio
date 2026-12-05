/* Ponteviva: a deterministic layout shared by the simulation and the renderer.
 * x grows east, z grows south; metres. Heading h looks along (sin h, cos h). */
export const CELL = 40, LINES = 10, SIZE = CELL * (LINES - 1), HALF_ROAD = 6;
export const RIVER_COL = 5, BRIDGES = [1, 4, 8];
export const RIVER = { x0: RIVER_COL * CELL + 6, x1: (RIVER_COL + 1) * CELL - 6 };

export const RUNWAYS = {
  home: { x: 450, z: 180, w: 20, len: 320 },
  colle: { x: 200, z: -820, w: 20, len: 240 }
};
export const BOUNDS = { x0: -420, x1: 820, z0: -1080, z1: 700 };

/* footprint [width, depth, height] of each building model */
export const BUILDINGS = {
  house_a: [10, 10, 9], house_b: [10, 10, 9], house_c: [10, 10, 6], house_d: [10, 9, 12],
  shop_a: [11, 10, 7], shop_b: [11, 10, 10], shop_c: [11, 10, 7],
  tall_a: [11, 11, 16], tall_b: [11, 11, 23], warehouse_a: [22, 11, 8], warehouse_b: [22, 11, 8],
  trattoria: [12, 10, 9], garage: [13, 10, 5], police: [12, 10, 7], home: [9, 9, 9],
  aeroclub: [14, 9, 10], hangar: [16, 12, 7], belltower: [6, 6, 21], chapel: [6, 9, 8]
};

const center = (i) => i * CELL + CELL / 2;
export const blockCenter = (i, j) => ({ x: center(i), z: center(j) });

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SPECIAL = { '2,6': 'trattoria', '1,2': 'garage', '4,4': 'police', '3,7': 'home', '3,3': 'belltower' };
const PARKS = new Set(['2,4', '7,2', '7,6', '3,1']);
const MARKETS = new Set(['4,2', '6,5']);

function districtOf(i, j) {
  if (i >= 6 && (j <= 1 || j >= 7)) return 'warehouse';
  if (i >= 2 && i <= 4 && j >= 2 && j <= 5) return 'shops';
  if (i >= 6 && j >= 3 && j <= 5) return 'tall';
  return 'houses';
}

export const isBridgeRow = (j) => BRIDGES.includes(j);

function build() {
  const rand = rng(1974);
  const items = [];      // {model, x, z, yaw, y?, scale?}
  const boxes = [];      // solid AABB {x0,x1,z0,z1,h}
  const blocks = [];
  const add = (model, x, z, yaw = 0, extra) => items.push({ model, x, z, yaw, ...extra });
  const solid = (x, z, w, d, h) => boxes.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, h });
  const building = (model, x, z, yaw = 0) => {
    const [w, d, h] = BUILDINGS[model];
    const turned = Math.abs(Math.sin(yaw)) > 0.5;
    add(model, x, z, yaw);
    solid(x, z, turned ? d : w, turned ? w : d, h);
  };
  const tree = (x, z, kind = 'tree') => { add(kind, x, z, rand() * 6.28); solid(x, z, 0.9, 0.9, 5); };
  const pick = (list) => list[Math.floor(rand() * list.length)];

  for (let j = 0; j < LINES - 1; j++) {
    for (let i = 0; i < LINES - 1; i++) {
      const { x, z } = blockCenter(i, j);
      if (i === RIVER_COL) { add('water', x, z); continue; }
      const key = `${i},${j}`;
      const kind = SPECIAL[key] || (PARKS.has(key) ? 'park' : MARKETS.has(key) ? 'market' : districtOf(i, j));
      blocks.push({ i, j, x, z, kind });
      const ground = kind === 'park' || kind === 'houses' || kind === 'home' ? 'block_grass' : kind === 'warehouse' || kind === 'garage' ? 'block_yard' : 'block_paved';
      add(ground, x, z);
      // front (-Z in Blender) is +Z here: yaw 0 faces south, PI faces north
      if (kind === 'houses' || kind === 'shops' || kind === 'tall') {
        const list = kind === 'houses' ? ['house_a', 'house_b', 'house_c', 'house_d'] : kind === 'shops' ? ['shop_a', 'shop_b', 'shop_c', 'house_d'] : ['tall_a', 'tall_b', 'shop_a'];
        for (const [dx, dz] of [[-6.8, -6.8], [6.8, -6.8], [-6.8, 6.8], [6.8, 6.8]]) {
          if (kind === 'houses' && rand() < 0.16) { tree(x + dx, z + dz, rand() < 0.5 ? 'tree' : 'pine'); continue; }
          building(pick(list), x + dx, z + dz, dz < 0 ? Math.PI : 0);
        }
      } else if (kind === 'warehouse') {
        building(pick(['warehouse_a', 'warehouse_b']), x, z - 7, Math.PI);
        building(pick(['warehouse_a', 'warehouse_b']), x, z + 7, 0);
        for (const dx of [-11.5, 11.5]) { add('crate', x + dx, z, rand()); solid(x + dx, z, 1.2, 1.2, 1.2); }
      } else if (kind === 'park') {
        add('fountain', x, z); solid(x, z, 5.6, 5.6, 1);
        for (let k = 0; k < 9; k++) {
          const a = (k / 9) * 6.28 + rand() * 0.4, r = 8 + rand() * 3;
          tree(x + Math.cos(a) * r, z + Math.sin(a) * r, rand() < 0.3 ? 'pine' : 'tree');
        }
        add('bench', x - 5, z, Math.PI / 2); add('bench', x + 5, z, -Math.PI / 2);
      } else if (kind === 'market') {
        for (let k = 0; k < 6; k++) {
          const sx = x - 8 + (k % 3) * 8, sz = z - 5 + Math.floor(k / 3) * 10;
          add(k % 2 ? 'stall_a' : 'stall_b', sx, sz, k < 3 ? Math.PI : 0); solid(sx, sz, 3, 1.6, 2.6);
        }
      } else {
        building(kind, x, z + 6, 0);
        if (kind === 'belltower') { add('bench', x - 8, z - 6); add('bench', x + 8, z - 6); tree(x - 9, z + 8); tree(x + 9, z + 8); }
        else { tree(x + 10, z - 9, 'pine'); building(pick(['house_a', 'house_c']), x - 6, z - 7, Math.PI); }
      }
      for (const [dx, dz, yaw] of [[-13, -4, -Math.PI / 2], [13, 4, Math.PI / 2], [4, -13, Math.PI], [-4, 13, 0]]) add('lamp', x + dx, z + dz, yaw);
    }
  }

  // roads
  for (let i = 0; i < LINES; i++) {
    for (let j = 0; j < LINES; j++) {
      add('cross', i * CELL, j * CELL);
      if (j < LINES - 1) add('road', i * CELL, j * CELL + 20);
      if (i < LINES - 1) {
        if (i !== RIVER_COL) add('road', i * CELL + 20, j * CELL, Math.PI / 2);
        else if (isBridgeRow(j)) add('bridge', i * CELL + 20, j * CELL);
      }
    }
  }
  // river banks: water is solid except under the bridges
  let z = -30;
  for (const j of [...BRIDGES, null]) {
    const end = j === null ? SIZE + 30 : j * CELL - HALF_ROAD;
    boxes.push({ x0: RIVER.x0, x1: RIVER.x1, z0: z, z1: end, h: 0.4, water: true });
    if (j !== null) z = j * CELL + HALF_ROAD;
  }

  // countryside ring and airfield
  for (let gx = -4; gx <= 12; gx++) {
    for (let gz = -4; gz <= 12; gz++) {
      const x = gx * CELL + 20, zz = gz * CELL + 20;
      const inCity = x > -6 && x < SIZE + 6 && zz > -6 && zz < SIZE + 6;
      if (inCity) continue;
      const river = gx === RIVER_COL;
      add(river ? 'water' : 'field', x, zz);
      const airfield = gx >= 9 && gx <= 12 && gz >= -1 && gz <= 9;
      if (river || airfield) continue;
      for (let k = 0; k < 3; k++) {
        if (rand() < 0.55) add(rand() < 0.5 ? 'pine' : 'tree', x - 16 + rand() * 32, zz - 16 + rand() * 32, rand() * 6, { scale: 0.9 + rand() * 0.7 });
      }
    }
  }
  const home = RUNWAYS.home;
  for (let k = 0; k < home.len / 40; k++) add('runway', home.x, home.z - home.len / 2 + 20 + k * 40, 0, { y: 0.03 });
  for (let x = SIZE + 6; x < 420; x += 28) add('road', x + 14, 160, Math.PI / 2, { y: 0.02 });
  building('aeroclub', 398, 138, 0);
  building('hangar', 398, 205, Math.PI / 2);
  building('hangar', 398, 232, Math.PI / 2);
  add('windsock', 428, 40);
  for (let x = 386; x <= 426; x += 8) { add('fence', x, 118); }

  // Colle Alto, across the northern hills
  const colle = RUNWAYS.colle;
  for (let k = 0; k < colle.len / 40; k++) add('runway', colle.x, colle.z - colle.len / 2 + 20 + k * 40, 0, { y: 0.03 });
  for (let gx = 2; gx <= 7; gx++) for (let gz = -25; gz <= -17; gz++) add('field', gx * CELL + 20, gz * CELL + 20);
  building('chapel', 160, -850, Math.PI / 2);
  building('house_c', 158, -825, Math.PI / 2);
  building('house_a', 158, -795, Math.PI / 2);
  building('house_b', 242, -835, -Math.PI / 2);
  building('house_c', 242, -800, -Math.PI / 2);
  add('windsock', 222, -720);
  for (let k = 0; k < 24; k++) tree(120 + rand() * 20 + (k % 2) * 150, -940 + rand() * 220, 'pine');

  // hills (visual and solid for the aircraft)
  const hills = [
    [-190, -240, 1.4], [20, -330, 1.8], [520, -300, 1.6], [330, -420, 1.2], [-260, 120, 1.3], [-200, 480, 1.5],
    [150, 600, 1.7], [520, 560, 1.4], [700, 200, 2], [680, -120, 1.3], [-80, -620, 1.5], [520, -720, 1.9],
    [-180, -900, 1.6], [430, -1000, 1.4], [60, -1040, 1.3]
  ].map(([x, zz, s]) => ({ x, z: zz, s, r: 58 * s, h: 30 * s }));
  for (const h of hills) add('hill', h.x, h.z, h.x % 3, { scale: h.s });

  return { items, boxes, blocks, hills };
}

export const CITY = build();

/* spatial hash for collisions */
const grid = new Map();
for (const b of CITY.boxes) {
  for (let i = Math.floor(b.x0 / CELL); i <= Math.floor(b.x1 / CELL); i++) {
    for (let j = Math.floor(b.z0 / CELL); j <= Math.floor(b.z1 / CELL); j++) {
      const k = `${i},${j}`;
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(b);
    }
  }
}
export const boxesNear = (x, z) => grid.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) || [];

/* Push a circle out of nearby solids. Returns {x, z, hit, nx, nz}. */
export function resolveCircle(x, z, r) {
  let hit = false, nx = 0, nz = 0;
  const seen = new Set();
  for (const [ox, oz] of [[-r, -r], [r, -r], [-r, r], [r, r]]) {
    for (const b of boxesNear(x + ox, z + oz)) {
      if (seen.has(b)) continue;
      seen.add(b);
      const cx = Math.max(b.x0, Math.min(x, b.x1)), cz = Math.max(b.z0, Math.min(z, b.z1));
      let dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz);
      if (d >= r) continue;
      if (d < 1e-6) {
        const outs = [[x - b.x0, -1, 0], [b.x1 - x, 1, 0], [z - b.z0, 0, -1], [b.z1 - z, 0, 1]].sort((a, c) => a[0] - c[0])[0];
        dx = outs[1]; dz = outs[2]; d = 1;
        x += dx * (outs[0] + r); z += dz * (outs[0] + r);
      } else {
        x += (dx / d) * (r - d); z += (dz / d) * (r - d);
      }
      hit = true; nx = dx / d; nz = dz / d;
    }
  }
  return { x, z, hit, nx, nz };
}

export function heightBlocked(x, y, z, r = 3) {
  for (const b of boxesNear(x, z)) {
    if (!b.water && y < b.h && x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r) return true;
  }
  return CITY.hills.some((h) => y < h.h * (1 - ((x - h.x) ** 2 + (z - h.z) ** 2) / (h.r * h.r)) - 2);
}

export const onRunway = (x, z) => Object.keys(RUNWAYS).find((k) => {
  const r = RUNWAYS[k];
  return Math.abs(x - r.x) < r.w / 2 + 2 && Math.abs(z - r.z) < r.len / 2 + 8;
}) || null;

/* ---- road graph: intersections, used by traffic, wardens and the autopilot ---- */
const nodeId = (i, j) => j * LINES + i;
export const NODES = [];
for (let j = 0; j < LINES; j++) for (let i = 0; i < LINES; i++) NODES.push({ i, j, x: i * CELL, z: j * CELL, links: [] });
const link = (a, b) => { NODES[a].links.push(b); NODES[b].links.push(a); };
for (let j = 0; j < LINES; j++) {
  for (let i = 0; i < LINES; i++) {
    if (j < LINES - 1) link(nodeId(i, j), nodeId(i, j + 1));
    if (i < LINES - 1 && (i !== RIVER_COL || isBridgeRow(j))) link(nodeId(i, j), nodeId(i + 1, j));
  }
}
const clampLine = (v) => Math.max(0, Math.min(LINES - 1, Math.round(v / CELL)));
export const nearestNode = (x, z) => nodeId(clampLine(x), clampLine(z));

export function path(from, to) {
  const prev = new Map([[from, -1]]);
  const queue = [from];
  while (queue.length) {
    const n = queue.shift();
    if (n === to) break;
    for (const m of NODES[n].links) if (!prev.has(m)) { prev.set(m, n); queue.push(m); }
  }
  const out = [];
  for (let n = to; n !== -1 && prev.has(n); n = prev.get(n)) out.unshift(n);
  return out;
}

/* Waypoints that lead from (x,z) to (tx,tz) along the streets. */
export function route(x, z, tx, tz) {
  const pts = [];
  const airfield = (px) => px > SIZE + 6;
  if (airfield(x) && airfield(tx)) return [{ x: tx, z: tz }];
  const a = airfield(x) ? { x: SIZE, z: 160 } : null;
  const b = airfield(tx) ? { x: SIZE, z: 160 } : null;
  if (a) pts.push({ x: SIZE + 20, z: 160 }, a);
  const sx = a ? a.x : x, sz = a ? a.z : z, ex = b ? b.x : tx, ez = b ? b.z : tz;
  const nodes = path(nearestNode(sx, sz), nearestNode(ex, ez));
  for (const n of nodes) pts.push({ x: NODES[n].x, z: NODES[n].z });
  if (b) pts.push({ x: SIZE + 20, z: 160 });
  // final leg: stay on the road line closest to the target before leaving it
  const last = pts[pts.length - 1];
  if (last && !b) {
    const onX = Math.abs(tx - Math.round(tx / CELL) * CELL), onZ = Math.abs(tz - Math.round(tz / CELL) * CELL);
    if (onZ <= onX) pts.push({ x: tx, z: Math.round(tz / CELL) * CELL });
    else pts.push({ x: Math.round(tx / CELL) * CELL, z: tz });
  }
  pts.push({ x: tx, z: tz });
  return pts;
}

/* sidewalk spot of a block: side 'n'|'s'|'e'|'w', offset along it */
export function curb(i, j, side, along = 0) {
  const { x, z } = blockCenter(i, j);
  const d = 15;
  if (side === 'n') return { x: x + along, z: z - d };
  if (side === 's') return { x: x + along, z: z + d };
  if (side === 'w') return { x: x - d, z: z + along };
  return { x: x + d, z: z + along };
}
