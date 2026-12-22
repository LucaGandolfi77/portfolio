// Small 2D geometry helpers on the island plane (x, z).
export const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

export function distToSegment(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const len2 = dx * dx + dz * dz;
  let t = len2 > 0 ? ((px - ax) * dx + (pz - az) * dz) / len2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

function sign(px, pz, ax, az, bx, bz) {
  return (px - bx) * (az - bz) - (ax - bx) * (pz - bz);
}

export function pointInTriangle(px, pz, a, b, c) {
  const d1 = sign(px, pz, a.x, a.z, b.x, b.z);
  const d2 = sign(px, pz, b.x, b.z, c.x, c.z);
  const d3 = sign(px, pz, c.x, c.z, a.x, a.z);
  const neg = d1 < 0 || d2 < 0 || d3 < 0;
  const pos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(neg && pos);
}

export function triangleArea(a, b, c) {
  return Math.abs((b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z)) / 2;
}

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
