/* How enemies look and move: procedural animation of the named nodes (armR, head, jaw, tail,
   body, figure, flame), a glowing tell on the weapon during every wind-up, and a warning disc on
   the ground for slams, pulses and beams. */
import { glowSprite } from '../engine/fx.js';

export function createEnemyView(assets, def, fx) {
  const h = assets.instance(def.model);
  h.userData.fx = fx;
  return h;
}

const clamp01 = v => Math.max(0, Math.min(1, v));
const ease = t => t * t * (3 - 2 * t);

function tell(rec) {
  if (rec.tellModel !== rec.v.userData.model) { rec.tell = null; rec.tellModel = rec.v.userData.model; }
  if (!rec.tell) {
    rec.tell = glowSprite(0xff8a2a, 1.2, 0);
    rec.tell.userData.keep = true;
    const rig = rec.v.userData.rig;
    const anchor = rig.blade || rig.weapon || rig.hand || rig.jaw || rig.figure || rig.head || rec.v;
    anchor.add(rec.tell);
    rec.tellAnchor = anchor;
  }
  return rec.tell;
}

function marker(rec) {
  if (rec.marker === undefined) {
    const fx = rec.v.userData.fx;
    rec.marker = fx?.markers.find(m => !m.userData.owner) || null;
    if (rec.marker) rec.marker.userData.owner = rec;
  }
  return rec.marker;
}
function freeMarker(rec) {
  if (rec.marker) { rec.marker.visible = false; rec.marker.userData.owner = null; rec.marker = undefined; }
}

