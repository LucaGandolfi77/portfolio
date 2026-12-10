/* AI captains: beacon capture, island avoidance, altitude matching, angled broadsides, cover and smoke, personalities. */
import { CLASSES, TIER_ALT, ARENA } from './data.js';
import { solveAim, aim, angDiff, losBlocked } from './ballistics.js';
import { gunRange } from './combat.js';
import { setThrottle } from './ship.js';

export const CAPTAINS = ['Cdr. Ashgrove', 'Capt. Vesper', 'Lt. Calloway', 'Cdr. Thorne', 'Capt. Marlowe', 'Adm. Pemberton',
  'Capt. Fenwick', 'Lt. Hawthorne', 'Capt. Brasswick', 'Cdr. Ironsides', 'Capt. Lovelace', 'Cdr. Tinsley'];

/* Captain personalities. `aggr`/`caution` pick a band (so the old tuning still applies), `range` scales the preferred engagement
 * distance, `tier` biases altitude (1 = take the high ground when the enemy is far, -1 = hug the clouds), `flip` how often the
 * ship changes the side it presents, `guard` how much it favours enemies that threaten wounded friends, `focus` how long it sticks to a target. */
export const PERSONALITIES = {
  brawler: { id: 'brawler', name: 'Brawler', aggr: [0.75, 0.95], range: 0.55, angle: [0.45, 0.7], tier: 0, flip: 1, guard: 0, focus: 0.8, retreat: 0.15, ap: 1.15 },
  sniper: { id: 'sniper', name: 'Sniper', aggr: [0.15, 0.4], range: 1.0, angle: [0.35, 0.5], tier: 1, flip: 1.3, guard: 0, focus: 0.75, retreat: 0.4, ap: 0.8 },
  skirmisher: { id: 'skirmisher', name: 'Skirmisher', aggr: [0.5, 0.75], range: 0.75, angle: [0.55, 0.7], tier: -1, flip: 0.45, guard: 0, focus: 1, retreat: 0.3, ap: 1 },
  guardian: { id: 'guardian', name: 'Guardian', aggr: [0.35, 0.6], range: 0.8, angle: [0.4, 0.6], tier: 0, flip: 1, guard: 0.5, focus: 0.9, retreat: 0.25, ap: 1 },
  opportunist: { id: 'opportunist', name: 'Opportunist', aggr: [0.45, 0.8], range: 0.85, angle: [0.4, 0.65], tier: 0, flip: 0.8, guard: 0, focus: 0.55, retreat: 0.3, ap: 1 }
};
export const PERSONALITY_ORDER = ['brawler', 'sniper', 'skirmisher', 'guardian', 'opportunist'];

export function makeBrain(rng, kind = 'captain', over = {}) {
  const pk = over.personality && PERSONALITIES[over.personality] ? over.personality : PERSONALITY_ORDER[rng.int(PERSONALITY_ORDER.length)];
  const P = PERSONALITIES[pk];
  const aggr = over.aggr ?? rng.range(P.aggr[0], P.aggr[1]);
  return {
    type: kind, aggr, caution: over.caution ?? 1 - aggr * 0.8, persona: pk, P,
    side: rng.sign(), angle: rng.range(P.angle[0], P.angle[1]), skill: over.skill ?? rng.range(0.55, 0.9),
    raider: !!over.raider, role: over.role || 'fleet',
    t: rng.range(0, 0.25), target: 0, retreat: false, retreatHp: (0.2 + 0.3 * (1 - aggr)) * (P.retreat / 0.3),
    desired: 0, dest: { x: 0, z: 0 }, ex: 0, ez: 0, tierT: 0, flip: rng.range(4, 9), phase: rng.range(0, 6), dcT: 0, noContactT: 0, name: ''
  };
}

function scoreTargets(w, s, b) {
  let best = null, bs = 1e18;
  for (let i = 0; i < w.ships.length; i++) {
    const e = w.ships[i];
    if (!e.alive || e.team === s.team || !w.isSpotted(s.team, e)) continue;
    const d = Math.hypot(e.x - s.x, e.z - s.z);
    let sc = d * (e.hp / e.maxHp < 0.35 ? 0.65 : 1);
    if (e.cls === 'zeppelin') sc *= b.raider || w.mode.hunt ? 0.35 : 1.4;
    if (e.cls === 'colossus') sc *= 0.6;                      // the objective: worth a detour
    if (e.cls === 'carrier') sc *= e.aegis > 0 ? 3 : 0.6;     // shells bounce off the Aegis: clear the drones first
    if (e.id === b.target) sc *= 1 - 0.15 * b.P.focus * 1.3;  // some stickiness (opportunists switch the easiest)
    if (b.P.guard) {                                          // guardians go for whoever threatens a wounded friend
      for (let j = 0; j < w.ships.length; j++) { const a = w.ships[j]; if (a !== s && a.alive && a.team === s.team && a.hp / a.maxHp < 0.55 && Math.hypot(a.x - e.x, a.z - e.z) < 1300) { sc *= 1 - b.P.guard; break; } }
    }
    if (b.P.id === 'opportunist' && e.hp / e.maxHp < 0.5) sc *= 0.6;
    if (sc < bs) { bs = sc; best = e; }
  }
  return best;
}

