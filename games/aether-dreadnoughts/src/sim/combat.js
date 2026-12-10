/* Weapons, projectiles, armour resolution, damage control and special abilities. */
import { CLASSES, TIER_RANGE, CITADEL_MULT, FIRE_TIME, ARENA, CLOUD_TOP, SEA_Y } from './data.js';
import { solveAim, aim, segmentHull, hull, insideHull, angDiff } from './ballistics.js';
import { addPressure, ventNow } from './ship.js';

export function gunRange(s) { return CLASSES[s.cls].range * TIER_RANGE[s.tier] * s.st.rangeMul; }

function freeShell(w) {
  for (let i = 0; i < w.shells.length; i++) if (!w.shells[i].alive) return w.shells[i];
  return null;
}

export function turretCanFire(s, i, tx, tz) {
  const c = CLASSES[s.cls], tu = c.turrets[i];
  if (!tu || s.turretOff[i] > 0) return false;
  const dx = tx - s.x, dz = tz - s.z;
  const ca = Math.cos(s.h), sa = Math.sin(s.h);
  const lx = dx * ca - dz * sa, lz = dx * sa + dz * ca;
  const ang = Math.atan2(lx, lz);
  return Math.abs(angDiff(ang, tu.dir * Math.PI / 180)) <= tu.arc * Math.PI / 360;
}

/* Fires one salvo of the selected shell type at the ship's aim point. Returns shells launched. */
export function fireGuns(w, s, ord) {
  const c = CLASSES[s.cls];
  if (!s.alive || c.barrels === 0 || s.reload[0] > 0) return 0;
  const ammo = ord === 'ap' ? c.ap : c.he;
  const R = gunRange(s);
  let tx = s.aim.x, ty = s.aim.y, tz = s.aim.z;
  const dd = Math.hypot(tx - s.x, tz - s.z);
  if (dd > R) { const k = R / dd; tx = s.x + (tx - s.x) * k; tz = s.z + (tz - s.z) * k; }
  let n = 0;
  for (let i = 0; i < c.turrets.length; i++) {
    if (!turretCanFire(s, i, tx, tz)) continue;
    const tu = c.turrets[i];
    const ox = s.x + Math.sin(s.h) * tu.z, oz = s.z + Math.cos(s.h) * tu.z, oy = s.y + s.H * 0.3;
    solveAim(ox, oy, oz, tx, ty, tz, c.shellSpeed, w.gravity);
    for (let b = 0; b < c.barrels; b++) {
      const sh = freeShell(w);
      if (!sh) break;
      const sp = c.spread * c.shellSpeed * (w.theater.spreadMul || 1);
      sh.alive = true; sh.x = ox; sh.y = oy; sh.z = oz;
      sh.vx = aim.vx + w.rng.normal() * sp; sh.vy = aim.vy + w.rng.normal() * sp * 0.6; sh.vz = aim.vz + w.rng.normal() * sp;
      sh.owner = s.id; sh.team = s.team; sh.ord = ord; sh.age = 0;
      sh.dmg = ammo.dmg * s.st.dmgMul; sh.pen = ord === 'ap' ? ammo.pen : 0; sh.fireCh = ord === 'he' ? ammo.fireCh : 0;
      sh.px = ox; sh.py = oy; sh.pz = oz;
      n++;
    }
    w.events.push({ t: 'shot', id: s.id, x: ox, y: oy, z: oz, ord, big: c.barrels >= 3 });
  }
  if (n === 0) return 0;
  const rl = s.st.reload * (s.redline ? 0.8 : 1);
  s.reload[0] = rl; s.reload[1] = rl;
  s.stat.shots += n;
  addPressure(w, s, s.st.reload * 3.2);
  return n;
}

