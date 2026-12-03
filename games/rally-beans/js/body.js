/* Body space: origin at the midpoint of the shoulders, unit = shoulder width, +x = the player's RIGHT,
   +y = UP. Gestures expressed in this space work at any distance from the camera and any camera size.
   MediaPipe gives image coordinates of the UNMIRRORED frame: the player's right shoulder (landmark 12)
   is at the smaller x. Pure module, no DOM. */

export const LM = {
  NOSE: 0, L_SHOULDER: 11, R_SHOULDER: 12, L_ELBOW: 13, R_ELBOW: 14, L_WRIST: 15, R_WRIST: 16,
  L_PINKY: 17, R_PINKY: 18, L_INDEX: 19, R_INDEX: 20, L_THUMB: 21, R_THUMB: 22, L_HIP: 23, R_HIP: 24
};
/** Landmarks worth smoothing and drawing (upper body). */
export const TRACKED = [0, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24];
const MIN_V = 0.5;

/**
 * @param {Array<{x:number,y:number,z?:number,visibility?:number}>} lm 33 pose landmarks (image-normalised)
 * @param {number} aspect video width / height
 * @param {number} t timestamp in milliseconds
 * @returns {null | {t:number, sw:number, nose, wrist:{L,R}, elbow:{L,R}, shoulders:boolean, hips:boolean}}
 *   each point is {x, y, v} in body space; `sw` is the shoulder width as a fraction of the frame HEIGHT
 *   (a proxy for the distance from the camera: bigger = closer).
 */
export function toFrame(lm, aspect, t) {
  const l = lm && lm[LM.L_SHOULDER], r = lm && lm[LM.R_SHOULDER];
  if (!l || !r) return null;
  const vis = (p) => p.visibility ?? 1;
  if (vis(l) < MIN_V || vis(r) < MIN_V) return null;
  const mx = ((l.x + r.x) / 2) * aspect, my = (l.y + r.y) / 2;
  const sw = Math.hypot((l.x - r.x) * aspect, l.y - r.y);
  if (sw < 0.02) return null;
  const pt = (i) => {
    const p = lm[i];
    return p ? { x: (mx - p.x * aspect) / sw, y: (my - p.y) / sw, v: vis(p) } : { x: 0, y: 0, v: 0 };
  };
  return {
    t, sw,
    nose: pt(LM.NOSE),
    wrist: { L: pt(LM.L_WRIST), R: pt(LM.R_WRIST) },
    elbow: { L: pt(LM.L_ELBOW), R: pt(LM.R_ELBOW) },
    shoulders: true,
    hips: vis(lm[LM.L_HIP] || { visibility: 0 }) >= MIN_V && vis(lm[LM.R_HIP] || { visibility: 0 }) >= MIN_V
  };
}
