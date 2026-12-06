/* Italy 3D Flight Sim — map projection (pure)
 *
 * Spherical Lambert conformal conic with standard parallels 37° and 45°, centred on
 * 42°N 12.5°E. Over Italy its scale error stays under about 0.5 %, so distances in the
 * game match real distances. One world unit is `METRES_PER_UNIT` metres on the ground;
 * +x is east and +z is south, as in three.js.
 */

const R = 6371008.8;
const RAD = Math.PI / 180;
const PHI1 = 37 * RAD, PHI2 = 45 * RAD, PHI0 = 42 * RAD, LAMBDA0 = 12.5 * RAD;

export const METRES_PER_UNIT = 30;
/* Projected metres at the centre of the map, and its size in chunks of CHUNK_UNITS. */
export const MAP_CENTRE = { x: 8900, y: -72300 };
export const CHUNK_UNITS = 825;
export const MAP_CHUNKS = { cols: 44, rows: 54 };

const N = Math.log(Math.cos(PHI1) / Math.cos(PHI2))
  / Math.log(Math.tan(Math.PI / 4 + PHI2 / 2) / Math.tan(Math.PI / 4 + PHI1 / 2));
const F = Math.cos(PHI1) * Math.pow(Math.tan(Math.PI / 4 + PHI1 / 2), N) / N;
const rho = phi => R * F / Math.pow(Math.tan(Math.PI / 4 + phi / 2), N);
const RHO0 = rho(PHI0);

/* Longitude and latitude in degrees to projected metres (east, north). */
export function project(lon, lat) {
  const r = rho(lat * RAD), t = N * (lon * RAD - LAMBDA0);
  return { x: r * Math.sin(t), y: RHO0 - r * Math.cos(t) };
}

export function unproject(x, y) {
  const dy = RHO0 - y;
  const r = Math.sign(N) * Math.hypot(x, dy);
  const t = Math.atan2(x, dy);
  return {
    lon: (LAMBDA0 + t / N) / RAD,
    lat: (2 * Math.atan(Math.pow(R * F / r, 1 / N)) - Math.PI / 2) / RAD
  };
}

export const worldFromGeo = (lon, lat) => {
  const p = project(lon, lat);
  return { x: (p.x - MAP_CENTRE.x) / METRES_PER_UNIT, z: -(p.y - MAP_CENTRE.y) / METRES_PER_UNIT };
};

export const geoFromWorld = (x, z) => unproject(x * METRES_PER_UNIT + MAP_CENTRE.x, -z * METRES_PER_UNIT + MAP_CENTRE.y);
