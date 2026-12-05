/* Town map: a pre-drawn background, then markers on top. North is up. */
import { CITY, RIVER, RUNWAYS } from '../sim/city.js';

const AREA = { x0: -120, z0: -940, x1: 520, z1: 480 };
const SCALE = 1; // background pixels per metre

function background() {
  const c = document.createElement('canvas');
  c.width = (AREA.x1 - AREA.x0) * SCALE; c.height = (AREA.z1 - AREA.z0) * SCALE;
  const g = c.getContext('2d');
  const rect = (x, z, w, h, color) => { g.fillStyle = color; g.fillRect((x - AREA.x0) * SCALE, (z - AREA.z0) * SCALE, w * SCALE, h * SCALE); };
  rect(AREA.x0, AREA.z0, c.width, c.height, '#7fa862');
  rect(RIVER.x0, AREA.z0, RIVER.x1 - RIVER.x0, c.height, '#4f9ac0');
  for (const h of CITY.hills) {
    g.fillStyle = '#5c8a4c';
    g.beginPath(); g.arc((h.x - AREA.x0) * SCALE, (h.z - AREA.z0) * SCALE, h.r * 0.8 * SCALE, 0, 7); g.fill();
  }
  for (const it of CITY.items) {
    if (it.model === 'road') rect(it.x - (it.yaw ? 14 : 6), it.z - (it.yaw ? 6 : 14), it.yaw ? 28 : 12, it.yaw ? 12 : 28, '#5d5b66');
    else if (it.model === 'cross') rect(it.x - 6, it.z - 6, 12, 12, '#5d5b66');
    else if (it.model === 'bridge') rect(it.x - 20, it.z - 6, 40, 12, '#8a7768');
  }
  for (const b of CITY.boxes) {
    if (!b.water && b.x1 - b.x0 > 2) rect(b.x0, b.z0, b.x1 - b.x0, b.z1 - b.z0, '#d9c3a0');
  }
  for (const b of CITY.blocks) if (b.kind === 'park') rect(b.x - 12, b.z - 12, 24, 24, '#5e9e4a');
  for (const r of Object.values(RUNWAYS)) rect(r.x - r.w / 2, r.z - r.len / 2, r.w, r.len, '#38363f');
  return c;
}

let bg = null;

export function drawMap(canvas, world, { zoom = null } = {}) {
  bg ||= background();
  const g = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const p = world.player;
  let scale, cx, cz;
  if (zoom) { scale = W / zoom; cx = p.x; cz = p.z; }
  else {
    // frame the town, and widen to the hills only when the trip goes there
    const north = Math.min(p.z, world.marker()?.z ?? 0) < -200;
    const z0 = north ? AREA.z0 : -60;
    scale = Math.min(W / (AREA.x1 - AREA.x0 - 140), H / (AREA.z1 - z0 - 80));
    cx = north ? 200 : 210; cz = (z0 + (north ? AREA.z1 : 420)) / 2;
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#6d9553';
  g.fillRect(0, 0, W, H);
  g.setTransform(scale, 0, 0, scale, W / 2 - cx * scale, H / 2 - cz * scale);
  g.drawImage(bg, AREA.x0, AREA.z0, bg.width / SCALE, bg.height / SCALE);

  const dot = (q, color, size) => {
    // keep far targets visible on the rim of the minimap
    let x = q.x, z = q.z;
    if (zoom) {
      const half = zoom / 2 - size / scale - 2;
      x = Math.max(cx - half, Math.min(cx + half, x)); z = Math.max(cz - half, Math.min(cz + half, z));
    }
    g.fillStyle = color; g.strokeStyle = '#1d1a22'; g.lineWidth = 1.5 / scale;
    g.beginPath(); g.arc(x, z, size / scale, 0, 7); g.fill(); g.stroke();
  };
  const mark = world.marker();
  if (mark) dot(mark, '#ffd23f', zoom ? 7 : 8);
  for (const a of world.wardens) dot(a, '#3f8cff', 5);
  if (world.rival) dot(world.rival, '#e8533d', 5);
  if (p.mode === 'foot') dot(world.car, '#ffffff', 4);
  g.save();
  g.translate(p.x, p.z);
  g.rotate(Math.PI - p.h);
  const s = 8 / scale;
  g.fillStyle = '#fff'; g.strokeStyle = '#c9463d'; g.lineWidth = 2.5 / scale;
  g.beginPath(); g.moveTo(0, -s * 1.3); g.lineTo(s * 0.85, s); g.lineTo(0, s * 0.5); g.lineTo(-s * 0.85, s); g.closePath();
  g.stroke(); g.fill();
  g.restore();
  g.setTransform(1, 0, 0, 1, 0, 0);
}
