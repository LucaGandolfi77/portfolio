/* Procedural garments, built from the `shape` data in logic/data.js. Each piece is authored in
 * its anchor's space, exactly like a Blender .glb: side parts named sleeve_/leg_/shoe_/hand_ + _L/_R
 * are moved to the mannequin's side anchors by assets.js so they swing with the walk. */
import * as T from '../../vendor/three.js';
import { GARMENT, COLOUR } from '../logic/data.js';
import { bodyRadius, DEPTH, JOINTS } from './mannequin.js';
import { fabricMaterial, metal, leather, pearl, tulle, flat } from './materials.js';

const SHOULDER = new T.Vector3(JOINTS.shoulder[0], JOINTS.shoulder[1] - JOINTS.neck, 0);   // relative to anchor_torso
const HIP = new T.Vector3(JOINTS.hipJoint[0], JOINTS.hipJoint[1] - JOINTS.hip, 0);         // relative to anchor_legs
const LEGS_IN_TORSO = JOINTS.hip - JOINTS.neck;                                            // anchor_legs y in torso space

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function add(group, geo, mat, name, cast = true) {
  const m = new T.Mesh(geo, mat);
  if (name) m.name = name;
  m.castShadow = cast;
  group.add(m);
  return m;
}

/* A lathe from [y, r] pairs, closed or open at the front, with a per-vertex shaping hook. */
function lathe(profile, { segments = 22, depth = DEPTH, gap = 0, shape } = {}) {
  const pts = profile.map(([y, r]) => new T.Vector2(Math.max(0.001, r), y));
  const geo = new T.LatheGeometry(pts, segments, gap / 2, Math.PI * 2 - gap);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i) * depth;
    if (shape) [x, y, z] = shape(x, y, z);
    p.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/* The torso-shaped body of a top, from the neck to `length`. */
function topProfile(s, ease, opts = {}) {
  const length = opts.length ?? s.length;
  const fitBias = s.fitBias || 1;
  const hipR = bodyRadius(-0.55) * fitBias + ease;
  const out = [];
  const steps = Math.max(10, Math.round(-length / 0.06));
  for (let i = 0; i <= steps; i++) {
    const y = 0.015 + (length - 0.015) * (i / steps);
    let r = y > -0.6 ? bodyRadius(y) * fitBias + ease : hipR;
    if (s.waist) r *= 1 - (1 - s.waist) * (1 - Math.min(1, Math.abs(y + 0.39) / 0.14));
    if (s.belly) r *= 1 + (s.belly - 1) * smooth(-0.05, -0.3, y) * (1 - smooth(-0.75, -1.1, y));
    if (y < -0.55 && s.flare) r = Math.max(r, hipR * (1 + (s.flare - 1) * smooth(-0.55, length, y)));
    out.push([y, r]);
  }
  return out;
}

function shapeVerts(s, tweak, length) {
  const shoulder = s.shoulder || 1;
  return (x, y, z) => {
    if (shoulder !== 1) x *= 1 + (shoulder - 1) * smooth(-0.25, -0.05, y);
    if (s.boxy) {
      const a = Math.atan2(z, x), k = 1 / Math.pow(Math.pow(Math.abs(Math.cos(a)), 4) + Math.pow(Math.abs(Math.sin(a)), 4), 0.25);
      const blend = 0.6;
      x *= 1 + (k - 1) * blend;
      z *= 1 + (k - 1) * blend;
    }
    if (s.asym || tweak === 'decon') y += x * 0.32 * smooth(-0.3, length, y);
    if (s.distress) y += Math.sin(x * 70 + z * 50) * 0.018 * smooth(length + 0.15, length, y);
    return [x, y, z];
  };
}