export function fireSpecial(w, s) {
  const c = CLASSES[s.cls], sp = c.special;
  if (!s.alive || !sp || s.reload[2] > 0) return false;
  if (sp.kind === 'torp') {
    for (let k = 0; k < sp.count; k++) {
      let tp = null;
      for (let i = 0; i < w.torps.length; i++) if (!w.torps[i].alive) { tp = w.torps[i]; break; }
      if (!tp) break;
      const off = (k - (sp.count - 1) / 2) * 0.024;
      tp.alive = true; tp.x = s.x + Math.sin(s.h) * s.L * 0.4; tp.z = s.z + Math.cos(s.h) * s.L * 0.4; tp.y = c.naval ? SEA_Y + 1.5 : s.y;
      tp.h = s.h + off; tp.speed = sp.speed; tp.life = sp.life; tp.arm = 0.7;
      tp.owner = s.id; tp.team = s.team; tp.dmg = sp.dmg * s.st.specialMul;
    }
    s.reload[2] = sp.cd; s.stat.torps++;
    addPressure(w, s, 10);
    w.events.push({ t: 'torpfire', id: s.id, x: s.x, y: s.y, z: s.z });
    return true;
  }
  // Tesla Arc: chains between nearby enemies
  const range = sp.range * s.st.rangeMul;
  let first = null, best = 1e18;
  for (let i = 0; i < w.ships.length; i++) {
    const e = w.ships[i];
    if (!e.alive || e.team === s.team || !w.isSpotted(s.team, e)) continue;
    const d = Math.hypot(e.x - s.x, e.z - s.z, (e.y - s.y) * 0.7);
    if (d < range && d < best) { best = d; first = e; }
  }
  if (!first) return false;
  const pts = [s.x, s.y + s.H * 0.8, s.z, first.x, first.y, first.z];
  const hit = [first];
  let cur = first, dmg = sp.dmg * s.st.specialMul;
  w.arcHit(s, first, dmg);
  for (let j = 0; j < sp.chain; j++) {
    let nxt = null, nb = sp.chainRange * s.st.rangeMul;
    for (let i = 0; i < w.ships.length; i++) {
      const e = w.ships[i];
      if (!e.alive || e.team === s.team || hit.indexOf(e) >= 0) continue;
      const d = Math.hypot(e.x - cur.x, e.z - cur.z, (e.y - cur.y) * 0.7);
      if (d < nb) { nb = d; nxt = e; }
    }
    if (!nxt) break;
    dmg *= 0.72;
    pts.push(nxt.x, nxt.y, nxt.z);
    hit.push(nxt); w.arcHit(s, nxt, dmg); cur = nxt;
  }
  s.reload[2] = sp.cd;
  s.stat.arcs++;
  addPressure(w, s, 12);
  w.events.push({ t: 'arc', id: s.id, pts, count: hit.length });
  return true;
}

export function useDC(w, s) {
  if (!s.alive || s.dcCd > 0) return false;
  s.fireT[0] = s.fireT[1] = 0; s.leak = 0;
  s.turretOff[0] = s.turretOff[1] = s.turretOff[2] = 0;
  s.rudderOff = 0; s.rudderJam = 0;
  s.dcCd = 28; s.dcFlash = 1.4;
  w.events.push({ t: 'dc', id: s.id });
  return true;
}

export function useUtility(w, s) {
  const u = CLASSES[s.cls].utility[0];
  if (!u || s.utilCd > 0 || !s.alive) return false;
  s.utilCd = u.cd;
  if (u.id === 'shroud') { s.shroudT = u.dur; s.shroudDrop = 0; }
  else if (u.id === 'radar') s.radarT = u.dur;
  else if (u.id === 'patch') s.patchT = u.dur;
  w.events.push({ t: 'util', id: s.id, what: u.id });
  return true;
}

export function useOverdrive(w, s) {
  const u = CLASSES[s.cls].utility[1];
  if (!u || u.id !== 'overdrive' || s.odCdT > 0 || s.stall > 0) return false;
  s.odCdT = u.cd; s.overdrive = u.dur;
  w.events.push({ t: 'util', id: s.id, what: 'overdrive' });
  return true;
}

/* Applies the held fire buttons and one-shot commands for a ship. */
export function processCommands(w, s) {
  if (!s.alive) return;
  if (s.want[0]) fireGuns(w, s, 'he');
  else if (s.want[1]) fireGuns(w, s, 'ap');
  if (s.want[2]) fireSpecial(w, s);
  if (s.wantDC) { useDC(w, s); s.wantDC = false; }
  if (s.wantVent) { ventNow(w, s); s.wantVent = false; }
  if (s.wantUtil) { useUtility(w, s); s.wantUtil = false; }
  if (s.wantOD) { useOverdrive(w, s); s.wantOD = false; }
}