/* The nearest island column that blocks the path ahead; returns steering override or null. */
function avoid(w, s) {
  const sn = Math.sin(s.h), cs = Math.cos(s.h);
  let worst = 0, sign = 0;
  const c = CLASSES[s.cls];
  const look = Math.abs(s.speed) * (4.2 + c.yawLag + c.rudderTime * 0.4) + s.L;       // slow-turning hulls need to see further
  for (let i = 0; i < w.islands.length; i++) {
    const o = w.islands[i];
    if (s.y + s.H * 0.6 < o.bottom - 50 || s.y - s.H * 0.5 > o.top + 50) continue;
    const dx = o.x - s.x, dz = o.z - s.z;
    const fwd = dx * sn + dz * cs, lat = dx * cs - dz * sn;
    const clear = o.r * 0.9 + s.L * 0.45 + 70;
    if (fwd < -o.r * 0.3 || fwd > look + o.r || Math.abs(lat) > clear) continue;
    const urg = 1 - Math.max(0, fwd - o.r) / look;
    if (urg > worst) { worst = urg; sign = lat >= 0 ? -1 : 1; if (Math.abs(lat) < 8) sign = s.id % 2 ? 1 : -1; }
  }
  return worst > 0 ? { urg: worst, sign } : null;
}

function steerTo(s, desired) {
  const c = CLASSES[s.cls];
  const err = angDiff(desired, s.h);
  const hr = -s.yawRate;                                   // heading rate
  const tau = c.yawLag * 0.8 + c.rudderTime * 0.25;
  const w = Math.max(-c.maxTurn, Math.min(c.maxTurn, (err - hr * tau) * 0.8));
  s.rudderCmd = Math.max(-1, Math.min(1, -w / c.maxTurn));
  return err;
}

function setThrottleIdx(s, idx) {
  while (s.throttleIdx < idx) setThrottle(s, 1);
  while (s.throttleIdx > idx) setThrottle(s, -1);
}

function pickBeacon(w, s, b) {
  let best = null, bs = 1e18;
  for (let i = 0; i < w.beacons.length; i++) {
    const o = w.beacons[i];
    const mine = o.owner === s.team;
    let d = Math.hypot(o.x - s.x, o.z - s.z);
    if (mine && Math.abs(o.progress) > 0.95) d += 2500;           // already held
    // spread: allies already heading to this beacon add a penalty
    for (let j = 0; j < w.ships.length; j++) { const a = w.ships[j]; if (a !== s && a.alive && a.team === s.team && a.brain && a.brain.beaconIdx === i) d += 700; }
    if (d < bs) { bs = d; best = i; }
  }
  b.beaconIdx = best;
  return best === null ? null : w.beacons[best];
}

