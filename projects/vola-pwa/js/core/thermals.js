/* Thermals ("termiche"): columns of warm rising air over sunny ground. Inside one you climb for free and get your breath back. */
import { mulberry32, clamp01 } from './util.js';
import { terrainH, WATER_Y, WORLD_R } from './terrain.js';

export const THERMAL_R = 30;
export const THERMAL_TOP = 150;
export const LIFT_MAX = 11;          // m/s at the core
export const REGEN_MAX = 14;         // stamina per second at the core

export function createThermals(seed = 77, count = 7) {
  const rng = mulberry32(seed), list = [];
  let tries = 0;
  while (list.length < count && tries++ < 400) {
    const a = rng() * Math.PI * 2, r = Math.sqrt(rng()) * WORLD_R * 0.8;
    const x = Math.cos(a) * r, z = Math.sin(a) * r, g = terrainH(x, z);
    if (g < WATER_Y + 2 || g > 40) continue;                                       // over dry, low ground
    if (list.some((t) => Math.hypot(t.x - x, t.z - z) < 160)) continue;
    list.push({ x, z, base: g, top: Math.min(THERMAL_TOP, g + 130) });
  }
  return list;
}

/** Fills `out` = {lift, regen, id} for the bird position (no allocation). id = -1 outside every thermal. */
export function thermalAt(list, x, y, z, out) {
  out.lift = 0; out.regen = 0; out.id = -1;
  for (let i = 0; i < list.length; i++) {
    const t = list[i];
    if (y < t.base || y > t.top) continue;
    const d = Math.hypot(x - t.x, z - t.z);
    if (d >= THERMAL_R) continue;
    const k = 1 - d / THERMAL_R;
    const fade = clamp01((t.top - y) / 25);                                    // thins out under the cloud ceiling
    out.lift = LIFT_MAX * k * k * (0.35 + 0.65 * fade);
    out.regen = REGEN_MAX * k * k;
    out.id = i;
    return out;
  }
  return out;
}
