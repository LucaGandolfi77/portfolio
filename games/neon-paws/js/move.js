/* Cat locomotion: pure functions on plain objects, no DOM and no Three.js, so it is all unit-tested.
   World: x right, y up, z towards the camera. Heading is the Three.js rotation.y of the model, which looks down -z
   at heading 0, so the facing vector is (-sin h, -cos h). Solid scenery is a list of boxes
   {minx, maxx, minz, maxz, top}: the cat can stand on a box top and is blocked by a side that is too high to step up. */
export const CFG = { walk: 1.15, trot: 3.0, accel: 12, turn: 11, gravity: 20, step: 0.22, radius: 0.17, maxRise: 1.5, maxDrop: 3.5, reach: 1.0, landTime: 0.22, jumpMin: 0.45 };

export const dirOf = (h) => [-Math.sin(h), -Math.cos(h)];
export const headingOf = (dx, dz) => Math.atan2(-dx, -dz);
export function angleDiff(a, b) { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; }

/** Stick (x right, y down, like a screen) -> world direction, relative to the camera yaw (same convention as heading). */
export function camRelative(sx, sy, camYaw) {
  const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw), rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
  return [fx * -sy + rx * sx, fz * -sy + rz * sx];
}

export function createCat(x = 0, z = 0, y = 0, heading = 0) {
  return { x, y, z, heading, speed: 0, vy: 0, grounded: true, jump: null, landT: 0, anim: 'idle', blocked: false };
}

const inBox = (b, x, z, r) => x > b.minx - r && x < b.maxx + r && z > b.minz - r && z < b.maxz + r;

/** Height of the floor under (x, z) counting only boxes whose top is not above `maxY`. */
export function groundAt(boxes, x, z, r = 0, maxY = Infinity) {
  let g = 0;
  for (const b of boxes) if (b.top <= maxY && b.top > g && inBox(b, x, z, r)) g = b.top;
  return g;
}

/** Contextual jump: what the jump button would do right now, or null. This is what drives the on-screen prompt. */
export function offerJump(cat, boxes) {
  if (!cat.grounded || cat.jump) return null;
  const [dx, dz] = dirOf(cat.heading);
  let down = null;
  for (let d = 0.35; d <= CFG.reach + 1e-6; d += 0.15) {
    const px = cat.x + dx * d, pz = cat.z + dz * d;
    const here = groundAt(boxes, px, pz, 0);
    // a box ahead that is higher than a step but within reach: jump up, landing a little way onto it
    for (const b of boxes) {
      const rise = b.top - cat.y;
      if (rise > CFG.step && rise <= CFG.maxRise && inBox(b, px, pz, 0)) {
        const lx = px + dx * 0.3, lz = pz + dz * 0.3;
        const on = inBox(b, lx, lz, 0);
        return { kind: 'up', to: { x: on ? lx : px, y: b.top, z: on ? lz : pz }, rise };
      }
    }
    // the floor falls away just ahead of us: jump down
    if (!down && cat.y - here >= CFG.jumpMin && cat.y - here <= CFG.maxDrop && !boxes.some((b) => inBox(b, px, pz, 0) && b.top > here)) {
      const lx = px + dx * 0.45, lz = pz + dz * 0.45, lg = groundAt(boxes, lx, lz, 0, cat.y + CFG.step);
      down = { kind: 'down', to: { x: lx, y: lg, z: lz }, rise: lg - cat.y };
    }
  }
  return down;
}

export function startJump(cat, offer) {
  if (!offer) return false;
  const dist = Math.hypot(offer.to.x - cat.x, offer.to.z - cat.z);
  const hop = offer.kind === 'hop', arc = hop ? 0.17 : offer.kind === 'up' ? Math.max(0.25, offer.rise * 0.25) + 0.15 : 0.25;
  cat.jump = { t: 0, dur: hop ? 0.4 : Math.max(0.45, Math.min(0.9, 0.35 + dist * 0.3 + Math.abs(offer.rise) * 0.12)), from: { x: cat.x, y: cat.y, z: cat.z }, to: offer.to, arc, kind: offer.kind };
  cat.speed = 0; cat.grounded = false;
  if (dist > 1e-6) cat.heading = headingOf(offer.to.x - cat.x, offer.to.z - cat.z);
  return true;
}

function blockedAt(boxes, x, z, y, r) {
  for (const b of boxes) if (b.top > y + CFG.step && inBox(b, x, z, r)) return true;
  return false;
}

