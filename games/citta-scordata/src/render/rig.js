/** Skeletons on the CPU: clips are sampled as rotations relative to the parent bone, so they can be layered and masked. */
export const qmul = (o, a, b) => { const ax = a[0], ay = a[1], az = a[2], aw = a[3], bx = b[0], by = b[1], bz = b[2], bw = b[3]; o[0] = aw * bx + ax * bw + ay * bz - az * by; o[1] = aw * by - ax * bz + ay * bw + az * bx; o[2] = aw * bz + ax * by - ay * bx + az * bw; o[3] = aw * bw - ax * bx - ay * by - az * bz; return o; };
export const qrot = (o, q, v) => { const x = q[0], y = q[1], z = q[2], w = q[3], tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]), a = v[0], b = v[1], c = v[2]; o[0] = a + w * tx + y * tz - z * ty; o[1] = b + w * ty + z * tx - x * tz; o[2] = c + w * tz + x * ty - y * tx; return o; };
export const qaxis = (o, x, y, z, a) => { const s = Math.sin(a / 2); o[0] = x * s; o[1] = y * s; o[2] = z * s; o[3] = Math.cos(a / 2); return o; };
export const qconj = (o, q) => { o[0] = -q[0]; o[1] = -q[1]; o[2] = -q[2]; o[3] = q[3]; return o; };
export function qnlerp(o, a, b, t) { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -t : t, k = 1 - t; const x = a[0] * k + b[0] * s, y = a[1] * k + b[1] * s, z = a[2] * k + b[2] * s, w = a[3] * k + b[3] * s, l = 1 / Math.hypot(x, y, z, w); o[0] = x * l; o[1] = y * l; o[2] = z * l; o[3] = w * l; return o; }
/** Shortest rotation taking unit a to unit b. */
export function qfrom(o, a, b) { const w = 1 + a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; if (w < 1e-4) return qaxis(o, 1, 0, 0, Math.PI); o[0] = a[1] * b[2] - a[2] * b[1]; o[1] = a[2] * b[0] - a[0] * b[2]; o[2] = a[0] * b[1] - a[1] * b[0]; o[3] = w; const l = 1 / Math.hypot(o[0], o[1], o[2], o[3]); for (let i = 0; i < 4; i++) o[i] *= l; return o; }

export class Pose {
  constructor(n) { this.n = n; this.q = Array.from({ length: n }, () => new Float32Array([0, 0, 0, 1])); this.t = Array.from({ length: n }, () => new Float32Array(3)); this.s = new Float32Array(n).fill(1); }
  copy(p) { for (let i = 0; i < this.n; i++) { this.q[i].set(p.q[i]); this.t[i].set(p.t[i]); this.s[i] = p.s[i]; } return this; }
  /** Goes towards p by k; mask: optional weight per bone. */
  mix(p, k, mask) { for (let i = 0; i < this.n; i++) { const w = mask ? mask[i] * k : k; if (w <= 0) continue; qnlerp(this.q[i], this.q[i], p.q[i], w); for (let j = 0; j < 3; j++) this.t[i][j] += (p.t[i][j] - this.t[i][j]) * w; this.s[i] += (p.s[i] - this.s[i]) * w; } return this; }
}

const A = new Float32Array(4), B = new Float32Array(4), V = new Float32Array(3);
/** u: 0..1 through the clip. moved: bones that carry an offset (default: the list in the clip). */
export function samplePose(out, clip, u, moved) {
  const last = clip.f - 1, x = (clip.loop ? ((u % 1) + 1) % 1 : Math.min(1, Math.max(0, u))) * last, i = Math.min(last, Math.floor(x)), j = Math.min(last, i + 1), k = x - i, n = out.n, q = clip.q, w = n * 4;
  for (let b = 0; b < n; b++) { const a0 = i * w + b * 4, b0 = j * w + b * 4; for (let c = 0; c < 4; c++) { A[c] = q[a0 + c]; B[c] = q[b0 + c]; } qnlerp(out.q[b], A, B, k); out.t[b][0] = out.t[b][1] = out.t[b][2] = 0; out.s[b] = 1; }
  const mv = moved || clip.mv; if (mv && clip.t) { const m = mv.length * 3; mv.forEach((b, c) => { for (let d = 0; d < 3; d++) { const p = clip.t[i * m + c * 3 + d]; out.t[b][d] = p + (clip.t[j * m + c * 3 + d] - p) * k; } }); }
  if (clip.sc && clip.s) { const m = clip.sc.length; clip.sc.forEach((b, c) => { const p = clip.s[i * m + c]; out.s[b] = p + (clip.s[j * m + c] - p) * k; }); }
  return out;
}

/** World (model space) rotations and joints from local ones. */
export class Skeleton {
  constructor(pack) { this.names = pack.bones; this.n = pack.bones.length; this.parent = pack.parent; this.rest = pack.rest; this.at = Object.fromEntries(pack.bones.map((b, i) => [b, i])); this.W = Array.from({ length: this.n }, () => new Float32Array([0, 0, 0, 1])); this.P = Array.from({ length: this.n }, () => new Float32Array(3)); this.data = new Float32Array(this.n * 8); }
  one(pose, i) {
    const q = this.parent[i], r = this.rest; if (q < 0) { this.W[i].set(pose.q[i]); for (let c = 0; c < 3; c++) this.P[i][c] = r[i * 3 + c] + pose.t[i][c]; return; }
    qmul(this.W[i], this.W[q], pose.q[i]); for (let c = 0; c < 3; c++) V[c] = r[i * 3 + c] - r[q * 3 + c] + pose.t[i][c]; qrot(V, this.W[q], V); for (let c = 0; c < 3; c++) this.P[i][c] = this.P[q][c] + V[c];
  }
  solve(pose) { for (let i = 0; i < this.n; i++) this.one(pose, i); }
  /** Rows for the shader: rotation, then offset and scale, so that v' = rot(v * s) + offset. */
  write(pose) { const d = this.data, r = this.rest; for (let i = 0; i < this.n; i++) { const o = i * 8, s = pose.s[i]; d.set(this.W[i], o); V[0] = r[i * 3] * s; V[1] = r[i * 3 + 1] * s; V[2] = r[i * 3 + 2] * s; qrot(V, this.W[i], V); d[o + 4] = this.P[i][0] - V[0]; d[o + 5] = this.P[i][1] - V[1]; d[o + 6] = this.P[i][2] - V[2]; d[o + 7] = s; } return d; }
  /** A point given in rest coordinates, carried by bone i; model space. */
  point(o, i, x, y, z) { const r = this.rest; V[0] = x - r[i * 3]; V[1] = y - r[i * 3 + 1]; V[2] = z - r[i * 3 + 2]; qrot(V, this.W[i], V); o[0] = V[0] + this.P[i][0]; o[1] = V[1] + this.P[i][1]; o[2] = V[2] + this.P[i][2]; return o; }
}