/* ---- projectiles ---- */
const _cur = { x: 0, z: 0 };
export function stepProjectiles(w, dt) {
  const G = w.gravity, cur = (w.windV || w.vortex) ? _cur : null;
  for (let i = 0; i < w.shells.length; i++) {
    const sh = w.shells[i];
    if (!sh.alive) continue;
    sh.px = sh.x; sh.py = sh.y; sh.pz = sh.z;
    sh.vy -= G * dt;
    if (cur) w.current(sh.x, sh.z, cur);
    sh.x += sh.vx * dt; sh.y += sh.vy * dt; sh.z += sh.vz * dt;
    if (cur) { sh.x += cur.x * dt * 0.5; sh.z += cur.z * dt * 0.5; }
    sh.age += dt;
    if (sh.age > 14 || Math.abs(sh.x) > ARENA * 1.6 || Math.abs(sh.z) > ARENA * 1.6) { sh.alive = false; continue; }
    if (sh.y < CLOUD_TOP) { sh.alive = false; w.events.push({ t: 'splash', x: sh.x, y: CLOUD_TOP, z: sh.z }); continue; }
    let done = false;
    for (let k = 0; k < w.islands.length; k++) {
      const o = w.islands[k];
      const dx = sh.x - o.x, dz = sh.z - o.z;
      if (dx * dx + dz * dz < o.r * o.r * 0.7 && sh.y > o.bottom && sh.y < o.top) {
        sh.alive = false; done = true;
        w.events.push({ t: 'rock', x: sh.x, y: sh.y, z: sh.z });
        break;
      }
    }
    if (done) continue;
    for (let k = 0; k < w.ships.length; k++) {
      const e = w.ships[k];
      if (!e.alive || e.team === sh.team) continue;
      const dx = e.x - sh.x, dz = e.z - sh.z;
      if (dx * dx + dz * dz > e.L * e.L) continue;
      if (segmentHull(e, sh.px, sh.py, sh.pz, sh.x, sh.y, sh.z)) {
        resolveShell(w, sh, e);
        sh.alive = false;
        break;
      }
    }
  }
  for (let i = 0; i < w.torps.length; i++) {
    const tp = w.torps[i];
    if (!tp.alive) continue;
    tp.life -= dt; tp.arm -= dt;
    tp.x += Math.sin(tp.h) * tp.speed * dt; tp.z += Math.cos(tp.h) * tp.speed * dt;
    if (tp.life <= 0) { tp.alive = false; continue; }
    let dead = false;
    for (let k = 0; k < w.islands.length && !dead; k++) {
      const o = w.islands[k];
      const dx = tp.x - o.x, dz = tp.z - o.z;
      if (dx * dx + dz * dz < o.r * o.r * 0.7 && tp.y > o.bottom && tp.y < o.top) { tp.alive = false; dead = true; w.events.push({ t: 'rock', x: tp.x, y: tp.y, z: tp.z }); }
    }
    if (dead || tp.arm > 0) continue;
    for (let k = 0; k < w.ships.length; k++) {
      const e = w.ships[k];
      if (!e.alive || e.team === tp.team) continue;
      if (insideHull(e, tp.x, tp.y, tp.z, 8)) {
        tp.alive = false;
        const att = w.byId(tp.owner);
        w.damage(e, tp.dmg, att, 'torp');
        e.leak = Math.max(e.leak, 0.9);
        w.events.push({ t: 'torphit', id: e.id, owner: tp.owner, x: tp.x, y: tp.y, z: tp.z });
        break;
      }
    }
  }
}