function plan(w, s, b) {
  const c = CLASSES[s.cls];
  const hpf = s.hp / s.maxHp;
  const tgt = scoreTargets(w, s, b);
  b.target = tgt ? tgt.id : 0;
  if (!tgt) b.noContactT += 0.25; else b.noContactT = 0;
  if (!b.retreat && hpf < b.retreatHp && w.mode.id !== 'escort') b.retreat = true;
  if (b.retreat && hpf > 0.6) b.retreat = false;           // patched up
  // destination
  const dest = b.dest;
  let hasDest = false;
  if (b.retreat) {
    let bi = null, bd = 1e18;
    for (let i = 0; i < w.islands.length; i++) {
      const o = w.islands[i], d = Math.hypot(o.x - s.x, o.z - s.z);
      if (d < bd) { bd = d; bi = o; }
    }
    if (bi && tgt) {
      const ax = bi.x - tgt.x, az = bi.z - tgt.z, al = Math.hypot(ax, az) || 1;
      dest.x = bi.x + ax / al * (bi.r + 160); dest.z = bi.z + az / al * (bi.r + 160); hasDest = true;
    } else { dest.x = s.team === 0 ? 0 : 0; dest.z = s.team === 0 ? -ARENA * 0.8 : ARENA * 0.8; hasDest = true; }
  } else if (w.mode.goal) hasDest = w.mode.goal(w, s, b, dest);
  else {
    const bc = pickBeacon(w, s, b);
    if (bc) { dest.x = bc.x; dest.z = bc.z; hasDest = true; }
  }
  b.hasDest = hasDest;
  // aim jitter, re-rolled each plan
  if (tgt) {
    const d = Math.hypot(tgt.x - s.x, tgt.z - s.z);
    const e = (1.15 - b.skill) * d * 0.02;
    b.ex = w.rng.normal() * e; b.ez = w.rng.normal() * e;
  }
  // altitude
  if (b.tierT <= 0 && !c.naval) {
    let tier = 1;
    if (b.retreat) tier = 0;
    else if (tgt && b.P.tier > 0 && Math.hypot(tgt.x - s.x, tgt.z - s.z) > gunRange(s) * 0.55) tier = 2;
    else if (tgt && b.P.tier < 0 && (c.knots >= 28 || b.aggr > 0.6)) tier = 0;
    else if (tgt && (c.knots >= 38 || b.aggr > 0.5)) tier = tgt.tier;
    else if (tgt && b.caution > 0.55 && Math.hypot(tgt.x - s.x, tgt.z - s.z) > gunRange(s) * 0.6) tier = 2;
    else if (!tgt && s.cls === 'skiff' && b.noContactT > 4) tier = 0;
    if (b.hasDest && w.beacons.length && !tgt) tier = 1;
    if (tier === 2 && w.theater.hazard && w.theater.hazard.kind === 'bolt') tier = 1;     // lightning hunts the stratosphere
    if (tier !== s.tierCmd) { s.tierCmd = tier; b.tierT = 3.5; }
  }
  // utilities
  const rec = w.time - s.lastHitT < 3.5;
  s.wantDC = (s.fireT[0] > 0 || s.fireT[1] > 0 || s.leak > 0 || s.rudderOff > 0 || s.turretOff[0] > 0 || s.turretOff[1] > 0) && s.dcCd <= 0;
  if (s.pressure > (b.aggr > 0.6 ? 95 : 88)) s.wantVent = true;
  const u = c.utility[0];
  if (u && s.utilCd <= 0) {
    if (u.id === 'shroud' && ((rec && hpf < 0.7) || b.retreat)) s.wantUtil = true;
    else if (u.id === 'radar' && b.noContactT > 6) s.wantUtil = true;
    else if (u.id === 'patch' && hpf < 0.65) s.wantUtil = true;
  }
  if (c.utility[1] && s.odCdT <= 0 && s.pressure < 55 && tgt && (b.retreat || Math.hypot(tgt.x - s.x, tgt.z - s.z) > gunRange(s) * 0.9)) s.wantOD = true;
}

