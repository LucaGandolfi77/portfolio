/* The Afterhours: floor generator and the exploration simulation (stealth, cover, ambush). Pure logic, no three.js. 1 cell = 3 m. */
import { makeRng, hashStr, clamp } from './rng.js';
import { DUNGEONS } from './data/dungeons.js';

export const CELL = 3;
export const W = 23, H = 23;
export const PLAYER_R = 0.4;

/** Generate one floor. Deterministic for (seed, dungeon, floor). */
export function genFloor(dg, floor, seed) {
  const d = DUNGEONS[dg], rng = makeRng(hashStr(`${seed}:${dg}:${floor}`));
  const T = new Uint8Array(W * H);                    // 0 wall, 1 floor
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : T[y * W + x]);
  const rooms = [];
  const overlaps = (r) => rooms.some((o) => r.x < o.x + o.w + 2 && r.x + r.w + 2 > o.x && r.y < o.y + o.h + 2 && r.y + r.h + 2 > o.y);
  const want = floor === 1 ? 6 : 7 + Math.min(2, floor);
  for (let tries = 0; tries < 200 && rooms.length < want; tries++) {
    const w = rng.int(3, 6), h = rng.int(3, 6), r = { x: rng.int(1, W - w - 1), y: rng.int(1, H - h - 1), w, h };
    if (!overlaps(r)) rooms.push(r);
  }
  if (rooms.length < 4) { rooms.length = 0; rooms.push({ x: 2, y: 2, w: 4, h: 4 }, { x: 16, y: 2, w: 4, h: 4 }, { x: 2, y: 16, w: 4, h: 4 }, { x: 16, y: 16, w: 4, h: 4 }, { x: 9, y: 9, w: 4, h: 4 }); }
  rooms.sort((a, b) => a.x + a.w / 2 - (b.x + b.w / 2));
  rooms.forEach((r, i) => { r.i = i; r.cx = Math.floor(r.x + r.w / 2); r.cy = Math.floor(r.y + r.h / 2); for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) T[y * W + x] = 1; });
  const path = new Set(), carve = (a, b) => {
    let x = a.cx, y = a.cy; const horizFirst = rng.chance(0.5);
    const step = (tx, ty) => { while (x !== tx || y !== ty) { if (horizFirst ? x !== tx : y === ty) x += Math.sign(tx - x); else y += Math.sign(ty - y); T[y * W + x] = 1; path.add(y * W + x); } };
    path.add(y * W + x); if (horizFirst) { step(b.cx, a.cy); step(b.cx, b.cy); } else { step(a.cx, b.cy); step(b.cx, b.cy); }
  };
  for (let i = 1; i < rooms.length; i++) carve(rooms[i - 1], rooms[i]);
  if (rooms.length > 4) carve(rooms[0], rooms[rooms.length - 1]);
  // BFS from the start room to find the farthest room
  const start = rooms[0], dist = new Int16Array(W * H).fill(-1), q = [[start.cx, start.cy]]; dist[start.cy * W + start.cx] = 0;
  while (q.length) { const [x, y] = q.shift(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (at(nx, ny) && dist[ny * W + nx] < 0) { dist[ny * W + nx] = dist[y * W + x] + 1; q.push([nx, ny]); } } }
  const far = rooms.slice(1).sort((a, b) => dist[b.cy * W + b.cx] - dist[a.cy * W + a.cx])[0];
  const used = new Set([start.cy * W + start.cx, far.cy * W + far.cx]);
  const freeCell = (r, avoidPath = true) => { for (let k = 0; k < 40; k++) { const x = rng.int(r.x, r.x + r.w - 1), y = rng.int(r.y, r.y + r.h - 1), id = y * W + x; if (!used.has(id) && !(avoidPath && path.has(id))) { used.add(id); return [x, y]; } } return null; };
  const last = floor >= d.floors && dg !== 'hall';
  const F = { dg, floor, w: W, h: H, tiles: T, rooms, start: [start.cx, start.cy], safe: [start.cx, start.cy], exit: floor === 1 ? [start.cx, start.cy] : null, stairs: last ? null : [far.cx, far.cy], bossdoor: last ? [far.cx, far.cy] : null, chests: [], covers: [], decos: [], enemies: [], name: d.names[Math.min(floor - 1, d.names.length - 1)] };
  // treasure: one per middle room and one at a dead end
  rooms.slice(1, -1).forEach((r, i) => { if (i % 2 === 0 || rooms.length < 6) { const c = freeCell(r); if (c) F.chests.push({ x: c[0], y: c[1], tier: i === 0 ? 1 : 2 }); } });
  for (let k = 0; k < (d.mods?.chests || 0); k++) { const r = rooms[1 + (k % Math.max(1, rooms.length - 1))], c = freeCell(r); if (c) F.chests.push({ x: c[0], y: c[1], tier: 2 }); }
  const dead = []; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (at(x, y) && path.has(y * W + x) && [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => at(x + dx, y + dy)).length === 1) dead.push([x, y]);
  if (dead.length) { const c = rng.pick(dead); F.chests.push({ x: c[0], y: c[1], tier: 3, hidden: true }); used.add(c[1] * W + c[0]); }
  // cover and decoration
  for (const r of rooms) {
    const n = r.i === 0 ? 2 : rng.int(2, 4);
    for (let k = 0; k < n; k++) { const c = freeCell(r); if (c) F.covers.push({ x: c[0], y: c[1], kind: rng.pick(['a', 'b', 'c']), rot: rng.int(0, 1) * 180 }); }
    for (let k = 0; k < 2; k++) { const c = freeCell(r); if (c) F.decos.push({ x: c[0], y: c[1], kind: rng.pick(['a', 'b', 'c']), rot: rng.int(0, 3) * 90 }); }
  }
  // shadows
  const pool = d.enemies, lvl = d.lvl + (floor - 1) * 1 + (dg === 'hall' ? floor : 0);
  const nEnemy = Math.max(2, Math.min(rooms.length + 2, 3 + floor + (dg === 'hall' ? 1 : 0) + (d.mods?.enemies || 0)));
  const spawnRooms = rooms.slice(1);
  for (let i = 0; i < nEnemy; i++) {
    const r = spawnRooms[i % spawnRooms.length], a = freeCell(r, false) || [r.cx, r.cy];
    const nxt = spawnRooms[(i + 1) % spawnRooms.length], b = rng.chance(0.5) ? (freeCell(r, false) || [r.cx, r.cy]) : [nxt.cx, nxt.cy];
    const size = Math.max(1, Math.min(3, rng.int(1, Math.min(3, 1 + Math.floor((floor + 1) / 2))) + (d.mods?.size || 0)));
    const group = Array.from({ length: size }, () => ({ sp: rng.pick(pool), lv: Math.max(1, lvl + rng.int(-1, 1)) }));
    F.enemies.push({ id: i, group, route: [a, b], x: a[0], y: a[1], elite: false });
  }
  if (d.elite && floor >= 2 || (dg === 'hall' && floor % 3 === 0)) { const r = far; const c = freeCell(r, false) || [r.cx, r.cy]; F.enemies.push({ id: F.enemies.length, group: [{ sp: d.elite, lv: lvl + 2 }], route: [c, [r.cx, r.cy]], x: c[0], y: c[1], elite: true }); }
  return F;
}