function collar(g, kind, mat, ease) {
  if (!kind || kind === 'none') return;
  if (kind === 'roll') {
    const t = new T.TorusGeometry(0.072 + ease * 0.5, 0.032, 8, 20);
    t.rotateX(Math.PI / 2);
    t.scale(1, 1, 0.85);
    add(g, t, mat).position.y = 0.03;
  } else if (kind === 'stand') {
    const c = new T.CylinderGeometry(0.068 + ease * 0.4, 0.075 + ease * 0.4, 0.07, 18, 1, true);
    c.scale(1, 1, 0.9);
    add(g, c, mat).position.y = 0.04;
  } else if (kind === 'funnel') {
    const c = new T.CylinderGeometry(0.11 + ease, 0.08 + ease, 0.19, 20, 1, true);
    c.scale(1, 1, 0.92);
    add(g, c, mat).position.y = 0.09;
  } else if (kind === 'hood') {
    const h = new T.SphereGeometry(0.17 + ease, 16, 10, Math.PI * 0.62, Math.PI * 1.76, 0, Math.PI * 0.62);
    h.scale(0.95, 1.05, 1.05);
    add(g, h, mat).position.set(0, 0.12, -0.03);
  } else if (kind === 'bow') {
    for (const sx of [1, -1]) {
      const b = new T.ConeGeometry(0.035, 0.08, 8);
      b.rotateZ(sx * Math.PI / 2);
      add(g, b, mat).position.set(sx * 0.04, -0.03, 0.13);
    }
    const tail = new T.BoxGeometry(0.03, 0.18, 0.006);
    add(g, tail, mat).position.set(0.015, -0.13, 0.14);
  } else if (kind === 'lapel') {
    for (const sx of [1, -1]) {
      const shape = new T.Shape();
      shape.moveTo(0, 0);
      shape.lineTo(0.1, -0.06);
      shape.lineTo(0.07, -0.16);
      shape.lineTo(0.012, -0.36);
      shape.lineTo(-0.005, -0.06);
      const geo = new T.ShapeGeometry(shape);
      geo.scale(sx, 1, 1);
      const m = add(g, geo, mat);
      m.position.set(sx * 0.045, -0.02, bodyRadius(-0.17) * DEPTH + ease + 0.012);
      m.rotation.set(-0.12, sx * 0.25, 0);
    }
  }
}

function sleeves(g, s, mat, ease, segs) {
  if (!s.sleeve || s.sleeve === 'none') return;
  const len = s.sleeve === 'short' ? 0.2 : 0.6;
  const rTop = 0.058 + ease * 0.7, rBot = s.cuffed ? 0.042 : 0.047 + ease * 0.5;
  for (const [side, sx] of [['L', 1], ['R', -1]]) {
    const geo = new T.CylinderGeometry(rTop, rBot, len, Math.max(8, segs - 10), 1, true);
    geo.translate(0, -len / 2 + 0.03, 0);
    const m = add(g, geo, mat, `sleeve_${side}`);
    m.position.set(SHOULDER.x * sx * (s.shoulder || 1), SHOULDER.y, 0);
    m.rotation.z = JOINTS.armSplay * sx;
    if (s.cuffed) {
      const cuff = new T.CylinderGeometry(rBot + 0.004, rBot + 0.004, 0.05, 10);
      const c = add(m, cuff, mat);
      c.position.y = -len + 0.05;
    }
  }
}

