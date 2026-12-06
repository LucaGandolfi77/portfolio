/* Battlelands Royale - map layout shared by the game and the tests.
 * Each building is [x, z, width, depth, height]; the door side is chosen at random in game. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BattleMap = api;
})(typeof self !== 'undefined' ? self : this, function () {
  const WORLD_SIZE = 200;
  const BUILDINGS = [
    [-80, -80, 8, 6, 4],
    [-70, -75, 6, 5, 3],
    [-85, -70, 5, 5, 3],
    [-75, -45, 7, 6, 4],
    [-85, -40, 6, 5, 3],
    [-70, -35, 5, 5, 3],
    [-45, -80, 8, 7, 4],
    [-35, -75, 6, 5, 3],
    [-50, -45, 7, 6, 4],
    [-40, -40, 5, 5, 3],
    [40, -80, 10, 8, 5],
    [55, -75, 8, 6, 4],
    [70, -85, 6, 6, 3],
    [85, -75, 7, 5, 4],
    [45, -45, 9, 7, 5],
    [60, -40, 6, 6, 3],
    [75, -50, 8, 5, 4],
    [85, -35, 5, 5, 3],
    [-10, -10, 12, 10, 7],
    [10, -8, 8, 8, 6],
    [-8, 10, 10, 8, 6],
    [8, 12, 6, 6, 5],
    [-35, -10, 8, 6, 5],
    [-30, 5, 6, 5, 4],
    [35, -8, 7, 7, 5],
    [30, 8, 6, 5, 4],
    [-8, -35, 8, 6, 5],
    [8, -30, 6, 6, 4],
    [-10, 35, 7, 6, 5],
    [5, 40, 5, 5, 4],
    [-80, 40, 7, 6, 4],
    [-70, 45, 5, 5, 3],
    [-85, 50, 6, 6, 4],
    [-75, 70, 8, 6, 4],
    [-85, 80, 6, 5, 3],
    [-65, 75, 5, 5, 3],
    [-45, 45, 7, 7, 4],
    [-35, 50, 6, 5, 3],
    [-50, 75, 8, 6, 4],
    [-40, 85, 6, 6, 3],
    [40, 40, 9, 7, 5],
    [55, 45, 6, 6, 4],
    [70, 50, 7, 5, 4],
    [85, 40, 5, 5, 3],
    [45, 70, 8, 7, 5],
    [60, 75, 6, 6, 4],
    [75, 80, 7, 5, 4],
    [85, 85, 6, 6, 3],
    [50, 85, 5, 5, 3],
    [-50, -10, 5, 4, 3],
    [-50, 10, 5, 4, 3],
    [50, -10, 5, 4, 3],
    [50, 10, 5, 4, 3],
    [-10, -50, 4, 5, 3],
    [10, -50, 4, 5, 3],
    [-10, 50, 4, 5, 3],
    [10, 50, 4, 5, 3],
  ];
  const ROADS_H = [-60, -20, 20, 60];
  const ROADS_V = [-60, -20, 20, 60];

  function isOnRoad(x, z) {
    for (const r of ROADS_H) if (Math.abs(z - r) < 4) return true;
    for (const r of ROADS_V) if (Math.abs(x - r) < 4) return true;
    return false;
  }

  /** True when a circle of radius r around (x,z) would crowd a house (walls, doors, yard). */
  function nearBuilding(x, z, r, margin = 3) {
    for (const b of BUILDINGS) {
      if (Math.abs(x - b[0]) < b[2] / 2 + r + margin && Math.abs(z - b[1]) < b[3] / 2 + r + margin) return true;
    }
    return false;
  }

  const DOOR_DIR = [[0, -1], [0, 1], [-1, 0], [1, 0]];   // door side 0..3 -> outward direction

  /** Picks a door side whose doorstep is not jammed against a neighbouring house, at random among the good ones. */
  function pickDoorSide(index, rng) {
    const [x, z, w, d] = BUILDINGS[index];
    const good = [];
    let bestSide = 0, bestClear = -1;
    for (let side = 0; side < 4; side++) {
      const dx = DOOR_DIR[side][0], dz = DOOR_DIR[side][1];
      // walk out from the door and find the distance to the nearest other house
      let clear = 6;
      for (let s = 1.2; s <= 6; s += 0.4) {
        const px = x + dx * (w / 2 + s), pz = z + dz * (d / 2 + s);
        let hit = false;
        for (let j = 0; j < BUILDINGS.length; j++) {
          if (j === index) continue;
          const b = BUILDINGS[j];
          if (Math.abs(px - b[0]) < b[2] / 2 + 1.3 && Math.abs(pz - b[1]) < b[3] / 2 + 1.3) { hit = true; break; }
        }
        if (hit) { clear = s; break; }
      }
      if (clear >= 4) good.push(side);
      if (clear > bestClear) { bestClear = clear; bestSide = side; }
    }
    return good.length ? good[Math.floor(rng() * good.length)] : bestSide;
  }

  const TREE_R = 1.5;
  const rockRadius = (scale) => 1.5 * scale;

  /**
   * Trees and rocks that block movement. They never crowd a house, so doors and yards stay free.
   * rng: () => [0,1)   lowEnd: fewer objects for phones
   */
  function scenery(rng, lowEnd) {
    const trees = [], rocks = [];
    const tryTree = (x, z) => {
      if (isOnRoad(x, z) || nearBuilding(x, z, TREE_R)) return;
      for (const t of trees) if (Math.hypot(t.x - x, t.z - z) < 2.2) return;
      trees.push({ x, z, radius: TREE_R });
    };
    const n = (a, b) => (lowEnd ? a : b);
    for (let i = 0; i < n(15, 35); i++) tryTree(-90 + rng() * 180, -85 - rng() * 10);
    for (let i = 0; i < n(15, 35); i++) tryTree(-90 + rng() * 180, 85 + rng() * 10);
    for (let i = 0; i < n(12, 30); i++) tryTree(-85 - rng() * 10, -80 + rng() * 160);
    for (let i = 0; i < n(12, 30); i++) tryTree(85 + rng() * 10, -80 + rng() * 160);
    for (let i = 0; i < n(5, 12); i++) tryTree(70 + rng() * 20, -70 - rng() * 20);
    for (let i = 0; i < n(5, 12); i++) tryTree(70 + rng() * 20, 70 + rng() * 20);
    for (let i = 0; i < n(8, 20); i++) { const x = -50 + rng() * 100, z = -50 + rng() * 100; if (rng() > 0.3) tryTree(x, z); }
    for (let i = 0; i < n(15, 40); i++) {
      const a = rng() * Math.PI * 2, d = 15 + rng() * 55, scale = 0.5 + rng() * 1.5;
      const x = Math.cos(a) * d, z = Math.sin(a) * d, r = rockRadius(scale);
      if (nearBuilding(x, z, r)) continue;
      let ok = true;
      for (const t of trees) if (Math.hypot(t.x - x, t.z - z) < t.radius + r + 1.2) { ok = false; break; }
      for (const q of rocks) if (Math.hypot(q.x - x, q.z - z) < q.r + r + 1.2) { ok = false; break; }
      if (ok) rocks.push({ x, z, scale, r });
    }
    return { trees, rocks };
  }

  return { WORLD_SIZE, BUILDINGS, ROADS_H, ROADS_V, TREE_R, DOOR_DIR, pickDoorSide, isOnRoad, nearBuilding, rockRadius, scenery };
});