function resolveShell(w, sh, e) {
  const c = CLASSES[e.cls];
  const att = w.byId(sh.owner);
  const face = hull.face;
  const armor = face === 0 || face === 3 ? c.armor.belt : face === 1 ? c.armor.end : c.armor.deck;
  const cos = Math.max(0.0001, Math.abs(hull.dx * hull.nx + hull.dy * hull.ny + hull.dz * hull.nz));
  const ang = Math.acos(Math.min(1, cos));
  const ex = e.x, ey = e.y, ez = e.z;
  const wx = sh.px + (sh.x - sh.px) * hull.t, wy = sh.py + (sh.y - sh.py) * hull.t, wz = sh.pz + (sh.z - sh.pz) * hull.t;
  const ev = { t: 'hit', id: e.id, owner: sh.owner, x: wx, y: wy, z: wz, kind: 'he', amt: 0, ang, face };
  if (att) att.stat.hits++;
  if (sh.pen > 0) {                                           // armour-piercing
    const rnd = w.rng.next();
    if (ang > 1.2217 || (ang > 1.0472 && rnd < (ang - 1.0472) / 0.1745)) {
      ev.kind = 'ric'; w.events.push(ev); e.lastHitT = w.time; return;
    }
    const eff = armor / cos;
    if (sh.pen < eff) {                                       // does not go through
      ev.kind = 'shatter'; ev.amt = sh.dmg * 0.06;
      w.damage(e, ev.amt, att, 'shatter'); w.events.push(ev); return;
    }
    // fuse travel through the hull, then test the Aether Core
    const fuse = face === 0 ? e.W * 0.62 : face === 1 ? e.L * 0.3 : e.H * 0.75;
    const bx = hull.lx, by = hull.ly, bz = hull.lz;
    const ex2 = bx + hull.dx * fuse, ey2 = by + hull.dy * fuse, ez2 = bz + hull.dz * fuse;
    const sx = ex2 - bx, sy = ey2 - by, sz = ez2 - bz;
    const l2 = sx * sx + sy * sy + sz * sz || 1;
    let u = (-bx * sx - by * sy - bz * sz) / l2; u = u < 0 ? 0 : u > 1 ? 1 : u;
    const cx = bx + sx * u, cy = by + sy * u, cz = bz + sz * u;
    const coreR = e.W * 0.42;
    let dmg = sh.dmg;
    if (cx * cx + cy * cy + cz * cz < coreR * coreR) {
      dmg *= CITADEL_MULT; ev.kind = 'citadel';
      if (att) att.stat.cit++;
    } else {
      ev.kind = 'ap';
      if (sh.pen > eff * 3) { dmg *= 0.33; ev.kind = 'overpen'; }
    }
    ev.amt = dmg;
    w.damage(e, dmg, att, ev.kind);
    if (e.alive && w.rng.next() < 0.1 && c.turrets.length) { const ti = w.rng.int(c.turrets.length); e.turretOff[ti] = 25; w.events.push({ t: 'module', id: e.id, what: 'turret', i: ti }); }
    if (e.alive && hull.lz < -e.L * 0.2 && w.rng.next() < 0.2) { e.rudderOff = 25; w.events.push({ t: 'module', id: e.id, what: 'rudder' }); }
    w.events.push(ev);
    return;
  }
  // HE thermite
  let dmg = sh.dmg * (face === 2 ? 1 : 0.85);
  const shooterPen = att ? CLASSES[att.cls].ap.pen : 60;
  let fireCh = sh.fireCh * (face === 2 || hull.ly > e.H * 0.2 ? 1.5 : 1);
  if (armor / cos > shooterPen * 0.3) { dmg *= 0.45; fireCh *= 0.4; }
  ev.amt = dmg;
  w.damage(e, dmg, att, 'he');
  if (e.alive && w.rng.next() < fireCh) w.ignite(e, att);
  w.events.push(ev);
}

/* Gatling point-defence (classes with `pd`): shreds torpedoes and chips nearby enemies. */
export function pointDefence(w, s, dt) {
  if (!CLASSES[s.cls].pd || !s.alive) return;
  let fired = false;
  for (let i = 0; i < w.torps.length; i++) {
    const tp = w.torps[i];
    if (!tp.alive || tp.team === s.team) continue;
    const d = Math.hypot(tp.x - s.x, tp.z - s.z);
    if (d < 520 && Math.abs(tp.y - s.y) < 200) {
      fired = true;
      if (w.rng.next() < 1.2 * dt) { tp.alive = false; w.events.push({ t: 'torpkill', x: tp.x, y: tp.y, z: tp.z }); }
    }
  }
  for (let i = 0; i < w.ships.length; i++) {
    const e = w.ships[i];
    if (!e.alive || e.team === s.team) continue;
    const d = Math.hypot(e.x - s.x, e.z - s.z, (e.y - s.y) * 0.5);
    if (d < 620) { fired = true; w.damage(e, 38 * dt * (1 - d / 780), s, 'gatling'); }
  }
  s.pdFiring = fired;
}