function buildTop(g, s, mats, ctx) {
  const outer = ctx.slot === 'outerwear';
  const ease = outer ? 0.04 : s.kind === 'corset' ? 0.006 : 0.012;
  let length = s.length;
  if (!outer && ctx.tweak === 'tucked') length = Math.max(length, -0.5);
  const mat = s.inside ? mats.secondary : mats.primary;
  const body = lathe(topProfile(s, ease, { length }), { segments: ctx.segs, gap: s.open ? 0.42 : 0, depth: outer ? 0.78 : DEPTH, shape: shapeVerts(s, ctx.tweak, length) });
  add(g, body, mat, 'body');
  if (s.open && ctx.slot === 'outerwear') {
    // facings: the inside edge of an open front, in the lining colour
    for (const sx of [1, -1]) {
      const f = new T.BoxGeometry(0.012, -length - 0.06, 0.02);
      add(g, f, mats.trim).position.set(sx * 0.07, length / 2, bodyRadius(-0.3) * 0.78 + ease - 0.01);
    }
  }
  collar(g, s.collar, mat, ease);
  sleeves(g, s, mat, ease, ctx.segs);
  if (s.belt) {
    const belt = new T.TorusGeometry(bodyRadius(-0.39) + ease + 0.008, 0.018, 6, 24);
    belt.rotateX(Math.PI / 2);
    belt.scale(1, 1, 0.8);
    add(g, belt, mat).position.y = -0.4;
  }
  if (s.trim) {
    // braided trim: a thin contrasting rope along the open edges and the hem
    for (const sx of [1, -1]) {
      const rope = new T.CylinderGeometry(0.008, 0.008, -length, 6);
      add(g, rope, mats.trim).position.set(sx * 0.08, length / 2 - 0.02, bodyRadius(-0.3) * 0.78 + ease + 0.004);
    }
    const hem = new T.TorusGeometry(bodyRadius(length) * 1 + ease + 0.004, 0.008, 5, 28);
    hem.rotateX(Math.PI / 2);
    hem.scale(1, 1, 0.78);
    add(g, hem, mats.trim).position.y = length + 0.005;
  }
  if (s.trompe) {
    // trompe-l'œil: lapels and a pocket printed flat on the shirt
    for (const sx of [1, -1]) {
      const p = new T.PlaneGeometry(0.06, 0.26);
      const m = add(g, p, mats.trim, null, false);
      m.position.set(sx * 0.06, -0.17, bodyRadius(-0.17) * DEPTH + ease + 0.004);
      m.rotation.set(-0.15, sx * 0.3, sx * 0.25);
    }
  }
  if (s.inside || ctx.tweak === 'decon') {
    // exposed seams in the other colour
    for (const sx of [1, -1]) {
      const seam = new T.CylinderGeometry(0.004, 0.004, -length - 0.05, 4);
      add(g, seam, mats.trim, null, false).position.set(sx * (bodyRadius(-0.3) + ease + 0.002), length / 2, 0);
    }
  }
  if (ctx.tweak === 'draped') {
    const drape = lathe(topProfile({ ...s, flare: 1.35 }, ease + 0.025, { length: Math.min(length - 0.12, -0.7) }), {
      segments: 10, depth: 0.8, gap: Math.PI * 1.45,
      shape: (x, y, z) => [x, y + x * 0.35, z]
    });
    add(g, drape, mat).rotation.y = 0.6;
  }
  if (s.kind === 'corset') {
    // boning and brass hardware
    const hw = metal('#c49b45', 0.22);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const bone = new T.BoxGeometry(0.006, -length - 0.12, 0.006);
      const r = bodyRadius(-0.39) + ease + 0.004;
      add(g, bone, hw, null, false).position.set(Math.sin(a) * r * 1.05, length / 2 - 0.05, Math.cos(a) * r * DEPTH);
    }
    if (s.keyhole) {
      const ring = new T.TorusGeometry(0.045, 0.008, 8, 24);
      add(g, ring, hw).position.set(0, -0.2, bodyRadius(-0.2) * DEPTH + 0.02);
      const eye = new T.SphereGeometry(0.02, 12, 8);
      eye.scale(1.6, 0.8, 0.5);
      add(g, eye, hw).position.set(0, -0.2, bodyRadius(-0.2) * DEPTH + 0.025);
    }
  }
  if (ctx.collarSecret) {
    // the hidden hit box at the back of the collar (see eggs.js)
    const hit = new T.Mesh(new T.BoxGeometry(0.16, 0.1, 0.08), new T.MeshBasicMaterial({ visible: false }));
    hit.name = 'collar_secret';
    hit.position.set(0, 0.02, -0.1);
    g.add(hit);
  }
}