export function think(w, s, dt) {
  const b = s.brain;
  if (b.type === 'cargo') return cargo(w, s, b, dt);
  b.t -= dt; b.tierT -= dt; b.flip -= dt;
  if (b.t <= 0) { b.t = 0.25; plan(w, s, b); }
  if (b.flip <= 0) { b.flip = (5 + (s.id % 5)) * b.P.flip; b.side = -b.side; }
  const c = CLASSES[s.cls];
  const tgt = b.target ? w.byId(b.target) : null;
  const R = gunRange(s);
  let desired = s.h, idx = 5, engaged = false;
  s.want[0] = s.want[1] = s.want[2] = false;

  if (tgt && tgt.alive && w.isSpotted(s.team, tgt)) {
    const dx = tgt.x - s.x, dz = tgt.z - s.z, d = Math.hypot(dx, dz);
    const bearing = Math.atan2(dx, dz);
    if (d < R * 1.08 && !b.retreat) {
      engaged = true;
      let pr = R * (0.5 + 0.4 * b.caution - 0.15 * b.aggr) * b.P.range / 0.8;
      if ((s.cls === 'cruiser' || s.cls === 'battlecruiser') && b.aggr > 0.45) pr = Math.min(pr, s.cls === 'cruiser' ? 620 : 760);
      if (s.cls === 'skiff') pr = Math.min(pr, 1500);
      if (d > pr + 150) { desired = bearing + b.side * b.angle; idx = 5; }
      else if (d < pr - 250) { desired = bearing + Math.PI - b.side * 0.6; idx = 4; }
      else { desired = bearing + b.side * 1.25; idx = 4; }
      const torpR = c.special && c.special.kind === 'torp' ? (c.naval ? c.special.speed * c.special.life * 0.8 : 2300) : 0;      // surface torpedoes run a shorter course
      if (torpR && d < torpR && s.reload[2] <= 0 && Math.abs(tgt.y - s.y) < 150) { desired = bearing; idx = 5; }
      if (b.caution > 0.7) idx = Math.min(idx, 4);
      // fire control with lead
      let t = d / (c.shellSpeed * 0.85), px = tgt.x, py = tgt.y, pz = tgt.z;
      const tvx = Math.sin(tgt.h) * tgt.speed, tvz = Math.cos(tgt.h) * tgt.speed;
      for (let k = 0; k < 3; k++) {
        px = tgt.x + tvx * t + b.ex; pz = tgt.z + tvz * t + b.ez; py = tgt.y + tgt.vy * t * 0.5;
        t = solveAim(s.x, s.y + s.H * 0.3, s.z, px, py, pz, c.shellSpeed, w.gravity).t;
      }
      s.aim.x = px; s.aim.y = py; s.aim.z = pz; s.aim.id = tgt.id;
      const clear = !losBlocked(w, s.x, s.y, s.z, tgt.x, tgt.y, tgt.z);
      if (clear && d < R && c.barrels) {
        const rel = Math.abs(Math.sin(angDiff(tgt.h, bearing)));
        const useAP = rel > 0.65 / b.P.ap && d < R * 0.8 && tgt.cls !== 'skiff';
        s.want[useAP ? 1 : 0] = true;
      }
      if (c.special && clear) {
        if (c.special.kind === 'arc') { if (d < c.special.range * s.st.rangeMul) s.want[2] = true; }
        else if (c.special.kind === 'torp' && d < torpR && Math.abs(tgt.y - s.y) < 90) {
          const tt = d / c.special.speed;
          const ta = Math.atan2(tgt.x + tvx * tt - s.x, tgt.z + tvz * tt - s.z);
          if (Math.abs(angDiff(ta, s.h)) < 0.045) s.want[2] = true;
        }
      }
    } else if (b.retreat) {
      desired = Math.atan2(b.dest.x - s.x, b.dest.z - s.z); idx = 5;
    } else if (b.hasDest) { desired = Math.atan2(b.dest.x - s.x, b.dest.z - s.z); idx = 5; }
    else { desired = bearing; idx = 5; }
  } else if (b.hasDest) {
    const dx = b.dest.x - s.x, dz = b.dest.z - s.z, d = Math.hypot(dx, dz);
    desired = Math.atan2(dx, dz);
    idx = d < 320 ? 2 : 5;
    if (d < 320 && b.retreat) idx = 1;
  }
  // evasive weave when no solid plan
  if (!engaged) desired += Math.sin(w.time * 0.7 + b.phase) * 0.05;

  // arena edge and island avoidance override
  if (Math.abs(s.x) > ARENA - 350 || Math.abs(s.z) > ARENA - 350) desired = Math.atan2(-s.x, -s.z);
  const av = avoid(w, s);
  if (av) { desired = s.h + av.sign * (0.5 + 1.4 * av.urg); if (av.urg > 0.6) idx = Math.min(idx, 3); }
  for (let i = 0; i < w.hazards.length; i++) {                       // a warning column: run clear of it
    const hz = w.hazards[i];
    if ((hz.k === 'bolt' && s.y < 380) || hz.team === s.team) continue;
    const dx = s.x - hz.x, dz = s.z - hz.z;
    if (Math.hypot(dx, dz) < hz.r + 170 + s.L * 0.4 && hz.T - hz.t > 0.25) { desired = Math.atan2(dx, dz); idx = Math.max(idx, 4); break; }
  }
  // scraping an island: peel away from it for a few seconds instead of pushing on toward the destination
  if (s.crashCd > 1.2 && !(b.unstick > 0)) {
    let bi = null, bd = 1e18;
    for (let i = 0; i < w.islands.length; i++) { const o = w.islands[i], d = Math.hypot(o.x - s.x, o.z - s.z) - o.r; if (d < bd) { bd = d; bi = o; } }
    if (bi) { b.unstick = 7; b.escape = Math.atan2(s.x - bi.x, s.z - bi.z) + (s.id % 2 ? 0.55 : -0.55); }
  }
  if (b.unstick > 0) {                                  // first back off (a stopped hull cannot steer), then turn away
    b.unstick -= dt;
    if (b.unstick > 4) { desired = s.h; idx = 0; } else { desired = b.escape; idx = Math.min(idx, 3); }
  }
  const err = steerTo(s, desired);
  if (Math.abs(err) > 1.4 && c.knots < 30) idx = Math.min(idx, 3);
  setThrottleIdx(s, idx);
}

function cargo(w, s, b, dt) {
  const m = w.mode;
  const zt = s.z + m.dir * 700;
  const xt = m.pathX(zt);
  let desired = Math.atan2(xt - s.x, zt - s.z);
  const av = avoid(w, s);
  if (av) desired = s.h + av.sign * (0.4 + 1.2 * av.urg);
  steerTo(s, desired);
  setThrottleIdx(s, 5);
  s.tierCmd = 1;
}
