/** Where the traveller's joints go, seen from outside. Pure numbers: two-bone arms and legs that really reach pedals and grips. */
const HIP = 0.93, THIGH = 0.43, SHIN = 0.43, SH = 1.37, UP = 0.26, FORE = 0.30, { cos, sin, atan2, acos, hypot, max, min, PI } = Math;
/** Angles [first, second] for two bones a, b reaching (y, z) from the joint; forward is -z. side 1: a knee, -1: an elbow. */
export function reach(y, z, a, b, side) { const D = max(Math.abs(a - b) + 0.01, min(a + b - 0.004, hypot(y, z))), f = atan2(-z, -y), A = acos(max(-1, min(1, (a * a + D * D - b * b) / (2 * a * D)))), B = acos(max(-1, min(1, (a * a + b * b - D * D) / (2 * a * b)))); return [f + side * A, PI - B]; }
/** Height of the lower sole below the hip: the foot turns back by k at the ankle, so heel and toe both count (the same sum as in shade.js). */
export const ANKLE = 0.55, sole = ([h, n], k = ANKLE) => { const a = h - n, f = a * (1 - k); return -THIGH * cos(h) - 0.42 * cos(a) - 0.08 * cos(f) + min(0.17 * sin(f), -0.075 * sin(f)); };
const mixv = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
export function body(b, extra, t, stand) {
  const m = b.mode, leg = (dy, dz, p) => reach(p[0] - HIP - dy, p[1] - dz, THIGH, SHIN, 1), arm = (dy, dz, l, p) => { const y = p[0] - dy - HIP, z = p[1] - dz, c = cos(l), s = sin(l); return reach(y * c - z * s - (SH - HIP), y * s + z * c, UP, FORE, -1); };
  const walk = () => { const v = Math.abs(b.v), am = min(1.5, v / 1.0) * (v > 0.05 ? 1 : 0), run = max(0, min(1, (v - 2) / 1.6)), S = [0, PI].map((o) => { const ph = b.crank + o; return [sin(ph) * (0.42 + 0.12 * run) * min(1.15, am), max(0, sin(ph + 1.8)) * (0.85 + 0.55 * run) * min(1.2, am) + 0.04, -sin(ph) * (0.36 + 0.2 * run) * min(1.2, am), 0.22 + 0.2 * min(1, am) + 0.9 * run]; }); const down = -HIP - min(sole(S[0]), sole(S[1])); return { l: S[0], r: S[1], lean: 0.03 * min(1, am) + 0.13 * run, dy: down + run * 0.05 * Math.abs(cos(b.crank)), dz: 0, w: 0, k: ANKLE }; };
  if (m === 'foot') return walk();
  if (m === 'jet') { const w = walk(), G = [1.012, -0.235], k = min(1, b.alt * 1.5), sw = (o) => [0.10 + 0.07 * sin(t * 1.3 + o) - b.pitch * 0.25, 0.38 + 0.10 * sin(t * 1.1 + o * 2) + b.pitch * 0.5], L = mixv(w.l.slice(0, 2), sw(0), k), R = mixv(w.r.slice(0, 2), sw(1.7), k), h = arm(w.dy * (1 - k), 0, 0, G); return { l: [...L, ...h], r: [...R, ...h], lean: 0, dy: w.dy * (1 - k), dz: 0, w: 0.05, k: ANKLE * (1 - k) + 0.25 * k }; }
  const S = { bike: { dy: 0.098, dz: 0.31, lean: 0.17, g: [1.125, -0.10], s0: [0.0, 0.05], l0: 0.10 }, moped: { dy: -0.045, dz: 0.29, lean: 0.06, g: [1.045, -0.10], s0: [-0.10, 0.27], l0: 0.05 }, kick: { dy: 0.115, dz: 0.03, lean: 0.07, g: [1.075, -0.175], s0: [0.06, 0.02], l0: 0.05 } }[m], q = 1 - stand, dy = S.dy * q + S.s0[0] * stand, dz = S.dz * q + S.s0[1] * stand, lean = S.lean * q + S.l0 * stand;
  let fl, fr; const gl = [0.075, dz - 0.03], gr = [0.075, dz + 0.05];
  if (m === 'bike') { const p = (s) => [extra.bb[1] - 0.17 * s * sin(b.crank) + 0.092, extra.bb[2] - 0.17 * s * cos(b.crank) + 0.055]; fl = mixv(p(-1), gl, stand); fr = mixv(p(1), gr, stand); }
  else if (m === 'moped') { fl = mixv([0.345, -0.11], gl, stand); fr = mixv([0.345, -0.11], gr, stand); }
  else { fl = [0.215, -0.13]; fr = mixv([0.215, 0.17], [0.075, 0.16], stand); }
  const h = arm(dy, dz, lean, S.g); return { l: [...leg(dy, dz, fl), ...h], r: [...leg(dy, dz, fr), ...h], lean, dy, dz, w: 0.05, k: 1 };
}
