/**
 * The light of the day. The sun stands where it really stands over Fidenza for that season and hour;
 * colours, haze and weather are painted by eye. Everything here is plain numbers, testable in Node.
 */
import { REGION as R } from '../data/region.js';
const LAT = 44.8665 * Math.PI / 180, D = Math.PI / 180;
export const SEASONS = { spring: 110, summer: 186, autumn: 298, winter: 12 };   // day of the year
export const HOURS = { dawn: 0, morning: 1, noon: 2, golden: 3, dusk: 4, night: 5 };
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), mul = (a, k) => a.map((v) => v * k), lum = (a) => a[0] * 0.21 + a[1] * 0.72 + a[2] * 0.07;
/** Sun direction (x east, y up, z south) and height in degrees, at solar hour t. */
export function sunAt(day, t) {
  const dec = 23.44 * D * Math.sin(2 * Math.PI * (day - 81) / 365), H = (t - 12) * 15 * D, y = Math.sin(LAT) * Math.sin(dec) + Math.cos(LAT) * Math.cos(dec) * Math.cos(H), east = -Math.cos(dec) * Math.sin(H), north = Math.cos(LAT) * Math.sin(dec) - Math.sin(LAT) * Math.cos(dec) * Math.cos(H);
  return { dir: [east, y, -north], deg: Math.asin(y) / D };
}
/** Solar hour of a named moment: the same word means a different clock time in January and in July. */
export function hourOf(season, name) {
  const day = SEASONS[season], dec = 23.44 * D * Math.sin(2 * Math.PI * (day - 81) / 365), half = Math.acos(-Math.tan(LAT) * Math.tan(dec)) / D / 15;
  return { dawn: 12 - half + 0.45, morning: 12 - half * 0.55, noon: 12.3, golden: 12 + half - (half > 7 ? 1.15 : 0.95), dusk: 12 + half + 0.28, night: 22.2 }[name];
}
export function daylight(season, name, weather) {
  const t = hourOf(season, name), { dir, deg } = sunAt(SEASONS[season], t), day = smooth(-7, 9, deg), high = smooth(3, 30, deg);
  const air = 1 / (Math.max(0.02, Math.sin(Math.max(deg, 0.2) * D)) + 0.15 * Math.pow(Math.max(deg, 0.2) + 3.885, -1.253));
  let sun = [0.055, 0.125, 0.30].map((k) => 4.5 * Math.exp(-k * Math.min(air, 11) * 0.82) * smooth(-1.2, 2.5, deg));
  const glow = smooth(-9, -1, deg) * (1 - smooth(1, 16, deg));
  let zen = mix([0.010, 0.017, 0.040], [0.20, 0.35, 0.66], day), hor = mix(mix([0.020, 0.024, 0.042], [0.74, 0.80, 0.86], day), [0.95, 0.60, 0.40], glow * 0.62);
  if (glow) zen = mix(zen, [0.24, 0.27, 0.44], glow * 0.55 * day);
  let fogD = { spring: 0.0006, summer: 0.0008, autumn: 0.0013, winter: 0.0011 }[season], fogH = 90, wet = 0, sat = 0.9, cloud = { spring: 0.42, summer: 0.25, autumn: 0.36, winter: 0.5 }[season], rain = 0, disc = 1;
  const veil = (k, grey, s) => { const g = lum(mix(zen, hor, 0.5)) * grey, c = [g * 0.97, g, g * 1.045]; zen = mix(zen, c, k); hor = mix(hor, mul(c, 1.12), k); sun = mul(mix(sun, Array(3).fill(lum(sun)), k * 0.6), s); };
  if (weather === 'veiled') { veil(0.6, 1.02, 0.42); cloud = 0.85; fogD *= 1.7; sat = 0.86; disc = 0.4; }
  if (weather === 'fog') { veil(0.96, 1.0, 0.05); fogD = season === 'winter' ? 0.030 : 0.021; fogH = 26; cloud = 1; sat = 0.76; wet = 0.35; disc = 0.05; }
  if (weather === 'rain') { veil(0.94, 0.78, 0.035); fogD = 0.0048; fogH = 200; cloud = 1; wet = 1; rain = 1; sat = 0.86; disc = 0; }
  const night = 1 - smooth(-5, 3.5, deg) * (weather === 'fog' || weather === 'rain' ? 0.8 : 1), ny = Math.max(0, dir[1]);
  const bounce = [0.30, 0.255, 0.205].map((a, i) => a * (sun[i] * (0.12 + ny * 0.62) + hor[i] * 0.62)), exp = 0.60 - 0.09 * smooth(12, 45, deg) + 0.75 * (1 - day) + (weather === 'fog' ? 0.10 : weather === 'rain' ? 0.22 : 0) + glow * 0.14;
  return { dir, deg, hour: t, sun, zen, hor, bounce, fog: mix(hor, zen, weather === 'fog' ? 0.3 : 0.18), fogD, fogH, wet, rain, night, sat, cloud, disc, exp, frost: season === 'winter' ? (name === 'dawn' || name === 'morning' ? 1 : 0.35) : 0, green: { spring: 1, summer: 0.82, autumn: 0.5, winter: 0.18 }[season] };
}
/** How high the shadow of the town reaches above every 2 m of ground: roofs swept along the sun. */
export function shadeRaster(sky, dir, out = null) {
  const w = (R.x1 - R.x0) / 2, h = (R.z1 - R.z0) / 2; out ||= new Uint8Array(w * h); const top = new Float32Array(w * h), l = Math.hypot(dir[0], dir[2]);
  if (dir[1] <= 0.004) { out.fill(255); return out; }
  const sx = dir[0] / l, sz = dir[2] / l, tan = dir[1] / l, alongX = Math.abs(sx) >= Math.abs(sz), major = alongX ? sx : sz, slope = (alongX ? sz : sx) / Math.abs(major), fall = 2 / Math.abs(major) * tan, n = alongX ? w : h, m = alongX ? h : w, st = Math.sign(major), at = alongX ? (a, b) => b * w + a : (a, b) => a * w + b;
  for (let q = 1; q < n; q++) { // start on the side of the sun and walk away from it
    const a = st > 0 ? n - 1 - q : q, p = a + st;
    for (let b = 0; b < m; b++) { const f = b + slope, i0 = Math.max(0, Math.min(m - 1, Math.floor(f))), i1 = Math.min(m - 1, i0 + 1), k = f - Math.floor(f), A = at(p, i0), B = at(p, i1), v0 = Math.max(top[A], sky[A] / 5), v1 = Math.max(top[B], sky[B] / 5); top[at(a, b)] = Math.max(0, v0 + (v1 - v0) * k - fall); }
  }
  for (let i = 0; i < out.length; i++) out[i] = Math.min(255, top[i] * 4); return out;
}
/** Pools of light under the street lamps. lamps: [x, z, warmth 0..1, strength] */
export function lampRaster(lamps, sky) {
  const w = (R.x1 - R.x0) / 2, h = (R.z1 - R.z0) / 2, f = new Float32Array(w * h * 3), out = new Uint8Array(w * h * 4), rad = 8;
  for (const [x, z, warm, k] of lamps) {
    const cx = (x - R.x0) / 2, cz = (z - R.z0) / 2, c = mix([1, 0.86, 0.70], [1, 0.66, 0.34], warm);
    for (let j = Math.max(0, Math.floor(cz - rad)); j <= Math.min(h - 1, cz + rad); j++) for (let i = Math.max(0, Math.floor(cx - rad)); i <= Math.min(w - 1, cx + rad); i++) { const d2 = ((i + 0.5 - cx) ** 2 + (j + 0.5 - cz) ** 2) * 4, v = k * 0.62 * Math.max(0, 1 - Math.sqrt(d2) / (rad * 2)) ** 1.4 / (1 + d2 / 22), o = (j * w + i) * 3; f[o] += c[0] * v; f[o + 1] += c[1] * v; f[o + 2] += c[2] * v; }
  }
  void sky; for (let i = 0; i < w * h; i++) { for (let q = 0; q < 3; q++) out[i * 4 + q] = Math.min(255, f[i * 3 + q] * 255); out[i * 4 + 3] = 255; } return out;
}
