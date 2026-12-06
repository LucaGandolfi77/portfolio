/* Body measurements shared by the procedural mannequin, the procedural garments and the Blender
 * scripts (scripts/build-models.mjs passes them to Blender as JSON). No three.js here.
 * Metres, Y up, facing +Z, feet at y = 0. */

export const JOINTS = {
  neck: 1.47, head: 1.66, hip: 0.98, hipJoint: [0.09, 0.93], shoulder: [0.19, 1.42],
  legLength: 0.93, armLength: 0.62, armSplay: 0.1
};

/* The body silhouette in anchor_torso space (y down from the neck base), radius in x; z is ×DEPTH. */
export const BODY = [
  [0.02, 0.06], [0, 0.07], [-0.035, 0.15], [-0.06, 0.195], [-0.1, 0.19], [-0.17, 0.172], [-0.27, 0.15],
  [-0.39, 0.122], [-0.47, 0.14], [-0.55, 0.162], [-0.62, 0.158]
];
export const DEPTH = 0.72;

export function bodyRadius(y) {
  if (y >= BODY[0][0]) return BODY[0][1];
  for (let i = 1; i < BODY.length; i++) {
    const [y0, r0] = BODY[i - 1], [y1, r1] = BODY[i];
    if (y >= y1) return r0 + (r1 - r0) * (y - y0) / (y1 - y0);
  }
  return BODY[BODY.length - 1][1];
}

/* Where each anchor sits on the standard mannequin (rest pose). */
export const ANCHOR_POSITIONS = {
  anchor_head: [0, JOINTS.head, 0],
  anchor_torso: [0, JOINTS.neck, 0],
  anchor_outerwear: [0, JOINTS.neck, 0],
  anchor_legs: [0, JOINTS.hip, 0],
  anchor_footwear: [0, 0, 0]
};
