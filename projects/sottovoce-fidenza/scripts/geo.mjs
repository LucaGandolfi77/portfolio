/** Small planar geometry helpers shared by the build scripts and the tests. Metres, x east, z south. */
export const area2 = (p) => { let a = 0; for (let i = 0, n = p.length; i < n; i += 2) { const j = (i + 2) % n; a += p[i] * p[j + 1] - p[j] * p[i + 1]; } return a; };
export const inside = (p, x, z) => {
  let c = false;
  for (let i = 0, n = p.length, j = n - 2; i < n; j = i, i += 2) {
    if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c;
  }
  return c;
};
export const segDist = (x, z, ax, az, bx, bz) => {
  const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz;
  const t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l)) : 0;
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
};
export const lineDist = (p, x, z) => { let d = Infinity; for (let i = 0; i + 3 < p.length; i += 2) d = Math.min(d, segDist(x, z, p[i], p[i + 1], p[i + 2], p[i + 3])); return d; };
/** Calls f(ix, iz) for every cell of grid g whose centre lies inside polygon p. */
export function fillPoly(g, p, f) {
  let z0 = Infinity, z1 = -Infinity;
  for (let i = 1; i < p.length; i += 2) { z0 = Math.min(z0, p[i]); z1 = Math.max(z1, p[i]); }
  for (let iz = Math.max(0, Math.floor((z0 - g.z) / g.s)); iz <= Math.min(g.h - 1, Math.ceil((z1 - g.z) / g.s)); iz++) {
    const z = g.z + (iz + 0.5) * g.s, xs = [];
    for (let i = 0, n = p.length, j = n - 2; i < n; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z)) xs.push((p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]);
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) for (let ix = Math.max(0, Math.ceil((xs[k] - g.x) / g.s - 0.5)); ix < g.w && g.x + (ix + 0.5) * g.s < xs[k + 1]; ix++) f(ix, iz);
  }
}
/** Same, for the cells within r of a polyline. */
export function fillLine(g, p, r, f) {
  for (let i = 0; i + 3 < p.length; i += 2) {
    const [ax, az, bx, bz] = [p[i], p[i + 1], p[i + 2], p[i + 3]];
    const x0 = Math.max(0, Math.floor((Math.min(ax, bx) - r - g.x) / g.s)), x1 = Math.min(g.w - 1, Math.ceil((Math.max(ax, bx) + r - g.x) / g.s));
    const z0 = Math.max(0, Math.floor((Math.min(az, bz) - r - g.z) / g.s)), z1 = Math.min(g.h - 1, Math.ceil((Math.max(az, bz) + r - g.z) / g.s));
    for (let iz = z0; iz <= z1; iz++) for (let ix = x0; ix <= x1; ix++) if (segDist(g.x + (ix + 0.5) * g.s, g.z + (iz + 0.5) * g.s, ax, az, bx, bz) <= r) f(ix, iz);
  }
}