function buildTrousers(g, s, mats, ctx) {
  const w = s.width || 1;
  const waist = [];
  for (let i = 0; i <= 5; i++) {
    const y = 0.09 - i * 0.04;
    waist.push([y, bodyRadius(y + LEGS_IN_TORSO) + 0.012 + (w - 1) * 0.02]);
  }
  add(g, lathe(waist, { segments: ctx.segs }), mats.primary, 'waist');
  const len = -s.length + HIP.y;      // from the hip joint down
  const rTop = 0.082 + (w - 1) * 0.03, rBot = Math.max(0.045, 0.05 * w * (w > 1.2 ? 1.5 : 1));
  for (const [side, sx] of [['L', 1], ['R', -1]]) {
    const geo = new T.CylinderGeometry(rTop, s.length > -0.5 ? rTop * 1.05 : rBot, len, Math.max(8, ctx.segs - 8), 1, true);
    geo.translate(0, -len / 2 + 0.02, 0);
    if (s.distress) {
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) if (p.getY(i) < -len + 0.1) p.setY(i, p.getY(i) + Math.sin(p.getX(i) * 90) * 0.02);
    }
    const leg = add(g, geo, mats.primary, `leg_${side}`);
    leg.position.set(HIP.x * sx, HIP.y, 0);
    if (s.pockets) {
      const pocket = new T.BoxGeometry(0.03, 0.14, 0.1);
      add(leg, pocket, mats.primary).position.set(sx * (rTop + 0.01), -0.4, 0);
    }
  }
}

function buildSkirt(g, s, mats, ctx) {
  const hipR = 0.168, prof = [];
  if (s.dome) {
    const k = s.flare / 2.5;
    prof.push([0.1, 0.13], [0.02, 0.2], [-0.12, 0.34 * k], [-0.32, 0.44 * k], [-0.55, 0.45 * k], [-0.75, 0.38 * k], [s.length, 0.3 * k], [s.length - 0.01, 0.2]);
  } else {
    prof.push([0.1, 0.13], [0.02, 0.15], [-0.08, hipR]);
    for (let i = 1; i <= 8; i++) {
      const y = -0.08 + (s.length + 0.08) * (i / 8);
      prof.push([y, hipR * (1 + (s.flare - 1) * Math.pow(i / 8, 1.3))]);
    }
  }
  const pleats = s.pleats || 0;
  const geo = lathe(prof, {
    segments: pleats ? pleats * 4 : ctx.segs + 4, depth: 0.82,
    shape: (x, y, z) => {
      if (pleats) {
        const a = Math.atan2(z, x), k = 1 + 0.07 * Math.abs(Math.sin(a * pleats)) * smooth(-0.05, s.length, y);
        x *= k; z *= k;
      }
      if (s.asym || ctx.tweak === 'decon') y += x * 0.4 * smooth(-0.1, s.length, y);
      return [x, y, z];
    }
  });
  add(g, geo, mats.primary, 'skirt');
  if (s.train) {
    // a cathedral train lying on the floor behind
    const floor = -JOINTS.hip + 0.004;
    const geo2 = new T.PlaneGeometry(1, 1, 6, 12);
    const p = geo2.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + 0.5, v = p.getY(i) + 0.5;        // u across, v along
      const width = 0.55 + v * 0.9;
      const z = -0.12 - v * s.train;
      const y = v < 0.12 ? s.length + (floor - s.length) * (v / 0.12) : floor;
      p.setXYZ(i, (u - 0.5) * width, y, z);
    }
    geo2.computeVertexNormals();
    add(g, geo2, mats.primary, 'train', false);
  }
}

