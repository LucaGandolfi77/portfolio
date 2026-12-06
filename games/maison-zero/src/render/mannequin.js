/* The procedural mannequin. Its node graph is the drop-in contract a Blender mannequin must match:
 * anchor_head, anchor_torso, anchor_outerwear, anchor_legs, anchor_footwear, pivot_leg_L/R,
 * pivot_arm_L/R and the side anchors inside the pivots. Y up, facing +Z, feet at y = 0. */
import * as T from '../../vendor/three.js';
import { mannequinSkin } from './materials.js';

import { JOINTS, BODY, DEPTH, bodyRadius } from './body.js';
export { JOINTS, BODY, DEPTH, bodyRadius };

const node = (name, x = 0, y = 0, z = 0) => {
  const o = new T.Object3D();
  o.name = name;
  o.position.set(x, y, z);
  return o;
};

export function buildMannequin({ finish = 'matte', segments = 22 } = {}) {
  const skin = mannequinSkin(finish);
  const root = new T.Group();
  root.name = 'mannequin';
  const mesh = (geo, parent, x = 0, y = 0, z = 0) => {
    const m = new T.Mesh(geo, skin);
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m);
    return m;
  };

  // torso: a lathe through the body profile, from the crotch to the neck
  const pts = [[-0.62, 0.02], ...BODY.slice().reverse()].map(([y, r]) => new T.Vector2(r * 0.94, y));
  const torso = new T.LatheGeometry(pts, segments);
  torso.scale(1, 1, DEPTH);
  mesh(torso, root, 0, JOINTS.neck, 0);
  // neck and head (an egg, faceless)
  mesh(new T.CylinderGeometry(0.045, 0.055, 0.12, 12), root, 0, JOINTS.neck + 0.06, 0);
  const head = new T.SphereGeometry(0.1, segments, Math.round(segments * 0.7));
  head.scale(0.92, 1.18, 1.02);
  mesh(head, root, 0, JOINTS.head, 0.01);

  for (const [side, sx] of [['L', 1], ['R', -1]]) {
    const leg = node(`pivot_leg_${side}`, JOINTS.hipJoint[0] * sx, JOINTS.hipJoint[1], 0);
    root.add(leg);
    const thigh = new T.CylinderGeometry(0.068, 0.04, 0.86, 12);
    thigh.translate(0, -0.43, 0);
    mesh(thigh, leg);
    const foot = new T.BoxGeometry(0.075, 0.05, 0.22);
    foot.translate(0, 0.025, 0.05);
    mesh(foot, leg, 0, -JOINTS.legLength, 0);
    leg.add(node(`anchor_legs_${side}`));
    leg.add(node(`anchor_footwear_${side}`, 0, -JOINTS.legLength, 0));

    const arm = node(`pivot_arm_${side}`, JOINTS.shoulder[0] * sx, JOINTS.shoulder[1], 0);
    arm.rotation.z = JOINTS.armSplay * sx;
    root.add(arm);
    const upper = new T.CylinderGeometry(0.042, 0.03, JOINTS.armLength, 10);
    upper.translate(0, -JOINTS.armLength / 2, 0);
    mesh(upper, arm);
    const hand = new T.SphereGeometry(0.038, 10, 8);
    hand.scale(0.7, 1.4, 1);
    mesh(hand, arm, 0, -JOINTS.armLength - 0.04, 0);
    arm.add(node(`anchor_arm_${side}`));
  }
  root.add(node('anchor_head', 0, JOINTS.head, 0));
  root.add(node('anchor_torso', 0, JOINTS.neck, 0));
  root.add(node('anchor_outerwear', 0, JOINTS.neck, 0));
  root.add(node('anchor_legs', 0, JOINTS.hip, 0));
  root.add(node('anchor_footwear', 0, 0, 0));
  root.userData.procedural = true;
  return root;
}

export const ANCHORS = ['anchor_head', 'anchor_torso', 'anchor_outerwear', 'anchor_legs', 'anchor_footwear'];
export const PIVOTS = ['pivot_leg_L', 'pivot_leg_R', 'pivot_arm_L', 'pivot_arm_R'];

/* Index a mannequin's named nodes (procedural or glTF). Missing anchors are created at the
 * standard positions so a sparse .glb still works. */
export function indexRig(root) {
  const rig = {};
  root.traverse(o => { if (o.name) rig[o.name] = o; });
  const fallback = { anchor_head: JOINTS.head, anchor_torso: JOINTS.neck, anchor_outerwear: JOINTS.neck, anchor_legs: JOINTS.hip, anchor_footwear: 0 };
  for (const a of ANCHORS) if (!rig[a]) { rig[a] = node(a, 0, fallback[a], 0); root.add(rig[a]); }
  for (const side of ['L', 'R']) {
    const sx = side === 'L' ? 1 : -1;
    if (!rig[`pivot_leg_${side}`]) { rig[`pivot_leg_${side}`] = node(`pivot_leg_${side}`, 0.09 * sx, 0.93, 0); root.add(rig[`pivot_leg_${side}`]); }
    if (!rig[`pivot_arm_${side}`]) { rig[`pivot_arm_${side}`] = node(`pivot_arm_${side}`, 0.19 * sx, 1.42, 0); root.add(rig[`pivot_arm_${side}`]); }
    for (const [name, parent, y] of [[`anchor_legs_${side}`, `pivot_leg_${side}`, 0], [`anchor_footwear_${side}`, `pivot_leg_${side}`, -JOINTS.legLength], [`anchor_arm_${side}`, `pivot_arm_${side}`, 0]]) {
      if (!rig[name]) { rig[name] = node(name, 0, y, 0); rig[parent].add(rig[name]); }
    }
  }
  return rig;
}
