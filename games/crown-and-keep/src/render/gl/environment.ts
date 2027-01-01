/**
 * What shiny things reflect: a small panorama in high dynamic range, painted from the light of the day (sky, clouds, the glow around
 * the sun, a dark line of woods, the lit ground). Every smaller copy is blurred as much as a rougher surface would blur it.
 */
import { DataTexture, DataUtils, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, RepeatWrapping } from 'three';
import { globals } from './shading';

const W = 64;
const H = 32;
type Panorama = Float32Array;

const direction = (x: number, y: number, w: number, h: number): [number, number, number] => {
  const a = ((x + 0.5) / w) * 2 * Math.PI;
  const e = ((y + 0.5) / h - 0.5) * Math.PI;
  return [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)];
};
const smooth = (a: number, lo: number, hi: number): number => {
  const t = Math.min(1, Math.max(0, (a - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
};

function paint(): Panorama {
  const sun = globals.uSun.value;
  const { uSunCol, uSky, uGround } = globals;
  const [light, sky, ground] = [uSunCol.value.toArray(), uSky.value.toArray(), uGround.value.toArray()];
  const out = new Float32Array(W * H * 3);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const [dx, dy, dz] = direction(x, y, W, H);
      const near = Math.max(0, dx * sun.x + dy * sun.y + dz * sun.z);
      const cloud = smooth(Math.sin(dx * 5 + 1) * Math.sin(dz * 6 + dx * 2) + Math.sin(dy * 9 + dx * 4) * 0.5, 0.1, 0.9) * smooth(dy, 0.05, 0.3);
      const woods = smooth(0.1 + 0.05 * Math.sin(dx * 11) + 0.04 * Math.sin(dz * 17), dy - 0.03, dy + 0.03);
      for (let c = 0; c < 3; c++) {
        const high = sky[c]! * (1.5 - 0.5 * smooth(dy, 0, 0.7)) + light[c]! * (0.45 * cloud + 0.5 * near ** 6 + 5 * near ** 90);
        const low = ground[c]! * (1 + light[c]! * 0.9);
        out[(y * W + x) * 3 + c] = dy < 0 ? low : high * (1 - woods) + ground[c]! * 0.45 * woods;
      }
    }
  return out;
}

/** The panorama as seen by a surface whose highlight is `power` sharp. */
function blur(from: Panorama, w: number, h: number, power: number): Panorama {
  const out = new Float32Array(w * h * 3);
  const rays: number[][] = [];
  for (let y = 0; y < H; y += 2)
    for (let x = 0; x < W; x += 2) {
      const d = direction(x + 0.5, y + 0.5, W, H);
      const area = Math.sqrt(1 - d[1] * d[1]);
      const sum = [0, 1, 2].map((c) => (from[(y * W + x) * 3 + c]! + from[(y * W + x + 1) * 3 + c]! + from[((y + 1) * W + x) * 3 + c]! + from[((y + 1) * W + x + 1) * 3 + c]!) / 4);
      rays.push([...d, area, ...sum]);
    }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [dx, dy, dz] = direction(x, y, w, h);
      let total = 0;
      const o = (y * w + x) * 3;
      for (const [rx, ry, rz, area, r, g, b] of rays as [number, number, number, number, number, number, number][]) {
        const dot = dx * rx + dy * ry + dz * rz;
        if (dot <= 0) continue;
        const k = dot ** power * area;
        total += k;
        out[o]! += r * k;
        out[o + 1]! += g * k;
        out[o + 2]! += b * k;
      }
      for (let c = 0; c < 3; c++) out[o + c]! /= total;
    }
  return out;
}

const pack = (colours: Panorama): Uint16Array<ArrayBuffer> => {
  const out = new Uint16Array((colours.length / 3) * 4);
  for (let i = 0, o = 0; i < colours.length; i += 3, o += 4) {
    for (let c = 0; c < 3; c++) out[o + c] = DataUtils.toHalfFloat(colours[i + c]!);
    out[o + 3] = DataUtils.toHalfFloat(1);
  }
  return out;
};

let texture: DataTexture | null = null;
let shown = '';

/** Paints the surroundings again when the light has changed. */
export function updateEnvironment(): void {
  const key = [globals.uSun.value, globals.uSunCol.value, globals.uSky.value, globals.uGround.value].map((v) => v.toArray().join()).join();
  if (key === shown) return;
  shown = key;
  const sharp = paint();
  const levels = [{ data: pack(sharp), width: W, height: H }];
  for (let w = W / 2, h = H / 2, power = 160; ; w = Math.max(1, w / 2), h = Math.max(1, h / 2), power = Math.max(1, power / 4)) {
    levels.push({ data: pack(blur(sharp, w, h, power)), width: w, height: h });
    if (w === 1 && h === 1) break;
  }
  texture?.dispose();
  texture = new DataTexture(levels[0]!.data, W, H, RGBAFormat, HalfFloatType);
  texture.mipmaps = levels;
  texture.wrapS = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  globals.uSurround.value = texture;
}