function buildShoe(g, s, ctx) {
  const mat = leather(COLOUR[s.colour]?.hex || '#111');
  const sole = s.sole || 0.02;
  for (const [side, sx] of [['L', 1], ['R', -1]]) {
    const shoe = new T.Group();
    shoe.name = `shoe_${side}`;
    shoe.position.set(HIP.x * sx, 0, 0);
    g.add(shoe);
    const lift = (s.heel || 0) * 0.5;
    const base = new T.BoxGeometry(0.088, sole + 0.012, 0.25);
    add(shoe, base, flat('#1a1a1a')).position.set(0, (sole + 0.012) / 2, 0.05);
    const upper = new T.SphereGeometry(0.05, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    upper.scale(0.95, 0.9, 2.5);
    add(shoe, upper, mat).position.set(0, sole + 0.012, 0.05 + lift * 0.2);
    if (s.heel) add(shoe, new T.BoxGeometry(0.03, s.heel, 0.03), mat).position.set(0, s.heel / 2, -0.06);
    if (s.toe === 'point') {
      const toe = new T.ConeGeometry(0.035, 0.12, 8);
      toe.rotateX(Math.PI / 2);
      toe.scale(1, 0.5, 1);
      add(shoe, toe, mat).position.set(0, sole + 0.02, 0.2);
    } else if (s.toe === 'split') {
      for (const tx of [-0.022, 0.026]) {
        const t = new T.CapsuleGeometry(0.018 + (tx < 0 ? 0.004 : 0), 0.05, 4, 8);
        t.rotateX(Math.PI / 2);
        add(shoe, t, mat).position.set(tx, sole + 0.025, 0.16);
      }
    } else if (s.toe === 'open') {
      for (const z of [0.0, 0.1]) {
        const strap = new T.TorusGeometry(0.045, 0.006, 4, 12, Math.PI);
        add(shoe, strap, mat).position.set(0, sole + 0.012, z);
      }
    }
    if (s.shaft) {
      const shaft = new T.CylinderGeometry(0.058, 0.052, s.shaft, 12, 1, true);
      add(shoe, shaft, mat).position.set(0, sole + 0.04 + s.shaft / 2, -0.01);
    }
  }
}

function buildAccessory(g, s, mats, ctx) {
  if (s.kind === 'pearls') {
    const per = 34, geo = new T.SphereGeometry(0.011, 6, 5);
    const inst = new T.InstancedMesh(geo, pearl(), per * s.strands);
    const m = new T.Matrix4();
    let k = 0;
    for (let st = 0; st < s.strands; st++) {
      const drop = 0.06 + st * 0.065, r = 0.11 + st * 0.012;
      for (let i = 0; i < per; i++) {
        const a = (i / per) * Math.PI * 2;
        const front = Math.max(0, Math.cos(a));
        const y = -0.02 - drop * front * front;
        const rr = Math.max(r, bodyRadius(y) + 0.02);
        m.makeTranslation(Math.sin(a) * rr, y, Math.cos(a) * rr * DEPTH + 0.02 * front);
        inst.setMatrixAt(k++, m);
      }
    }
    inst.castShadow = true;
    g.add(inst);
  } else if (s.kind === 'chainbelt') {
    const per = 36, geo = new T.TorusGeometry(0.012, 0.003, 4, 8);
    const inst = new T.InstancedMesh(geo, metal('#c49b45', 0.3), per);
    const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler();
    const r = bodyRadius(-0.45) + 0.05;
    for (let i = 0; i < per; i++) {
      const a = (i / per) * Math.PI * 2;
      e.set(0, a, i % 2 ? Math.PI / 2 : 0);
      q.setFromEuler(e);
      m.compose(new T.Vector3(Math.sin(a) * r, -0.46 - Math.max(0, Math.cos(a)) * 0.04, Math.cos(a) * r * 0.82), q, new T.Vector3(1, 1, 1));
      inst.setMatrixAt(i, m);
    }
    g.add(inst);
  } else if (s.kind === 'hat') {
    const felt = fabricMaterial('melton', ctx.colour2);
    add(g, new T.CylinderGeometry(0.1, 0.115, 0.13, 20), felt).position.y = 0.1;
    add(g, new T.CylinderGeometry(s.brim, s.brim, 0.008, 28), felt).position.y = 0.05;
  } else if (s.kind === 'collar') {
    const hw = metal('#c49b45', 0.2);
    for (let i = 0; i < 4; i++) {
      const t = new T.TorusGeometry(0.075 + i * 0.012, 0.009, 8, 24);
      t.rotateX(Math.PI / 2);
      t.scale(1, 1, 0.9);
      add(g, t, hw).position.y = 0.11 - i * 0.03;
    }
    if (s.ribs) {
      for (let i = 0; i < 4; i++) {
        for (const sx of [1, -1]) {
          const y = -0.1 - i * 0.07;
          const r = bodyRadius(y) + 0.02;
          const curve = new T.CatmullRomCurve3([
            new T.Vector3(0.01 * sx, y + 0.02, r * DEPTH + 0.01),
            new T.Vector3(r * 0.75 * sx, y - 0.02, r * DEPTH * 0.75),
            new T.Vector3(r * 1.02 * sx, y - 0.06, 0)
          ]);
          add(g, new T.TubeGeometry(curve, 10, 0.007, 5), hw);
        }
      }
      add(g, new T.BoxGeometry(0.02, 0.32, 0.01), hw).position.set(0, -0.25, bodyRadius(-0.25) * DEPTH + 0.025);
    }
  } else if (s.kind === 'veil') {
    const v = new T.CylinderGeometry(0.11, 0.55, 1.25, 24, 1, true, Math.PI * 0.55, Math.PI * 0.9);
    add(g, v, tulle(), null, false).position.set(0, -0.48, -0.06);
    add(g, new T.SphereGeometry(0.115, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2.2), tulle(), null, false).position.y = 0.02;
  } else if (s.kind === 'bag') {
    const hand = new T.Group();
    hand.name = 'hand_R';
    const hx = -(SHOULDER.x + Math.sin(JOINTS.armSplay) * JOINTS.armLength), hy = SHOULDER.y - JOINTS.armLength - 0.05;
    hand.position.set(hx, hy, 0);
    const mat = leather(COLOUR[ctx.colour2]?.hex || '#b08a5a');
    const size = s.big ? [0.36, 0.3, 0.14] : [0.28, 0.24, 0.1];
    add(hand, new T.BoxGeometry(...size), mat).position.set(-0.02, -0.17, 0);
    const handle = new T.TorusGeometry(0.07, 0.008, 6, 14, Math.PI);
    add(hand, handle, mat).position.set(-0.02, -0.03, 0);
    g.add(hand);
  } else if (s.kind === 'harness') {
    const strap = leather('#121212');
    for (const y of [-0.16, -0.36]) {
      const t = new T.TorusGeometry(bodyRadius(y) + 0.03, 0.008, 4, 24);
      t.rotateX(Math.PI / 2);
      t.scale(1, 1, DEPTH + 0.06);
      add(g, t, strap).position.y = y;
    }
    for (const sx of [1, -1]) {
      const s2 = new T.BoxGeometry(0.025, 0.46, 0.006);
      const m = add(g, s2, strap);
      m.position.set(0.05 * sx, -0.24, bodyRadius(-0.2) * DEPTH + 0.035);
      m.rotation.z = 0.32 * sx;
    }
  }
}

/* Which fabric/colour each slot wears, from the look's two fabrics and two colours. */
export function slotMaterials(look) {
  const outer = GARMENT[look.outerwear];
  const P = { fabric: look.fabric, colour: look.colour }, S = { fabric: look.fabric2, colour: look.colour2 };
  const hasOuter = !!outer?.shape;
  const suit = hasOuter && (outer.tags.includes('tailoring') || outer.tags.includes('tweed'));
  const pick = slot => slot === 'outerwear' ? P : slot === 'base' ? (hasOuter ? S : P) : slot === 'bottoms' ? (suit ? P : S) : S;
  return slot => {
    const a = pick(slot), b = a === P ? S : P;
    return {
      primary: fabricMaterial(a.fabric, a.colour), secondary: fabricMaterial(b.fabric, b.colour),
      trim: flat(COLOUR[b.colour]?.hex || '#ccc'), hardware: metal()
    };
  };
}

/* Build the procedural piece for a garment id in a look. Returns null for "none". */
export function buildGarment(id, look, { segs = 22 } = {}) {
  const def = GARMENT[id];
  if (!def?.shape) return null;
  const g = new T.Group();
  g.name = id;
  const mats = slotMaterials(look)(def.slot);
  const ctx = { slot: def.slot, tweak: look.tweak, segs, colour: look.colour, colour2: look.colour2, collarSecret: !!def.collarSecret };
  const s = def.shape;
  if (s.kind === 'top' || s.kind === 'corset') buildTop(g, s, mats, ctx);
  else if (s.kind === 'trousers') buildTrousers(g, s, mats, ctx);
  else if (s.kind === 'skirt') buildSkirt(g, s, mats, ctx);
  else if (s.kind === 'shoe') buildShoe(g, s, ctx);
  else buildAccessory(g, s, mats, ctx);
  return g;
}