export const isFloorAt = (F, x, y) => x >= 0 && y >= 0 && x < F.w && y < F.h && F.tiles[y * F.w + x] === 1;
export function coverAt(F, cx, cy) { return F.covers.find((c) => c.x === cx && c.y === cy); }
const cellOf = (v) => Math.floor(v / CELL);
export const toWorld = (c) => (c + 0.5) * CELL;

/** Is the world point inside a solid thing? (wall, or a cover/chest block) */
export function solid(F, wx, wz, r = PLAYER_R) {
  for (const [ox, oz] of [[-r, -r], [r, -r], [-r, r], [r, r]]) {
    const cx = cellOf(wx + ox), cy = cellOf(wz + oz);
    if (!isFloorAt(F, cx, cy)) return true;
    const cv = coverAt(F, cx, cy); if (cv) { const lx = wx + ox - toWorld(cx), lz = wz + oz - toWorld(cy); if (Math.abs(lx) < 0.95 && Math.abs(lz) < 0.6) return true; }
  }
  return false;
}
/** Line of sight between two world points: blocked by walls and by covers (which are low: they block only if the target crouches behind). */
export function los(F, ax, az, bx, bz, crouchBehind = false) {
  const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.5);
  for (let i = 1; i < n; i++) {
    const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n, cx = cellOf(x), cy = cellOf(z);
    if (!isFloorAt(F, cx, cy)) return false;
    if (crouchBehind && coverAt(F, cx, cy) && (cx !== cellOf(bx) || cy !== cellOf(bz))) return false;
  }
  return true;
}

