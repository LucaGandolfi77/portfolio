/* Battlelands Royale - collision, navigation and enemy AI.
 *
 * Pure logic (no THREE, no DOM) so the game and the Node tests run the very same code.
 * Units are world units and seconds; the plane is X/Z. Entities are circles (radius 0.5).
 *
 *   world  = createWorld({ bound, walls, circles })  circle-vs-wall pushing, swept segments, line of sight
 *   nav    = createNav(world)                        0.5 u grid + A* with string pulling
 *   ai     = BattleLogic.ai                          enemy types, perception, cover, dodge, aim error
 *   stepBullet(world, b, dt, targets)                swept bullet: never tunnels through walls or targets
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BattleLogic = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const ENTITY_R = 0.5;
  const NAV_R = 0.55;          // agents keep this clearance from walls when planning
  const CELL = 8;              // spatial hash size
  const TAU = Math.PI * 2;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const angleDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
  const turnToward = (cur, target, maxStep) => { const d = angleDiff(cur, target); return Math.abs(d) <= maxStep ? target : cur + Math.sign(d) * maxStep; };

  /* ------------------------------------------------------------------ walls */

  /** Wall rectangles of one house; the door gap is left open. Same layout the meshes use. */
  function buildWalls(x, z, w, d, doorSide, doorWidth, wt) {
    const walls = [];
    const hw = doorWidth / 2;
    const row = (zc, gap) => {
      if (gap) {
        walls.push({ x1: x - w / 2, z1: zc - wt / 2, x2: x - hw, z2: zc + wt / 2 });
        walls.push({ x1: x + hw, z1: zc - wt / 2, x2: x + w / 2, z2: zc + wt / 2 });
      } else walls.push({ x1: x - w / 2, z1: zc - wt / 2, x2: x + w / 2, z2: zc + wt / 2 });
    };
    const col = (xc, gap) => {
      if (gap) {
        walls.push({ x1: xc - wt / 2, z1: z - d / 2, x2: xc + wt / 2, z2: z - hw });
        walls.push({ x1: xc - wt / 2, z1: z + hw, x2: xc + wt / 2, z2: z + d / 2 });
      } else walls.push({ x1: xc - wt / 2, z1: z - d / 2, x2: xc + wt / 2, z2: z + d / 2 });
    };
    row(z - d / 2, doorSide === 0);
    row(z + d / 2, doorSide === 1);
    col(x - w / 2, doorSide === 2);
    col(x + w / 2, doorSide === 3);
    return walls;
  }

  /* ------------------------------------------------------------------ world */

  function createWorld(opts) {
    const bound = opts.bound == null ? 98 : opts.bound;
    const rects = [];
    const circles = [];
    const cells = new Map();
    let stampId = 0;

    const key = (cx, cz) => (cx + 512) * 1024 + (cz + 512);
    function put(item, minX, minZ, maxX, maxZ) {
      const pad = 2.5;
      const x0 = Math.floor((minX - pad) / CELL), x1 = Math.floor((maxX + pad) / CELL);
      const z0 = Math.floor((minZ - pad) / CELL), z1 = Math.floor((maxZ + pad) / CELL);
      for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
        const k = key(cx, cz);
        let a = cells.get(k);
        if (!a) { a = []; cells.set(k, a); }
        a.push(item);
      }
    }

    const world = {
      bound, rects, circles,
      addRect(x1, z1, x2, z2, blocksBullets = true) {
        const r = { kind: 0, minX: Math.min(x1, x2), maxX: Math.max(x1, x2), minZ: Math.min(z1, z2), maxZ: Math.max(z1, z2), bullets: blocksBullets, stamp: 0 };
        rects.push(r);
        put(r, r.minX, r.minZ, r.maxX, r.maxZ);
        return r;
      },
      addCircle(x, z, r, bulletR = r * 0.5) {
        const c = { kind: 1, x, z, r, br: bulletR, stamp: 0 };
        circles.push(c);
        put(c, x - r, z - r, x + r, z + r);
        return c;
      },
      /** Is a circle at (x,z) of radius r touching any wall/tree/rock? */
      blocked(x, z, r) {
        const list = cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL)));
        if (!list) return false;
        for (const c of list) {
          if (c.kind === 0) {
            const dx = x - clamp(x, c.minX, c.maxX), dz = z - clamp(z, c.minZ, c.maxZ);
            if (dx * dx + dz * dz < r * r) return true;
          } else {
            const dx = x - c.x, dz = z - c.z, rr = c.r + r;
            if (dx * dx + dz * dz < rr * rr) return true;
          }
        }
        return false;
      },
      /** Push a circle out of everything it overlaps (and back inside the island). */
      resolve(x, z, r) {
        const lim = bound - r * 0.5;
        const dd = Math.hypot(x, z);
        if (dd > lim) { x *= lim / dd; z *= lim / dd; }
        const list = cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL)));
        if (!list) return { x, z };
        for (let pass = 0; pass < 6; pass++) {
          let moved = false;
          for (const c of list) {
            if (c.kind === 0) {
              const cx = clamp(x, c.minX, c.maxX), cz = clamp(z, c.minZ, c.maxZ);
              const dx = x - cx, dz = z - cz, d2 = dx * dx + dz * dz;
              if (d2 >= r * r) continue;
              moved = true;
              if (d2 > 1e-9) { const d = Math.sqrt(d2), k = (r - d) / d; x += dx * k; z += dz * k; } else {
                const l = x - c.minX, rr = c.maxX - x, t = z - c.minZ, b = c.maxZ - z, m = Math.min(l, rr, t, b);
                if (m === l) x = c.minX - r; else if (m === rr) x = c.maxX + r; else if (m === t) z = c.minZ - r; else z = c.maxZ + r;
              }
            } else {
              const dx = x - c.x, dz = z - c.z, rr = c.r + r, d2 = dx * dx + dz * dz;
              if (d2 >= rr * rr) continue;
              moved = true;
              if (d2 > 1e-9) { const d = Math.sqrt(d2), k = rr / d; x = c.x + dx * k; z = c.z + dz * k; } else x = c.x + rr;
            }
          }
          if (!moved) break;
        }
        return { x, z };
      },
      /** Move a circle by (dx,dz) in small sub-steps so thin walls can never be skipped. */
      move(x, z, dx, dz, r) {
        const len = Math.hypot(dx, dz);
        const n = Math.max(1, Math.ceil(len / 0.2));
        const sx = dx / n, sz = dz / n;
        let p = { x, z };
        for (let i = 0; i < n; i++) p = world.resolve(p.x + sx, p.z + sz, r);
        return p;
      },
      /** Calls fn for every collider whose cell the segment's bounding box touches (each once). */
      forEachNear(x0, z0, x1, z1, fn) {
        stampId++;
        const cx0 = Math.floor(Math.min(x0, x1) / CELL), cx1 = Math.floor(Math.max(x0, x1) / CELL);
        const cz0 = Math.floor(Math.min(z0, z1) / CELL), cz1 = Math.floor(Math.max(z0, z1) / CELL);
        for (let cx = cx0; cx <= cx1; cx++) for (let cz = cz0; cz <= cz1; cz++) {
          const list = cells.get(key(cx, cz));
          if (!list) continue;
          for (const c of list) { if (c.stamp === stampId) continue; c.stamp = stampId; fn(c); }
        }
      },
      /** Earliest hit (t in 0..1) of a segment against bullet-blocking colliders, or -1. pad = bullet radius. */
      segmentHit(x0, z0, x1, z1, pad = 0) {
        let best = Infinity;
        const dx = x1 - x0, dz = z1 - z0;
        world.forEachNear(x0, z0, x1, z1, (c) => {
          let t;
          if (c.kind === 0) {
            if (!c.bullets) return;
            t = segRect(x0, z0, dx, dz, c.minX - pad, c.minZ - pad, c.maxX + pad, c.maxZ + pad);
          } else t = segCircle(x0, z0, dx, dz, c.x, c.z, c.br + pad);
          if (t >= 0 && t < best) best = t;
        });
        return best === Infinity ? -1 : best;
      },
      /** Could a body of radius r walk the straight line without touching anything? */
      segmentClear(x0, z0, x1, z1, r) {
        let ok = true;
        const dx = x1 - x0, dz = z1 - z0;
        world.forEachNear(x0 - r, z0 - r, x1 + r, z1 + r, (c) => {
          if (!ok) return;
          const t = c.kind === 0 ? segRect(x0, z0, dx, dz, c.minX - r, c.minZ - r, c.maxX + r, c.maxZ + r)
            : segCircle(x0, z0, dx, dz, c.x, c.z, c.r + r);
          if (t >= 0) ok = false;
        });
        return ok && Math.hypot(x1, z1) < bound + 0.01;
      },
      lineOfSight(x0, z0, x1, z1) { return world.segmentHit(x0, z0, x1, z1, 0) < 0; },
    };

    for (const w of opts.walls || []) world.addRect(w.x1, w.z1, w.x2, w.z2, true);
    for (const c of opts.circles || []) world.addCircle(c.x, c.z, c.r, c.br == null ? c.r * 0.5 : c.br);
    return world;
  }

  /** Segment (origin, delta) vs axis-aligned box; entry time in 0..1, 0 if it starts inside, -1 for none. */
  function segRect(ox, oz, dx, dz, minX, minZ, maxX, maxZ) {
    let t0 = 0, t1 = 1;
    if (Math.abs(dx) < 1e-12) { if (ox < minX || ox > maxX) return -1; } else {
      let a = (minX - ox) / dx, b = (maxX - ox) / dx;
      if (a > b) { const s = a; a = b; b = s; }
      if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) return -1;
    }
    if (Math.abs(dz) < 1e-12) { if (oz < minZ || oz > maxZ) return -1; } else {
      let a = (minZ - oz) / dz, b = (maxZ - oz) / dz;
      if (a > b) { const s = a; a = b; b = s; }
      if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) return -1;
    }
    return t0;
  }

  /** Segment vs circle; entry time in 0..1, 0 if it starts inside, -1 for none. */
  function segCircle(ox, oz, dx, dz, cx, cz, r) {
    const fx = ox - cx, fz = oz - cz;
    const c = fx * fx + fz * fz - r * r;
    if (c <= 0) return 0;
    const a = dx * dx + dz * dz;
    if (a < 1e-12) return -1;
    const b = fx * dx + fz * dz;
    const disc = b * b - a * c;
    if (disc < 0) return -1;
    const t = (-b - Math.sqrt(disc)) / a;
    return t >= 0 && t <= 1 ? t : -1;
  }

  /* ---------------------------------------------------------------- bullets */

  /**
   * Advances one bullet by dt with a swept test, so a fast bullet cannot skip a wall or a body.
   * b: { x, z, vx, vz, life, radius, owner }  targets: [{ x, z, r, ref }]
   * Returns { type: 'fly' | 'wall' | 'target' | 'expire', x, z, target }.
   */
  function stepBullet(world, b, dt, targets) {
    const nx = b.x + b.vx * dt, nz = b.z + b.vz * dt;
    const pad = b.radius == null ? 0.12 : b.radius;
    let tBest = world.segmentHit(b.x, b.z, nx, nz, pad);
    let type = tBest >= 0 ? 'wall' : null;
    let hit = null;
    const dx = nx - b.x, dz = nz - b.z;
    for (const t of targets) {
      if (t.ref === b.owner) continue;
      const tt = segCircle(b.x, b.z, dx, dz, t.x, t.z, t.r + pad);
      if (tt >= 0 && (tBest < 0 || tt < tBest)) { tBest = tt; type = 'target'; hit = t; }
    }
    b.life -= dt;
    if (type) {
      b.x += dx * tBest; b.z += dz * tBest;
      return { type, x: b.x, z: b.z, target: hit };
    }
    b.x = nx; b.z = nz;
    if (b.life <= 0 || Math.hypot(b.x, b.z) > (world.bound + 4)) return { type: 'expire', x: b.x, z: b.z, target: null };
    return { type: 'fly', x: b.x, z: b.z, target: null };
  }

  /* -------------------------------------------------------------------- nav */

  function createNav(world, cell = 0.5, radius = NAV_R) {
    const half = Math.ceil((world.bound + 3) / cell);
    const N = half * 2;
    const blocked = new Uint8Array(N * N);
    const toCell = (v) => clamp(Math.floor(v / cell) + half, 0, N - 1);
    const center = (i) => (i - half + 0.5) * cell;
    const idx = (cx, cz) => cz * N + cx;

    for (let cz = 0; cz < N; cz++) for (let cx = 0; cx < N; cx++) {
      const x = center(cx), z = center(cz);
      if (Math.hypot(x, z) > world.bound - 0.5) blocked[idx(cx, cz)] = 1;
    }
    const mark = (minX, minZ, maxX, maxZ, test) => {
      const c0 = toCell(minX - radius), c1 = toCell(maxX + radius), z0 = toCell(minZ - radius), z1 = toCell(maxZ + radius);
      for (let cz = z0; cz <= z1; cz++) for (let cx = c0; cx <= c1; cx++) if (test(center(cx), center(cz))) blocked[idx(cx, cz)] = 1;
    };
    for (const r of world.rects) mark(r.minX, r.minZ, r.maxX, r.maxZ, (x, z) => {
      const dx = x - clamp(x, r.minX, r.maxX), dz = z - clamp(z, r.minZ, r.maxZ);
      return dx * dx + dz * dz < radius * radius;
    });
    for (const c of world.circles) mark(c.x - c.r, c.z - c.r, c.x + c.r, c.z + c.r, (x, z) => Math.hypot(x - c.x, z - c.z) < c.r + radius);

    const gScore = new Float32Array(N * N);
    const parent = new Int32Array(N * N);
    const seen = new Int32Array(N * N);
    const closed = new Int32Array(N * N);
    let run = 0;

    const nav = {
      cell, radius, N,
      isFree(x, z) { return !blocked[idx(toCell(x), toCell(z))]; },
      /** Nearest walkable cell centre to (x,z), searched in growing rings. */
      nearestFree(x, z, maxRing = 12) {
        const cx = toCell(x), cz = toCell(z);
        if (!blocked[idx(cx, cz)]) return { x: center(cx), z: center(cz), cx, cz };
        for (let ring = 1; ring <= maxRing; ring++) {
          let best = null, bd = Infinity;
          for (let dz = -ring; dz <= ring; dz++) for (let dx = -ring; dx <= ring; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dz)) !== ring) continue;
            const ax = cx + dx, az = cz + dz;
            if (ax < 0 || az < 0 || ax >= N || az >= N || blocked[idx(ax, az)]) continue;
            const d = Math.hypot(center(ax) - x, center(az) - z);
            if (d < bd) { bd = d; best = { x: center(ax), z: center(az), cx: ax, cz: az }; }
          }
          if (best) return best;
        }
        return null;
      },
      /** A* path as a list of waypoints ({x,z}) after string pulling, or null. */
      findPath(sx, sz, tx, tz, maxNodes = 14000) {
        const s = nav.nearestFree(sx, sz), t = nav.nearestFree(tx, tz);
        if (!s || !t) return null;
        run++;
        const start = idx(s.cx, s.cz), goal = idx(t.cx, t.cz);
        const heap = [];       // [f, node] pairs flattened in two arrays
        const hf = [], hn = [];
        const push = (f, n) => {
          let i = hf.length; hf.push(f); hn.push(n);
          while (i > 0) { const p = (i - 1) >> 1; if (hf[p] <= f) break; hf[i] = hf[p]; hn[i] = hn[p]; i = p; }
          hf[i] = f; hn[i] = n;
        };
        const pop = () => {
          const n0 = hn[0], lf = hf.pop(), ln = hn.pop();
          const len = hf.length;
          if (len) {
            let i = 0;
            for (;;) {
              let c = i * 2 + 1; if (c >= len) break;
              if (c + 1 < len && hf[c + 1] < hf[c]) c++;
              if (hf[c] >= lf) break;
              hf[i] = hf[c]; hn[i] = hn[c]; i = c;
            }
            hf[i] = lf; hn[i] = ln;
          }
          return n0;
        };
        const h = (n) => {
          const dx = Math.abs((n % N) - t.cx), dz = Math.abs(((n / N) | 0) - t.cz);
          return (Math.max(dx, dz) + 0.4142 * Math.min(dx, dz)) * 1.15;
        };
        seen[start] = run; gScore[start] = 0; parent[start] = -1;
        push(h(start), start);
        let expanded = 0, found = false;
        while (hf.length) {
          const n = pop();
          if (closed[n] === run) continue;
          closed[n] = run;
          if (n === goal) { found = true; break; }
          if (++expanded > maxNodes) break;
          const cx = n % N, cz = (n / N) | 0;
          for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
            if (!dx && !dz) continue;
            const ax = cx + dx, az = cz + dz;
            if (ax < 0 || az < 0 || ax >= N || az >= N) continue;
            const m = idx(ax, az);
            if (blocked[m] || closed[m] === run) continue;
            if (dx && dz && (blocked[idx(cx + dx, cz)] || blocked[idx(cx, cz + dz)])) continue;   // no corner cutting
            const g = gScore[n] + (dx && dz ? 1.4142 : 1);
            if (seen[m] !== run || g < gScore[m]) { seen[m] = run; gScore[m] = g; parent[m] = n; push(g + h(m), m); }
          }
        }
        if (!found) return null;
        const raw = [];
        for (let n = goal; n !== -1; n = parent[n]) raw.push({ x: center(n % N), z: center((n / N) | 0) });
        raw.reverse();
        raw[raw.length - 1] = { x: t.x, z: t.z };
        // string pulling: skip ahead to the farthest waypoint that can be walked straight
        const out = [];
        let a = { x: sx, z: sz }, i = 0;
        while (i < raw.length) {
          let j = raw.length - 1;
          while (j > i && !world.segmentClear(a.x, a.z, raw[j].x, raw[j].z, ENTITY_R)) j--;
          out.push(raw[j]); a = raw[j]; i = j + 1;
        }
        return out;
      },
    };
    return nav;
  }

  /* ------------------------------------------------------------------- AI */

  /** Enemy archetypes. Speeds are the old per-frame speeds, so one frame at 60 fps = speed * 60 u/s. */
  const ENEMY_TYPES = {
    rusher: {
      label: 'Assalitore', hp: 55, speedMul: 1.25, prefMin: 2.0, prefMax: 6, aimError: 0.14, moveError: 1.0, settle: 0.4,
      react: [0.15, 0.35], dodge: 0.2, coverAt: 0.15, strafe: 0.6, vision: 32, memory: 7, burst: [5, 8], burstPause: 0.3,
      prefs: ['shotgunLegendary', 'shotgun', 'doubleShotgun', 'smgLegendary', 'smg'],
    },
    gunner: {
      label: 'Tiratore', hp: 50, speedMul: 1.0, prefMin: 7, prefMax: 13, aimError: 0.07, moveError: 1.7, settle: 0.9,
      react: [0.3, 0.6], dodge: 0.45, coverAt: 0.5, strafe: 1, vision: 36, memory: 6, burst: [3, 6], burstPause: 0.7,
      prefs: ['assaultRifleLegendary', 'assaultRifle', 'scar', 'peacemakerLegendary', 'peacemaker', 'smg'],
    },
    sniper: {
      label: 'Cecchino', hp: 40, speedMul: 0.85, prefMin: 14, prefMax: 22, aimError: 0.022, moveError: 5, settle: 1.2,
      react: [0.6, 1.0], dodge: 0.15, coverAt: 0.7, strafe: 0, vision: 52, memory: 9, burst: [1, 2], burstPause: 0.9,
      prefs: ['kar99Legendary', 'kar99', 'sniper', 'scar', 'peacemakerLegendary'],
    },
  };
  const TYPE_KEYS = Object.keys(ENEMY_TYPES);

  function pickType(rng) {
    const r = rng();
    return r < 0.3 ? 'rusher' : r < 0.75 ? 'gunner' : 'sniper';
  }

  function createEnemy(typeKey, x, z, rng) {
    const T = ENEMY_TYPES[typeKey];
    const base = 0.08 + rng() * 0.04;
    return {
      type: typeKey, x, z, r: ENTITY_R,
      hp: T.hp, maxHp: T.hp,
      speed: base * T.speedMul,
      angle: rng() * TAU, vx: 0, vz: 0,
      weaponKey: 'fists', ammo: Infinity,
      shootCooldown: 0, stun: 0, knock: { x: 0, z: 0 },
      state: 'wander', aiming: false,
      brain: {
        target: null, seenT: 0, reactT: 0, lastSeen: null, lastSeenAt: -99,
        path: null, pathIdx: 0, goal: null, repathT: rng() * 0.5, retargetT: rng() * 0.5,
        wanderT: rng() * 2, strafeDir: rng() < 0.5 ? -1 : 1, strafeT: 0, dodgeT: 0, dodgeCd: 0, dodgeDir: { x: 0, z: 0 },
        coverT: 0, holdT: 0, cover: null, coverAt: -99, burstLeft: 0, pause: 0,
        blockedT: 0, escapeT: 0, escapeDir: 1, stuckEvents: 0, prevX: x, prevZ: z, lootTarget: null, idleT: 0,
      },
    };
  }

  /** Effective firing distance for AI decisions (bullets fly further than `range`, but aim gets poor). */
  const effRange = (w) => (w ? w.range * 1.25 : 4);

  /**
   * ctx: { world, nav, rng, time, player:{x,z,vx,vz,hp}, enemies, bullets, pickups, zone:{currentX,currentZ,currentRadius},
   *        weapons, shoot(e, angle), collect(e, pickup), pathBudget }
   */
  function updateEnemy(e, dt, ctx) {
    const { world, nav, rng, weapons } = ctx;
    const T = ENEMY_TYPES[e.type];
    const B = e.brain;
    const W = weapons[e.weaponKey];
    const ups = e.speed * 60;

    // --- timers
    B.repathT -= dt; B.retargetT -= dt; B.dodgeCd -= dt; B.dodgeT -= dt; B.coverT -= dt; B.holdT -= dt;
    B.strafeT -= dt; B.pause -= dt; B.escapeT -= dt; B.reactT -= dt; B.idleT -= dt;
    if (e.shootCooldown > 0) e.shootCooldown -= dt;
    if (e.stun > 0) e.stun -= dt;

    // out of ammo -> bare hands, go look for something new
    if (e.ammo <= 0 && e.weaponKey !== 'fists') { e.weaponKey = 'fists'; e.ammo = Infinity; B.lootTarget = null; }

    // --- knockback from hits (decays; moved through the collision code so it can't push into walls)
    if (Math.abs(e.knock.x) + Math.abs(e.knock.z) > 0.01) {
      const p = world.move(e.x, e.z, e.knock.x * dt, e.knock.z * dt, e.r);
      e.x = p.x; e.z = p.z;
      const k = Math.exp(-dt * 9); e.knock.x *= k; e.knock.z *= k;
    }

    // --- perception (staggered): choose a visible target, remember where it was
    if (B.retargetT <= 0) {
      B.retargetT = 0.3 + rng() * 0.2;
      const range = T.vision;
      let best = null, bestScore = Infinity;
      const consider = (t, isPlayer) => {
        const d = Math.hypot(t.x - e.x, t.z - e.z);
        if (d > range) return;
        const score = d + (isPlayer ? 0 : 7) - (B.target === t ? 6 : 0);
        if (score >= bestScore) return;
        if (!world.lineOfSight(e.x, e.z, t.x, t.z)) return;
        best = t; bestScore = score;
      };
      if (ctx.player.hp > 0) consider(ctx.player, true);
      for (const o of ctx.enemies) if (o !== e && o.hp > 0) consider(o, false);
      if (best !== B.target) { B.reactT = T.react[0] + rng() * (T.react[1] - T.react[0]); B.seenT = 0; }
      B.target = best;
    } else if (B.target && B.target.hp <= 0) B.target = null;
    let target = B.target;
    let dist = 0, hasLos = false;
    if (target) {
      dist = Math.hypot(target.x - e.x, target.z - e.z);
      hasLos = dist < T.vision + 4 && world.lineOfSight(e.x, e.z, target.x, target.z);
      if (hasLos) { B.seenT += dt; B.lastSeen = { x: target.x, z: target.z }; B.lastSeenAt = ctx.time; } else { target = null; B.target = null; B.seenT = 0; }
    }

    // --- decide state
    const zoneD = Math.hypot(e.x - ctx.zone.currentX, e.z - ctx.zone.currentZ);
    const outsideZone = zoneD > ctx.zone.currentRadius - 3;
    const hasGun = e.weaponKey !== 'fists';
    const hpFrac = e.hp / e.maxHp;
    let state;
    if (e.stun > 0.12) state = 'stagger';
    else if (outsideZone) state = 'zone';
    else if (!hasGun) state = 'loot';
    else if (target && (hpFrac < T.coverAt || (e.type === 'sniper' && dist < 9 && B.coverT < -3))) state = 'cover';
    else if (target) state = 'engage';
    else if (B.holdT > 0 && B.cover) state = 'cover';
    else if (B.lastSeen && ctx.time - B.lastSeenAt < T.memory) state = 'search';
    else if (hpFrac < 0.6 && nearestPickup(e, ctx, ['health', 'shield'], 28)) state = 'heal';
    else state = 'wander';
    e.state = state;

    // --- movement intent
    let moveX = 0, moveZ = 0, speedMul = 1, wantMove = false, face = null;
    const toward = (gx, gz, mul, arriveR) => {
      const r = followGoal(e, gx, gz, ctx, arriveR);
      if (r.arrived) return true;
      moveX = r.dx; moveZ = r.dz; speedMul = mul; wantMove = true;
      return false;
    };

    // dodge: sidestep bullets that will pass close
    if (B.dodgeT <= 0 && B.dodgeCd <= 0 && state !== 'stagger') {
      for (const b of ctx.bullets) {
        if (b.owner === e) continue;
        const sp = Math.hypot(b.vx, b.vz); if (sp < 1) continue;
        const rx = e.x - b.x, rz = e.z - b.z;
        const along = (rx * b.vx + rz * b.vz) / sp;
        if (along < 1 || along > 11) continue;
        const cross = (rx * b.vz - rz * b.vx) / sp;
        if (Math.abs(cross) > 1.3 || along / sp > 0.75) continue;
        B.dodgeCd = 1.1;
        if (rng() < T.dodge) {
          const s = cross >= 0 ? -1 : 1;
          B.dodgeDir = { x: (b.vz / sp) * s * -1, z: (-b.vx / sp) * s * -1 };
          B.dodgeT = 0.28;
        }
        break;
      }
    }

    switch (state) {
      case 'stagger': break;
      case 'zone': {
        const ang = Math.atan2(e.x - ctx.zone.currentX, e.z - ctx.zone.currentZ);
        const tr = Math.max(2, ctx.zone.currentRadius * 0.5);
        toward(ctx.zone.currentX + Math.sin(ang) * tr, ctx.zone.currentZ + Math.cos(ang) * tr, 1.15, 1.5);
        break;
      }
      case 'loot': {
        let p = B.lootTarget;
        if (!p || ctx.pickups.indexOf(p) < 0) {
          p = B.lootTarget = pickWeapon(e, ctx, T);
        }
        if (p) {
          if (Math.hypot(p.x - e.x, p.z - e.z) < 1.4) { ctx.collect(e, p); B.lootTarget = null; B.path = null; } else {
            toward(p.x, p.z, 1.2, 0.6);
            if (B.pathFail) { (B.skip || (B.skip = [])).push(p); B.lootTarget = null; }
          }
        } else wander(e, ctx, toward, T);
        break;
      }
      case 'heal': {
        const p = nearestPickup(e, ctx, ['health', 'shield'], 28);
        if (p) { if (Math.hypot(p.x - e.x, p.z - e.z) < 1.4) ctx.collect(e, p); else toward(p.x, p.z, 1.1, 0.6); }
        break;
      }
      case 'cover': {
        const threat = target || B.lastSeen || ctx.player;
        if (!B.cover || ctx.time - B.coverAt > 4) { B.cover = findCover(e, threat, ctx); B.coverAt = ctx.time; B.holdT = 1.2 + rng() * 1.6 + (hpFrac < 0.3 ? 2 : 0); }
        if (B.cover) {
          const arrived = toward(B.cover.x, B.cover.z, 1.2, 0.5);
          if (arrived && B.holdT <= 0) { B.cover = null; B.coverT = -4; }
        } else { B.cover = null; state = e.state = 'engage'; }
        break;
      }
      case 'search': {
        if (toward(B.lastSeen.x, B.lastSeen.z, 1.0, 1.2)) { B.lastSeen = null; B.idleT = 0.8; B.path = null; }
        break;
      }
      case 'wander': wander(e, ctx, toward, T); break;
      default: break;
    }

    if (state === 'engage' || (state === 'zone' && target)) {
      face = Math.atan2(target.x - e.x, target.z - e.z);
    }
    if (state === 'engage') {
      const eff = effRange(W);
      const pMax = Math.min(T.prefMax, eff * 0.8);
      const pMin = Math.min(T.prefMin, Math.max(1.5, pMax - 2));
      const ax = (target.x - e.x) / (dist || 1), az = (target.z - e.z) / (dist || 1);
      if (dist > pMax) { toward(target.x, target.z, 1, pMax * 0.9); }
      else if (dist < pMin) { moveX = -ax; moveZ = -az; wantMove = true; speedMul = 0.9; B.path = null; }
      else if (T.strafe > 0 && rng() < T.strafe + 0.01) {
        if (B.strafeT <= 0) { B.strafeDir = -B.strafeDir; B.strafeT = 0.8 + rng() * 1.6; }
        moveX = -az * B.strafeDir; moveZ = ax * B.strafeDir; wantMove = true; speedMul = 0.55;
        if (!world.segmentClear(e.x, e.z, e.x + moveX * 1.6, e.z + moveZ * 1.6, e.r)) { B.strafeDir = -B.strafeDir; B.strafeT = 1.0; }
      }
    }

    // dodge overrides movement briefly
    if (B.dodgeT > 0) { moveX = B.dodgeDir.x; moveZ = B.dodgeDir.z; wantMove = true; speedMul = 1.7; }
    // stuck escape: slide sideways for a moment
    if (B.escapeT > 0 && wantMove) {
      const l = Math.hypot(moveX, moveZ) || 1;
      const nx = (-moveZ / l) * B.escapeDir, nz = (moveX / l) * B.escapeDir;
      moveX = nx; moveZ = nz;
    }

    // --- execute movement (stagger and idle pauses stand still)
    if (state === 'stagger' || (B.idleT > 0 && (state === 'wander' || state === 'search'))) { wantMove = false; moveX = moveZ = 0; }
    let mvx = 0, mvz = 0;
    if (wantMove) {
      const l = Math.hypot(moveX, moveZ) || 1;
      let dx = moveX / l, dz = moveZ / l;
      // gentle separation so enemies don't stack on each other
      for (const o of ctx.enemies) {
        if (o === e) continue;
        const sx = e.x - o.x, sz = e.z - o.z, sd = Math.hypot(sx, sz);
        if (sd < 1.5 && sd > 1e-4) { dx += (sx / sd) * (1.5 - sd) * 0.6; dz += (sz / sd) * (1.5 - sd) * 0.6; }
      }
      const dl = Math.hypot(dx, dz) || 1;
      const slow = e.stun > 0 ? 0.35 : 1;
      const step = ups * speedMul * slow * dt;
      const p = world.move(e.x, e.z, (dx / dl) * step, (dz / dl) * step, e.r);
      mvx = (p.x - e.x) / dt; mvz = (p.z - e.z) / dt;
      e.x = p.x; e.z = p.z;
      // stuck detection: wanted to move but barely did
      if (Math.hypot(mvx, mvz) < ups * speedMul * slow * 0.3) {
        B.blockedT += dt;
        if (B.blockedT > 0.5 && B.escapeT <= 0) { B.escapeT = 0.35; B.escapeDir = rng() < 0.5 ? -1 : 1; B.path = null; B.repathT = 0; }
        if (B.blockedT > 2.0) { B.blockedT = 0; B.stuckEvents++; B.goal = null; B.path = null; B.lootTarget = null; B.wanderGoal = null; B.cover = null; }
      } else B.blockedT = Math.max(0, B.blockedT - dt * 2);
    } else B.blockedT = Math.max(0, B.blockedT - dt);
    e.vx = mvx; e.vz = mvz;
    // keep clear of the player and other bodies after moving (soft push, still wall-safe)
    pushApart(e, ctx);

    // --- facing: aim at the target when engaged, otherwise look where we walk
    const moving = Math.hypot(mvx, mvz) > 0.5;
    if (face == null && moving) face = Math.atan2(mvx, mvz);
    if (face != null) e.angle = turnToward(e.angle, face, (state === 'engage' ? 9 : 7) * dt);
    e.moving = moving;

    // --- shooting
    e.aiming = false;
    if (target && hasLos && hasGun && e.ammo > 0) {
      e.aiming = state === 'engage' || state === 'cover' || state === 'zone';
      const eff = effRange(W);
      const aimAng = Math.atan2(target.x - e.x + (target.vx || 0) * leadTime(W, dist) * 0.5 * (e.type === 'rusher' ? 0 : 1),
        target.z - e.z + (target.vz || 0) * leadTime(W, dist) * 0.5 * (e.type === 'rusher' ? 0 : 1));
      const off = Math.abs(angleDiff(e.angle, aimAng));
      const settledOk = e.type !== 'sniper' || (Math.hypot(mvx, mvz) < 0.4 && B.seenT > 0.35);
      if (B.reactT <= 0 && e.stun <= 0 && e.shootCooldown <= 0 && B.pause <= 0 && dist <= eff && off < 0.14 && settledOk && state !== 'cover') {
        const settle = 1.6 - Math.min(1, B.seenT / T.settle) * 1.0;
        const err = T.aimError * (1 + dist * 0.04) * settle * (moving ? T.moveError : 1);
        const jitter = (rng() + rng() - 1) * err;
        ctx.shoot(e, aimAng + jitter, e.weaponKey);
        if (e.ammo !== Infinity) e.ammo--;
        e.shootCooldown = W.fireRate / 1000 * (1 + rng() * 0.3);
        if (B.burstLeft <= 0) B.burstLeft = Math.round(T.burst[0] + rng() * (T.burst[1] - T.burst[0]));
        if (--B.burstLeft <= 0) B.pause = T.burstPause * (0.7 + rng() * 0.8);
        e.firedAt = ctx.time;
      }
    }
    if (B.pathFail) { B.pathFail = false; B.wanderGoal = null; B.cover = null; B.lastSeen = state === 'search' ? null : B.lastSeen; }
    B.prevX = e.x; B.prevZ = e.z;
  }

  const leadTime = (w, dist) => (w ? dist / Math.max(1, (w.bulletSpeed || 0.8) * 60) : 0);

  function pushApart(e, ctx) {
    const p = ctx.player;
    const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz);
    if (d < 1.0 && d > 1e-4 && p.hp > 0) {
      const k = (1.0 - d) * 0.5;
      const q = ctx.world.move(e.x, e.z, (dx / d) * k, (dz / d) * k, e.r);
      e.x = q.x; e.z = q.z;
    }
  }

  function nearestPickup(e, ctx, types, maxD) {
    let best = null, bd = maxD;
    for (const p of ctx.pickups) {
      if (types.indexOf(p.type) < 0) continue;
      const d = Math.hypot(p.x - e.x, p.z - e.z);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  function pickWeapon(e, ctx, T) {
    let best = null, bs = Infinity;
    for (const p of ctx.pickups) {
      if (p.type !== 'weapon') continue;
      const d = Math.hypot(p.x - e.x, p.z - e.z);
      if (e.brain.skip && e.brain.skip.indexOf(p) >= 0) continue;
      const pref = T.prefs.indexOf(p.weaponKey) >= 0 ? 14 : 0;
      const score = d - pref;
      if (score < bs) { bs = score; best = p; }
    }
    return best;
  }

  /** Walk toward (gx,gz): straight when the way is clear, otherwise along an A* path. */
  function followGoal(e, gx, gz, ctx, arriveR) {
    const B = e.brain, { world, nav } = ctx;
    const dToGoal = Math.hypot(gx - e.x, gz - e.z);
    if (dToGoal < arriveR) return { arrived: true };
    if (dToGoal < 14 && world.segmentClear(e.x, e.z, gx, gz, e.r + 0.05)) { B.path = null; return { dx: gx - e.x, dz: gz - e.z }; }
    const moved = !B.goal || Math.hypot(B.goal.x - gx, B.goal.z - gz) > 2.5;
    if (!B.path || moved || B.repathT <= 0) {
      if (ctx.pathBudget > 0 || !B.path) {
        ctx.pathBudget--;
        B.path = nav.findPath(e.x, e.z, gx, gz);
        B.pathIdx = 0; B.goal = { x: gx, z: gz }; B.repathT = 0.9 + ctx.rng() * 0.6;
        if (!B.path) { B.goal = null; B.pathFail = true; return { dx: gx - e.x, dz: gz - e.z }; }
      }
    }
    if (B.path) {
      while (B.pathIdx < B.path.length - 1 && Math.hypot(B.path[B.pathIdx].x - e.x, B.path[B.pathIdx].z - e.z) < 0.7) B.pathIdx++;
      // shortcut: skip waypoints that are visible straight away
      const w = B.path[B.pathIdx];
      if (w) {
        if (B.pathIdx === B.path.length - 1 && Math.hypot(w.x - e.x, w.z - e.z) < arriveR) return { arrived: true };
        return { dx: w.x - e.x, dz: w.z - e.z };
      }
    }
    return { dx: gx - e.x, dz: gz - e.z };
  }

  function wander(e, ctx, toward, T) {
    const B = e.brain, { rng, nav } = ctx;
    if (!B.wanderGoal) {
      for (let i = 0; i < 8; i++) {
        const a = rng() * TAU, d = 12 + rng() * 38;
        const gx = e.x + Math.sin(a) * d, gz = e.z + Math.cos(a) * d;
        if (Math.hypot(gx - ctx.zone.currentX, gz - ctx.zone.currentZ) > ctx.zone.currentRadius - 8) continue;
        if (!nav.isFree(gx, gz)) continue;
        B.wanderGoal = { x: gx, z: gz }; break;
      }
      if (!B.wanderGoal) { B.idleT = 0.5; return; }
    }
    if (toward(B.wanderGoal.x, B.wanderGoal.z, 0.6, 1.0)) { B.wanderGoal = null; B.idleT = 0.6 + rng() * 1.8; B.path = null; }
  }

  /** Find a spot behind a tree, rock or house corner that the threat cannot see. */
  function findCover(e, threat, ctx) {
    const { world, nav } = ctx;
    let best = null, bs = Infinity;
    const R = 22;
    world.forEachNear(e.x - R, e.z - R, e.x + R, e.z + R, (c) => {
      const cx = c.kind === 0 ? (c.minX + c.maxX) / 2 : c.x, cz = c.kind === 0 ? (c.minZ + c.maxZ) / 2 : c.z;
      const rad = c.kind === 0 ? Math.hypot(c.maxX - c.minX, c.maxZ - c.minZ) / 2 : c.r;
      if (Math.hypot(cx - e.x, cz - e.z) > R) return;
      const ax = cx - threat.x, az = cz - threat.z, al = Math.hypot(ax, az) || 1;
      const px = cx + (ax / al) * (rad + 1.1), pz = cz + (az / al) * (rad + 1.1);
      if (!nav.isFree(px, pz)) return;
      if (world.lineOfSight(threat.x, threat.z, px, pz)) return;
      const d = Math.hypot(px - e.x, pz - e.z) + ctx.rng() * 3;
      if (d < bs) { bs = d; best = { x: px, z: pz }; }
    });
    return best;
  }

  /** Called when an enemy takes a hit: flinch, alert towards the shooter. */
  function onHurt(e, srcX, srcZ, dmg, ctx) {
    const B = e.brain;
    e.stun = Math.min(0.4, 0.14 + dmg * 0.01);
    if (srcX != null) {
      const d = Math.hypot(e.x - srcX, e.z - srcZ) || 1;
      e.knock.x += ((e.x - srcX) / d) * Math.min(7, 2.5 + dmg * 0.12);
      e.knock.z += ((e.z - srcZ) / d) * Math.min(7, 2.5 + dmg * 0.12);
      B.lastSeen = { x: srcX, z: srcZ }; B.lastSeenAt = ctx ? ctx.time : 0;
      B.retargetT = 0; B.reactT = Math.min(Math.max(B.reactT, 0), 0.25);
    }
  }

  return {
    ENTITY_R, NAV_R, TAU, clamp, angleDiff, turnToward,
    buildWalls, createWorld, createNav, stepBullet, segCircle, segRect,
    ai: { ENEMY_TYPES, TYPE_KEYS, pickType, createEnemy, update: updateEnemy, onHurt, effRange },
  };
});
