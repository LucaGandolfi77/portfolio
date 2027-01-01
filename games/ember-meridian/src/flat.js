/**
 * Canvas drawing shared by the 2D battery saver and the labels over the 3D view:
 * the painted sky, the shaded planet and the bars with the name of each unit.
 * Sky and planet are painted once per sector and then only copied, which costs less than live gradients.
 */
import { sectorSky, seededRandom } from './backdrop.js';

const TILE = 384; // painted small, shown large: clouds are soft anyway
const SHOW = 1500;

function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

/** Smooth noise that repeats after `per` cells, so the tile has no seam. */
function noise(rnd, per) {
  const v = Float32Array.from({ length: per * per }, rnd);
  return (x, y) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    let fx = x - ix;
    let fy = y - iy;
    fx *= fx * (3 - 2 * fx);
    fy *= fy * (3 - 2 * fy);
    const x0 = ((ix % per) + per) % per;
    const y0 = (((iy % per) + per) % per) * per;
    const x1 = (x0 + 1) % per;
    const y1 = (y0 + per) % (per * per);
    const top = v[y0 + x0] + (v[y0 + x1] - v[y0 + x0]) * fx;
    return top + (v[y1 + x0] + (v[y1 + x1] - v[y1 + x0]) * fx - top) * fy;
  };
}

function cloud(rnd, cells, octaves) {
  const layers = Array.from({ length: octaves }, (_, o) => noise(rnd, cells << o));
  return (u, v) => layers.reduce((sum, n, o) => sum + n(u * (cells << o), v * (cells << o)) / (2 << o), 0);
}

const step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hue = (h, sat, light) => [0, 8, 4].map((n) => {
  const k = (n + h / 30) % 12;
  return 255 * (light - sat * Math.min(light, 1 - light) * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
});

export class FlatSky {
  /** `id` is the sector: same two colours as the 3D sky. */
  paint(id) {
    if (this.id === id) return;
    this.id = id;
    const rnd = seededRandom(`${id}/flat`);
    const [a, b] = sectorSky(id);
    const one = hue(a, 0.62, 0.42);
    const two = hue(b, 0.58, 0.44);
    const [warp, body, turn, dust] = [cloud(rnd, 3, 3), cloud(rnd, 3, 6), cloud(rnd, 2, 2), cloud(rnd, 4, 5)];
    const [c, g] = canvas(TILE);
    const img = g.createImageData(TILE, TILE);
    for (let y = 0, p = 0; y < TILE; y++) {
      for (let x = 0; x < TILE; x++, p += 4) {
        const u = x / TILE;
        const v = y / TILE;
        const w = warp(u, v) - 0.45;
        const d = step(0.34, 0.72, body(u + w * 0.5, v - w * 0.4));
        const t = step(0.4, 0.58, turn(u, v) * 1.33);
        const k = (0.13 + d * 0.35 + d * d * 0.4) * (1 - 0.75 * step(0.48, 0.68, dust(u - w * 0.3, v + w * 0.3)));
        const hot = d ** 5 * 34;
        for (let q = 0; q < 3; q++) img.data[p + q] = (one[q] + (two[q] - one[q]) * t) * k + hot;
        img.data[p + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    this.tile = c;
    this.planet = null;
  }

  draw(ctx, w, h, camX, camY) {
    const ox = -(((camX * 0.1) % SHOW) + SHOW) % SHOW;
    const oy = -(((camY * 0.1) % SHOW) + SHOW) % SHOW;
    for (let x = ox; x < w; x += SHOW) for (let y = oy; y < h; y += SHOW) ctx.drawImage(this.tile, x, y, SHOW, SHOW);
  }

  /** The planet picture with night on its lower right side and a lit edge. */
  shaded(img) {
    if (this.planet) return this.planet;
    const S = 440;
    const pad = 20;
    const [c, g] = canvas(S);
    const r = S / 2 - pad;
    g.drawImage(img, pad, pad, r * 2, r * 2);
    g.globalCompositeOperation = 'source-atop';
    const night = g.createRadialGradient(S * 0.24, S * 0.3, r * 0.3, S * 0.24, S * 0.3, r * 1.75);
    night.addColorStop(0, 'rgba(10,4,16,0.15)');
    night.addColorStop(0.4, 'rgba(6,2,14,0.6)');
    night.addColorStop(0.72, 'rgba(2,1,8,0.97)');
    g.fillStyle = night;
    g.fillRect(0, 0, S, S);
    this.planet = c;
    return c;
  }
}

/** Hull bar over shield bar above a unit, its name below. `top` and `bottom` are screen positions. */
export function drawPlate(ctx, x, top, bottom, u, label, color, width = 54) {
  const left = Math.round(x - width / 2);
  let y = Math.round(top);
  const bar = (k, fill) => {
    ctx.fillStyle = 'rgba(0,0,0,0.78)';
    ctx.fillRect(left - 1, y - 1, width + 2, 5);
    ctx.fillStyle = fill;
    ctx.fillRect(left, y, width * Math.max(0, Math.min(1, k || 0)), 3);
    y += 5;
  };
  bar(u.hp / u.maxHp, '#3ddc4b');
  if (u.maxShield > 0) bar(u.shield / u.maxShield, '#3aa6ff');
  ctx.font = PLATE_FONT;
  ctx.textAlign = 'center';
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(0,0,0,0.8)';
  ctx.strokeText(label, x, bottom);
  ctx.fillStyle = color;
  ctx.fillText(label, x, bottom);
}

export const PLATE_FONT = '700 11px Tahoma, Verdana, system-ui, sans-serif';
