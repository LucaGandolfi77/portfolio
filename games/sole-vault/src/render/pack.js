/* Foil booster packs: a pillowed, crimped pouch with a tear strip, original artwork per theme. */
import { T } from './stage.js';

export const PACK_W = 0.74;
export const PACK_H = 1.12;
export const STRIP = 0.12;          // the tear-off seal, measured from the top

const texCache = new Map();

function packCanvas(def, back, odds) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 776;
  const g = c.getContext('2d');
  const [dark, hot, light] = def.colors;
  const gr = g.createLinearGradient(0, 0, 512, 776);
  gr.addColorStop(0, dark); gr.addColorStop(0.55, hot); gr.addColorStop(1, dark);
  g.fillStyle = gr; g.fillRect(0, 0, 512, 776);
  // crimp bands
  for (const y of [0, 742]) {
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, y, 512, 34);
    g.fillStyle = 'rgba(255,255,255,0.15)';
    for (let x = 0; x < 512; x += 8) g.fillRect(x, y, 3, 34);
  }
  // tear notch line
  g.setLineDash([10, 8]); g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(0, 776 * STRIP / PACK_H * 1.0); g.lineTo(512, 776 * STRIP / PACK_H); g.stroke(); g.setLineDash([]);
  g.fillStyle = 'rgba(255,255,255,0.75)'; g.font = '700 14px monospace'; g.textAlign = 'center';
  g.fillText(back ? '' : 'TEAR HERE  →', 256, 776 * STRIP / PACK_H - 12);
  if (!back) {
    // diagonal speed lines and a big shoe-sole graphic (original)
    g.save(); g.globalAlpha = 0.18; g.strokeStyle = light; g.lineWidth = 14;
    for (let i = -800; i < 800; i += 46) { g.beginPath(); g.moveTo(i, 776); g.lineTo(i + 600, 0); g.stroke(); }
    g.restore();
    g.save(); g.translate(256, 420); g.rotate(-0.35);
    g.fillStyle = 'rgba(255,255,255,0.12)';
    g.beginPath(); g.ellipse(0, 0, 120, 250, 0, 0, 7); g.fill();
    g.strokeStyle = light; g.globalAlpha = 0.5; g.lineWidth = 4;
    for (let y = -200; y < 220; y += 34) { g.beginPath(); g.moveTo(-90, y); g.lineTo(90, y + 14); g.stroke(); }
    g.beginPath(); g.arc(0, -120, 46, 0, 7); g.stroke();
    g.restore();
    g.fillStyle = light; g.textAlign = 'center';
    g.font = '900 30px "Arial Narrow", Arial'; g.fillText('SOLE // VAULT', 256, 150);
    g.font = '900 64px "Arial Narrow", Arial';
    const words = def.name.toUpperCase().split(' ');
    words.forEach((w, i) => g.fillText(w, 256, 620 + i * 62 - (words.length - 1) * 31));
    g.font = '700 18px monospace'; g.fillText(def.tag.toUpperCase(), 256, 712);
    g.font = '800 16px Arial'; g.fillText('5 CARDS', 256, 182);
  } else {
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(40, 120, 432, 560);
    g.fillStyle = light; g.textAlign = 'left'; g.font = '900 28px "Arial Narrow", Arial';
    g.fillText('WHAT\'S INSIDE', 64, 168);
    g.font = '15px monospace';
    (odds ?? []).forEach((line, i) => g.fillText(line, 64, 210 + i * 26));
    g.font = 'italic 14px Georgia';
    g.fillText('Bent corners are packaging, not luck.', 64, 640);
  }
  return c;
}

function packTexture(def, back, odds) {
  const key = `${def.id}|${back}`;
  if (!texCache.has(key)) {
    const t = new T.CanvasTexture(packCanvas(def, back, odds));
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    t.userData.shared = true;
    texCache.set(key, t);
  }
  return texCache.get(key);
}

/** Pouch surface between y0 and y1 (fractions from the bottom). Pillowed, crimped at both seals, optional bent corner. */
function pouch(y0, y1, { bent = null, nx = 16, ny = 22, bendSign = 1 } = {}) {
  const g = new T.PlaneGeometry(PACK_W, PACK_H * (y1 - y0), nx, Math.max(2, Math.round(ny * (y1 - y0))));
  g.translate(0, PACK_H * ((y0 + y1) / 2 - 0.5), 0);
  const p = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    const fx = x / (PACK_W / 2), fy = y / (PACK_H / 2);
    let z = 0.035 * (1 - fx * fx) * (1 - Math.min(1, Math.abs(fy) ** 6));
    const crimp = Math.abs(fy) > 0.94 ? Math.sin(x * 220) * 0.0025 : 0;
    z += crimp;
    if (bent && Math.sign(fx) === bent[0] && Math.sign(fy) === bent[1]) {
      const d = Math.max(0, (Math.abs(fx) + Math.abs(fy)) - 1.72);
      z += d * d * 0.9 * bendSign;
    }
    p.setZ(i, z);
    uv.setXY(i, x / PACK_W + 0.5, y / PACK_H + 0.5);
  }
  g.computeVertexNormals();
  return g;
}

/** Odds lines printed on the back of each pack. */
export function oddsLines(cat, slotOdds) {
  const avg = {};
  for (const slot of slotOdds) for (const [r, p] of Object.entries(slot)) avg[r] = (avg[r] ?? 0) + p;
  return cat.rarities.map((r) => `${r.name.padEnd(13, ' ')} ${(avg[r.id] * 100 / 5).toFixed(2).padStart(6, ' ')}% per card`);
}

/** Returns { group, body, strip, bent }. The strip is a separate mesh so it can be torn off. */
export function buildPack(def, { bent = null, odds = [] } = {}) {
  const front = new T.MeshPhysicalMaterial({ map: packTexture(def, false), metalness: 0.55, roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.2, iridescence: 0.35 });
  const backM = new T.MeshPhysicalMaterial({ map: packTexture(def, true, odds), metalness: 0.5, roughness: 0.32, clearcoat: 0.6 });
  const s = 1 - STRIP / PACK_H;
  const group = new T.Group();
  const body = new T.Group();
  const bodyFront = new T.Mesh(pouch(0, s, { bent }), front);
  const bodyBack = new T.Mesh(pouch(0, s, { bent: bent && [-bent[0], bent[1]], bendSign: -1 }), backM);
  bodyBack.rotation.y = Math.PI;
  body.add(bodyFront, bodyBack);
  // strip pivots at its left end so it can peel
  const strip = new T.Group();
  const sf = new T.Mesh(pouch(s, 1), front);
  const sb = new T.Mesh(pouch(s, 1), backM);
  sb.rotation.y = Math.PI;
  const inner = new T.Group();
  inner.add(sf, sb);
  const pivotY = PACK_H * (s - 0.5);
  inner.position.set(PACK_W / 2, -pivotY, 0);
  strip.position.set(-PACK_W / 2, pivotY, 0);
  strip.userData.base = strip.position.clone();
  strip.add(inner);
  group.add(body, strip);
  group.userData = { def, bent };
  return { group, body, strip, bent, materials: [front, backM] };
}