export function animateEnemy(rec, dt, time, player) {
  const { e, v } = rec;
  const rig = v.userData.rig || {};
  const rest = n => n?.userData.rest;
  const reset = n => { const r = rest(n); if (r) { n.position.copy(r.pos); n.rotation.copy(r.rot); } };

  for (const n of [rig.armR, rig.armL, rig.head, rig.jaw, rig.tail, rig.body]) reset(n);
  if (rig.figure) reset(rig.figure);
  if (rig.flame) rig.flame.scale.setScalar(1);
  /* placement */
  if (rec.duel) {
    v.position.set(e.x + rec.offX, v.position.y, e.z + rec.offZ);
    if (rig.body) rig.body.rotation.y = e.yaw - v.rotation.y;
  } else if (!rec.npcView || rec.optional) {
    if (!rec.npcView) { v.position.set(e.x, e.y, e.z); v.rotation.y = e.yaw; }
    else if (rig.figure) rig.figure.rotation.y = e.yaw - v.rotation.y;
  }
  if (rec.dormant) { reset(rig.armR); return; }

  const t = e.t;
  const s = e.state;
  const a = e.attack;
  const kind = e.kind;
  const tl = (rig.blade || rig.weapon || rig.hand || rig.jaw || rig.figure) ? tell(rec) : null;
  let tellK = 0;

  /* walking bob */
  if (s === 'chase' || s === 'return') {
    if (rig.body && !e.def.static) rig.body.position.y += Math.abs(Math.sin(time * 8 + e.uid)) * 0.06;
    if (rig.armR) rig.armR.rotation.x += Math.sin(time * 8 + e.uid) * 0.25;
    if (rig.armL) rig.armL.rotation.x -= Math.sin(time * 8 + e.uid) * 0.25;
  }
  if (kind === 'wandering_shade') {
    if (rig.armL) rig.armL.rotation.z = Math.sin(time * 6 + e.uid) * 0.5;
    if (rig.armR) rig.armR.rotation.z = -Math.sin(time * 6 + e.uid) * 0.5;
    if (rig.body) rig.body.position.y += Math.sin(time * 2 + e.uid) * 0.12;
  }
  if (rig.tail) rig.tail.rotation.y += Math.sin(time * 2 + e.uid) * 0.25;
  if (kind === 'apep' && rig.head) { rig.head.rotation.y += Math.sin(time * 1.7) * 0.18; rig.head.rotation.z += Math.sin(time * 1.1) * 0.08; }

  if (s === 'windup' && a) {
    const k = ease(clamp01(t / a.windup));
    tellK = k;
    const tremble = Math.sin(time * 40) * 0.04 * k;
    if (kind === 'ammit_herald') {
      if (a.name === 'tail sweep') { if (rig.tail) rig.tail.rotation.y += -1.2 * k; if (rig.body) rig.body.rotation.y = 0.5 * k; }
      else if (a.kind === 'pulse') { if (rig.body) { rig.body.position.y += 0.8 * k; rig.body.rotation.x = -0.25 * k; } }
      else { if (rig.jaw) rig.jaw.rotation.x = 0.7 * k + tremble; if (rig.head) rig.head.rotation.x = -0.3 * k; if (rig.body) rig.body.position.z -= 0.4 * k; }
    } else if (kind === 'apep') {
      /* the serpent rears back to strike, lifts its coils to lash, opens wide to spit */
      if (a.kind === 'slam') { if (rig.tail) rig.tail.rotation.y += -1.4 * k; if (rig.body) rig.body.rotation.y = 0.6 * k; }
      else if (a.kind === 'pulse' || a.kind === 'sweep') { if (rig.body) rig.body.position.y += 0.7 * k; if (rig.head) rig.head.rotation.x = -0.5 * k; if (rig.jaw) rig.jaw.rotation.x = 0.5 * k; }
      else if (a.kind === 'volley') { if (rig.head) rig.head.rotation.x = -0.35 * k; if (rig.jaw) rig.jaw.rotation.x = 0.8 * k + tremble; }
      else { if (rig.head) { rig.head.rotation.x = -0.6 * k; rig.head.position.z -= 0.5 * k; } if (rig.jaw) rig.jaw.rotation.x = 0.6 * k + tremble; if (rig.body) rig.body.position.y += 0.3 * k; }
    } else if (kind === 'ulyses') {
      if (rig.armR) rig.armR.rotation.x = 2.6 * k; if (rig.armL) rig.armL.rotation.x = 2.6 * k;
      if (rig.flame) rig.flame.scale.setScalar(1 + 0.15 * k);
    } else if (a.kind === 'slam') {
      if (rig.armR) rig.armR.rotation.x = 2.8 * k + tremble;
      if (rig.armL) rig.armL.rotation.x = 2.8 * k;
      if (rig.body) rig.body.rotation.x = -0.15 * k;
    } else {
      if (rig.armR) { rig.armR.rotation.x = 2.2 * k + tremble; rig.armR.rotation.z = (a.arc > 2 ? -0.9 : 0) * k; }
      if (rig.body) rig.body.rotation.x = -0.1 * k;
      if (rig.body) rig.body.position.y -= 0.12 * k;
    }
    /* ground warning */
    const m = (a.kind === 'slam' || a.kind === 'pulse' || a.kind === 'beam' || a.kind === 'sweep') ? marker(rec) : null;
    if (m) {
      m.visible = true;
      m.material.opacity = 0.15 + 0.35 * k;
      if (a.kind === 'beam' || a.kind === 'sweep') {
        const dx = e.tx - e.x, dz = e.tz - e.z, L = a.range + e.radius;
        const len = Math.hypot(dx, dz) || 1;
        m.position.set(e.x + dx / len * L / 2, player.y + 0.06, e.z + dz / len * L / 2);
        m.scale.set(a.width ?? 1, L / 2, 1);
        m.rotation.set(-Math.PI / 2, 0, Math.atan2(dx, dz));
      } else {
        const r = a.range + e.radius;
        m.position.set(e.x, e.y + 0.06, e.z);
        m.scale.set(r, r, 1);
        m.rotation.set(-Math.PI / 2, 0, 0);
      }
    }
  } else freeMarker(rec);

  if (s === 'active' && a) {
    const k = ease(clamp01(t / Math.max(0.05, a.active)));
    tellK = 1 - k;
    if (kind === 'ammit_herald') {
      if (a.name === 'tail sweep') { if (rig.tail) rig.tail.rotation.y += -1.2 + 3 * k; if (rig.body) rig.body.rotation.y = 0.5 - 1.2 * k; }
      else if (a.kind === 'pulse') { if (rig.body) rig.body.position.y += 0.8 * (1 - k); }
      else { if (rig.jaw) rig.jaw.rotation.x = 0.7 * (1 - k); }
    } else if (kind === 'apep') {
      if (a.kind === 'slam') { if (rig.tail) rig.tail.rotation.y += -1.4 + 3.2 * k; if (rig.body) rig.body.rotation.y = 0.6 - 1.3 * k; }
      else if (a.kind === 'pulse') { if (rig.body) rig.body.position.y += 0.7 * (1 - k); }
      else if (a.kind === 'sweep') { if (rig.body) rig.body.position.y += 0.7; if (rig.jaw) rig.jaw.rotation.x = 0.6; }
      else if (a.kind !== 'volley') { if (rig.head) { rig.head.rotation.x = -0.6 + 1.0 * k; rig.head.position.z += 0.6 * k; } if (rig.jaw) rig.jaw.rotation.x = 0.6 * (1 - k); }
    } else if (kind === 'ulyses') {
      if (rig.armR) rig.armR.rotation.x = 2.6 - 3 * k;
    } else if (a.kind === 'slam') {
      if (rig.armR) rig.armR.rotation.x = 2.8 - 3.6 * k;
      if (rig.armL) rig.armL.rotation.x = 2.8 - 3.6 * k;
      if (e.def.id === 'ushabti_warden' || a.name === 'flail spin') v.rotation.y = e.yaw + k * Math.PI * 2;
    } else if (rig.armR) {
      rig.armR.rotation.x = 2.2 - 3.2 * k;
      rig.armR.rotation.z = a.arc > 2 ? -0.9 + 1.8 * k : 0;
    }
  }
  if (s === 'recover' && a) {
    const k = 1 - ease(clamp01(t / a.recover));
    if (rig.armR && kind !== 'ammit_herald') rig.armR.rotation.x = -1.0 * k;
  }
  if (s === 'stagger') {
    const k = Math.sin(clamp01(t / e.staggerDur) * Math.PI);
    if (rig.body) { rig.body.rotation.x = -0.35 * k; rig.body.position.z -= 0.2 * k; }
    if (rig.head) rig.head.rotation.x = -0.4 * k;
    if (rig.armR) rig.armR.rotation.x = 0.8 * k;
    tellK = 0;
    if (tl && e.parried) { tl.material.color.setHex(0xffffff); tl.material.opacity = 0.5 + 0.4 * Math.sin(time * 20); tl.scale.setScalar(1.8); }
  }
  if (s === 'dead' && !rec.npcView) {
    const k = clamp01(t / 1.6);
    v.position.y = e.y - k * 2.2;
    if (rig.body) rig.body.rotation.x = -0.6 * k;
    v.visible = k < 1;
  }
  if (s === 'flee' && rig.body) rig.body.position.y += 0.3;
  if (s === 'feint') {
    const k = Math.sin(clamp01(t / 0.32) * Math.PI);
    if (rig.body) { rig.body.rotation.x = -0.25 * k; rig.body.position.z -= 0.25 * k; }
    if (rig.armR) rig.armR.rotation.x = 1.4 * (1 - k);
  }
  if (s === 'roar') {
    const k = Math.sin(clamp01(t / 1.5) * Math.PI);
    if (rig.jaw) rig.jaw.rotation.x = 0.9 * k;
    if (rig.head) rig.head.rotation.x = -0.5 * k;
    if (rig.body) { rig.body.position.y += 0.5 * k; rig.body.rotation.x = -0.2 * k; }
    if (rig.armR) rig.armR.rotation.x = 2.4 * k;
    if (rig.armL) rig.armL.rotation.x = 2.4 * k;
    if (rig.flame) rig.flame.scale.setScalar(1 + 0.4 * k);
    v.position.x += Math.sin(time * 50) * 0.04 * k;
  }

  if (tl && s !== 'stagger') {
    tl.material.color.setHex(tellK > 0.85 ? 0xfff2c0 : 0xff8a2a);
    tl.material.opacity = tellK * 0.95;
    tl.scale.setScalar(0.6 + tellK * (e.def.boss ? 3.5 : 1.6));
  }
}