/** The live exploration state of one floor. */
export function createExplore(F, prog = {}, rng = makeRng(1)) {
  const E = {
    F, rng, t: 0, events: [], px: toWorld(F.start[0]), pz: toWorld(F.start[1]), face: 0, crouch: false, moving: false,
    openChests: new Set(prog.chests || []), dead: new Set(prog.dead || []), seen: prog.seen ? Uint8Array.from(prog.seen) : new Uint8Array(F.w * F.h), hidden: false, alertMax: 0, cooldown: 1.2, noise: 0,
    mobs: [],
  };
  for (const e of F.enemies) {
    if (E.dead.has(e.id)) continue;
    const r0 = e.route[0], r1 = e.route[1];
    E.mobs.push({ id: e.id, e, x: toWorld(r0[0]), z: toWorld(r0[1]), dir: rng.next() * Math.PI * 2, state: 'patrol', wp: 1, alert: 0, lost: 0, wait: 0, stun: 0, route: [[toWorld(r0[0]), toWorld(r0[1])], [toWorld(r1[0]), toWorld(r1[1])]], speed: e.elite ? 1.5 : 1.7, chaseSpeed: e.elite ? 3.2 : 3.4 });
  }
  reveal(E);
  return E;
}
function reveal(E) {
  const cx = cellOf(E.px), cy = cellOf(E.pz), F = E.F;
  for (let y = cy - 2; y <= cy + 2; y++) for (let x = cx - 2; x <= cx + 2; x++) if (x >= 0 && y >= 0 && x < F.w && y < F.h) E.seen[y * F.w + x] = 1;
}
export const SIGHT = { range: 9, crouchCover: 2.2, fov: Math.PI * 0.62, hear: 3.2 };

