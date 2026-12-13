/* The height field of the world. One function drives the mesh, the props, the rings and the crash test, so what you see is what you hit. */
export const WATER_Y = 2.6;
export const WORLD_R = 1100;          // radius of the playable world
export const MAX_Y = 190;             // ceiling

export function terrainH(x, z) {
  let h =
    Math.sin(x * 0.005 + 1.3) * 7 +
    Math.cos(z * 0.004 + 0.7) * 7 +
    Math.sin((x + z) * 0.011) * 4 +
    Math.cos((x - z) * 0.009) * 4 +
    Math.cos(x * 0.0021 + z * 0.0027) * 10 +
    3;
  // mountain range along the NW-SE diagonal
  const d = (x + z) / Math.SQRT2 - 380;
  const band = Math.exp(-(d * d) / (2 * 230 * 230));
  const ridge = Math.abs(Math.sin(x * 0.02 + z * 0.02 + 1.7)) * (0.6 + 0.4 * Math.sin(x * 0.05 + z * 0.04));
  h += band * (40 + ridge * 70);
  // lone peaks
  h += Math.exp(-((x - 350) ** 2 + (z + 420) ** 2) / (2 * 130 * 130)) * 60;
  h += Math.exp(-((x + 560) ** 2 + (z - 300) ** 2) / (2 * 110 * 110)) * 48;
  return h;
}

/** Height of whatever you would hit: ground or the sea surface. */
export const groundY = (x, z) => Math.max(terrainH(x, z), WATER_Y);