/** One physics step. input = {mx, mz (world direction, length 0..1), jump (edge)}. world = {boxes, bounds?}. Returns events. */
export function step(cat, input, dt, world) {
  const boxes = world.boxes || [], ev = [];
  if (cat.landT > 0) cat.landT = Math.max(0, cat.landT - dt);
  if (cat.jump) {
    const j = cat.jump; j.t += dt / j.dur; const u = Math.min(1, j.t);
    cat.x = j.from.x + (j.to.x - j.from.x) * u; cat.z = j.from.z + (j.to.z - j.from.z) * u;
    cat.y = j.from.y + (j.to.y - j.from.y) * u + 4 * j.arc * u * (1 - u);
    if (j.t >= 1) { cat.jump = null; cat.grounded = true; cat.y = j.to.y; cat.vy = 0; cat.landT = CFG.landTime; ev.push('land'); }
    cat.anim = cat.jump ? (u < 0.5 ? 'jump_up' : 'jump_down') : 'land';
    return ev;
  }
  if (input.jump && cat.grounded && startJump(cat, offerJump(cat, boxes))) { ev.push('jump'); cat.anim = 'jump_up'; return ev; }
  // nothing to jump onto: a happy little hop on the spot, so the button always answers (it only needs a free moment)
  if (input.jump && cat.grounded && cat.landT <= 0 && startJump(cat, { kind: 'hop', to: { x: cat.x, y: cat.y, z: cat.z }, rise: 0 })) { ev.push('hop'); cat.anim = 'jump_up'; return ev; }

  const mag = Math.min(1, Math.hypot(input.mx, input.mz));
  const target = cat.landT > 0 ? 0 : mag < 0.1 ? 0 : mag < 0.62 ? CFG.walk * (0.6 + mag) : CFG.trot * mag;
  cat.speed += (target - cat.speed) * Math.min(1, CFG.accel * dt);
  if (mag >= 0.1 && cat.landT <= 0) {
    const want = headingOf(input.mx, input.mz), d = angleDiff(cat.heading, want);
    const turnRate = CFG.turn * (cat.speed < 0.6 ? 1.5 : 1);
    cat.heading += Math.abs(d) < turnRate * dt ? d : Math.sign(d) * turnRate * dt;
  }
  cat.blocked = false;
  if (cat.speed > 0.02) {
    const [dx, dz] = dirOf(cat.heading), r = CFG.radius, ref = cat.y;
    const nx = cat.x + dx * cat.speed * dt, nz = cat.z + dz * cat.speed * dt;
    if (!blockedAt(boxes, nx, cat.z, ref, r)) cat.x = nx; else cat.blocked = true;
    if (!blockedAt(boxes, cat.x, nz, ref, r)) cat.z = nz; else cat.blocked = true;
    const b = world.bounds;
    if (b) { cat.x = Math.min(b.maxx, Math.max(b.minx, cat.x)); cat.z = Math.min(b.maxz, Math.max(b.minz, cat.z)); }
  }
  // gravity and ground: a step up is free, a drop makes us fall
  const ground = groundAt(boxes, cat.x, cat.z, 0.05, cat.y + CFG.step);
  if (cat.grounded) {
    if (ground > cat.y - 1e-6) cat.y = ground;
    else if (cat.y - ground > CFG.step) { cat.grounded = false; cat.vy = 0; }
    else cat.y = ground;
  }
  if (!cat.grounded) {
    cat.vy -= CFG.gravity * dt; cat.y += cat.vy * dt;
    if (cat.y <= ground) { cat.y = ground; cat.vy = 0; cat.grounded = true; cat.landT = CFG.landTime; ev.push('land'); }
  }
  cat.anim = !cat.grounded ? 'jump_down' : cat.landT > 0 ? 'land' : cat.speed > 2 ? 'trot' : cat.speed > 0.25 ? 'walk' : 'idle';
  return ev;
}

/** Moves a point (the camera) out of any tall box it is inside, along the shortest way, so walls never swallow the view. */
export function pushOut(p, boxes, r = 0.25) {
  for (const b of boxes) {
    if (b.top <= p.y || !inBox(b, p.x, p.z, r)) continue;
    const pl = p.x - (b.minx - r), pr = b.maxx + r - p.x, pu = p.z - (b.minz - r), pd = b.maxz + r - p.z, mn = Math.min(pl, pr, pu, pd);
    if (mn === pl) p.x = b.minx - r; else if (mn === pr) p.x = b.maxx + r; else if (mn === pu) p.z = b.minz - r; else p.z = b.maxz + r;
  }
  return p;
}

/** How much of the way from `a` (the cat) to `b` (the camera) is free: 1 when nothing solid is in between, less when a box cuts the view. */
export function clearView(a, b, boxes, r = 0.16, min = 0.34) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z; let best = 1;
  for (const o of boxes) {
    if (o.top + r <= Math.min(a.y, b.y) || inBox(o, a.x, a.z, r) && a.y < o.top + r) continue;
    let t0 = 0, t1 = 1;
    for (const [p, d, lo, hi] of [[a.x, dx, o.minx - r, o.maxx + r], [a.z, dz, o.minz - r, o.maxz + r], [a.y, dy, -Infinity, o.top + r]]) {
      if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) t0 = 2; continue; }
      const u = (lo - p) / d, v = (hi - p) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));
    }
    if (t0 <= t1 && t0 < best) best = t0;
  }
  return Math.max(min, best);
}