/** Advance the exploration. input: { mx, mz (-1..1 world axes), crouch, act } */
export function stepExplore(E, dt, input = {}) {
  E.t += dt; E.cooldown = Math.max(0, E.cooldown - dt);
  const F = E.F;
  // player movement
  let mx = input.mx || 0, mz = input.mz || 0; const len = Math.hypot(mx, mz);
  E.crouch = !!input.crouch; E.moving = len > 0.1;
  if (len > 0.05) {
    const sp = (E.crouch ? 2.0 : input.run ? 5.4 : 4.2) * Math.min(1, len);
    mx /= len; mz /= len; E.face = Math.atan2(mx, mz);
    const nx = E.px + mx * sp * dt, nz = E.pz + mz * sp * dt;
    if (!solid(F, nx, E.pz)) E.px = nx; if (!solid(F, E.px, nz)) E.pz = nz;
    reveal(E);
  }
  // hidden behind cover?
  const cc = nearestCover(E);
  E.hidden = E.crouch && !!cc && cc.d < 1.7;
  E.noise = E.moving && !E.crouch ? (input.run ? 1 : 0.6) : 0;
  let alert = 0;
  for (const m of E.mobs) {
    if (m.state === 'gone') continue;
    const dx = E.px - m.x, dz = E.pz - m.z, dist = Math.hypot(dx, dz), to = Math.atan2(dx, dz);
    if (m.stun > 0) { m.stun -= dt; continue; }
    const diff = Math.abs(((to - m.dir + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    const range = E.hidden ? SIGHT.crouchCover : SIGHT.range, canSee = dist < range && diff < SIGHT.fov / 2 && los(F, m.x, m.z, E.px, E.pz, E.hidden);
    const heard = dist < SIGHT.hear * E.noise + 0.01;
    if (m.state === 'patrol') {
      if (canSee || heard) { m.alert = Math.min(1, m.alert + dt * (dist < 4 ? 1.6 : 0.9)); if (m.alert >= 1) { m.state = 'chase'; m.lost = 0; E.events.push({ t: 'spotted', id: m.id }); } }
      else m.alert = Math.max(0, m.alert - dt * 0.5);
      if (m.wait > 0) m.wait -= dt;
      else {
        const tgt = m.route[m.wp], ddx = tgt[0] - m.x, ddz = tgt[1] - m.z, dd = Math.hypot(ddx, ddz);
        if (dd < 0.3) { m.wp = (m.wp + 1) % m.route.length; m.wait = 0.8 + E.rng.next(); } else {
          const want = Math.atan2(ddx, ddz); m.dir += turn(m.dir, want, dt * 3.5);
          const sp = m.speed * dt, nx = m.x + Math.sin(m.dir) * sp, nz = m.z + Math.cos(m.dir) * sp;
          if (!solid(F, nx, m.z, 0.5)) m.x = nx; if (!solid(F, m.x, nz, 0.5)) m.z = nz;
        }
      }
    } else if (m.state === 'chase') {
      m.dir += turn(m.dir, to, dt * 6);
      const sp = m.chaseSpeed * dt, nx = m.x + Math.sin(m.dir) * sp, nz = m.z + Math.cos(m.dir) * sp;
      if (!solid(F, nx, m.z, 0.5)) m.x = nx; else m.dir += 0.8 * dt * 5;
      if (!solid(F, m.x, nz, 0.5)) m.z = nz; else m.dir -= 0.8 * dt * 5;
      m.alert = 1; if (canSee || dist < 3) m.lost = 0; else m.lost += dt;
      if (m.lost > 5) { m.state = 'patrol'; m.alert = 0.2; }
      if (E.hidden && dist > 1.8 && !canSee) m.lost += dt * 2;
    }
    alert = Math.max(alert, m.alert);
    // contact
    if (dist < 1.15 && E.cooldown <= 0 && m.state !== 'gone') {
      const behind = Math.abs(((E.face - to + Math.PI * 3) % (Math.PI * 2)) - Math.PI) > 2.0;     // the player is facing away from the mob
      E.events.push({ t: 'encounter', mob: m, adv: m.state === 'chase' ? (behind ? 'enemy' : 'none') : 'none' }); E.cooldown = 99;
    }
  }
  E.alertMax = alert;
  // action
  if (input.act) act(E);
  return E.events.splice(0);
}
function turn(a, b, k) { let d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI; return Math.max(-Math.abs(d), Math.min(Math.abs(d), d * Math.min(1, k))); }
export function nearestCover(E) {
  let best = null;
  for (const c of E.F.covers) { const d = Math.hypot(toWorld(c.x) - E.px, toWorld(c.y) - E.pz); if (d < 3 && (!best || d < best.d)) best = { c, d }; }
  return best;
}
export function nearbyInteractable(E) {
  const F = E.F, cands = [];
  const add = (type, pos, extra = {}) => { const d = Math.hypot(toWorld(pos[0]) - E.px, toWorld(pos[1]) - E.pz); if (d < 2.3) cands.push({ type, d, ...extra }); };
  add('safe', F.safe); if (F.stairs) add('stairs', F.stairs); if (F.bossdoor) add('boss', F.bossdoor);
  F.chests.forEach((c, i) => { if (!E.openChests.has(i)) add('chest', [c.x, c.y], { idx: i, tier: c.tier }); });
  // an enemy in reach: ambush attack
  for (const m of E.mobs) { if (m.state === 'gone') continue; const d = Math.hypot(m.x - E.px, m.z - E.pz); if (d < 2.2) cands.push({ type: 'attack', d, mob: m }); }
  return cands.sort((a, b) => (a.type === 'attack' ? -1 : 0) - (b.type === 'attack' ? -1 : 0) || a.d - b.d)[0] || null;
}
function act(E) {
  const n = nearbyInteractable(E); if (!n) return;
  if (n.type === 'attack') {
    const m = n.mob, to = Math.atan2(E.px - m.x, E.pz - m.z), unaware = m.state === 'patrol' && m.alert < 0.8;
    const fromBehind = Math.abs(((m.dir - to + Math.PI * 3) % (Math.PI * 2)) - Math.PI) > 1.9;
    E.events.push({ t: 'encounter', mob: m, adv: unaware && fromBehind ? 'player' : unaware ? 'player-lite' : 'none', struck: true }); E.cooldown = 99;
  } else if (n.type === 'chest') { E.openChests.add(n.idx); E.events.push({ t: 'chest', idx: n.idx, tier: n.tier }); }
  else E.events.push({ t: n.type });
}
export function defeatMob(E, m) { m.state = 'gone'; E.dead.add(m.id); E.mobs = E.mobs.filter((x) => x !== m); E.cooldown = 1.0; }
export function repelMob(E, m) { /* the player escaped: push the mob away and stun it briefly */ m.stun = 3; m.state = 'patrol'; m.alert = 0; E.cooldown = 2; const a = Math.atan2(m.x - E.px, m.z - E.pz); const nx = m.x + Math.sin(a) * 2, nz = m.z + Math.cos(a) * 2; if (!solid(E.F, nx, nz, 0.5)) { m.x = nx; m.z = nz; } }
export function progOf(E) { return { chests: [...E.openChests], dead: [...E.dead], seen: Array.from(E.seen) }; }
export function setStunnedAdvantage(E, m, secs = 2.5) { m.stun = secs; }
export const mobGroup = (m) => m.e.group;
export const clampN = clamp;
