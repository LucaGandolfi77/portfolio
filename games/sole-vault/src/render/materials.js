/* PBR materials for shoes, built from small procedural canvases (no texture downloads).
 * tumbled/leather: pebble grain · suede/nubuck: sheen + fine fuzz · mesh: open cells ·
 * canvas: weave · knit: stitch rows · ripstop: grid · patent: clearcoat · icy: translucent rubber. */
import { T } from './stage.js';
import { makeRng } from '../logic/rng.js';

const cache = new Map();

function canvasTex(key, size, draw, repeat = 1) {
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  draw(g, size, makeRng(key));
  const tex = new T.CanvasTexture(c);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.colorSpace = T.NoColorSpace;
  tex.userData.shared = true;
  cache.set(key, tex);
  return tex;
}

/* Grey-scale height maps used as bump maps. Mid grey is flat. */
const HEIGHT = {
  pebble: (g, s, r) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 900; i++) {
      const x = r() * s, y = r() * s, rad = 2 + r() * 6, v = 100 + r() * 90;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, `rgb(${v},${v},${v})`); gr.addColorStop(1, 'rgba(128,128,128,0)');
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  },
  tumbled: (g, s, r) => {
    g.fillStyle = '#7a7a7a'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 260; i++) {
      const x = r() * s, y = r() * s, rad = 6 + r() * 12, v = 110 + r() * 100;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, `rgb(${v},${v},${v})`); gr.addColorStop(0.7, `rgba(${v},${v},${v},0.4)`); gr.addColorStop(1, 'rgba(90,90,90,0)');
      g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, rad, rad * (0.6 + r() * 0.5), r() * 3, 0, 7); g.fill();
    }
  },
  fuzz: (g, s, r) => {
    const img = g.createImageData(s, s);
    for (let i = 0; i < s * s; i++) { const v = 108 + r() * 40; img.data.set([v, v, v, 255], i * 4); }
    g.putImageData(img, 0, 0);
  },
  mesh: (g, s) => {
    g.fillStyle = '#c8c8c8'; g.fillRect(0, 0, s, s);
    g.fillStyle = '#303030';
    const n = 10, step = s / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const cx = (x + (y % 2) * 0.5) * step, cy = y * step + step / 2;
      g.beginPath(); g.ellipse(cx % s, cy, step * 0.32, step * 0.24, 0, 0, 7); g.fill();
    }
  },
  weave: (g, s) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, s, s);
    const n = 32, step = s / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const over = (x + y) % 2 === 0;
      g.fillStyle = over ? '#b0b0b0' : '#5a5a5a';
      g.fillRect(x * step, y * step + (over ? 1 : 0), step - 1, step - 2);
    }
  },
  knit: (g, s) => {
    g.fillStyle = '#5a5a5a'; g.fillRect(0, 0, s, s);
    const n = 16, step = s / n;
    g.strokeStyle = '#c0c0c0'; g.lineWidth = step * 0.32; g.lineCap = 'round';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      g.beginPath();
      g.moveTo(x * step + step * 0.15, y * step + step * 0.2);
      g.lineTo(x * step + step * 0.5, y * step + step * 0.8);
      g.lineTo(x * step + step * 0.85, y * step + step * 0.2);
      g.stroke();
    }
  },
  ripstop: (g, s) => {
    HEIGHT.weave(g, s);
    g.strokeStyle = '#d8d8d8'; g.lineWidth = 3;
    for (let i = 0; i <= s; i += s / 4) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, s); g.moveTo(0, i); g.lineTo(s, i); g.stroke(); }
  },
  rubber: (g, s, r) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, s, s);
    g.strokeStyle = '#5c5c5c'; g.lineWidth = 2;
    for (let y = 4; y < s; y += 8) { g.beginPath(); g.moveTo(0, y + r()); g.lineTo(s, y + r()); g.stroke(); }
  },
};

function height(name, repeat) {
  return canvasTex(`h:${name}`, name === 'fuzz' ? 128 : 256, HEIGHT[name], repeat);
}

/* kind → physical recipe */
const RECIPES = {
  leather:  { h: 'pebble',  bump: 0.5, rough: 0.48, clear: 0.15, rep: 6 },
  tumbled:  { h: 'tumbled', bump: 0.9, rough: 0.55, clear: 0.05, rep: 4 },
  suede:    { h: 'fuzz',    bump: 0.6, rough: 0.98, sheen: 1, rep: 10 },
  nubuck:   { h: 'fuzz',    bump: 0.35, rough: 0.9, sheen: 0.7, rep: 14 },
  mesh:     { h: 'mesh',    bump: 1.2, rough: 0.8, rep: 9 },
  canvas:   { h: 'weave',   bump: 0.7, rough: 0.92, rep: 10 },
  knit:     { h: 'knit',    bump: 1.1, rough: 0.85, sheen: 0.3, rep: 12 },
  ripstop:  { h: 'ripstop', bump: 0.6, rough: 0.7, rep: 8 },
  patent:   { h: null,      bump: 0, rough: 0.07, clear: 1, rep: 1 },
  rubber:   { h: 'rubber',  bump: 0.4, rough: 0.85, rep: 3 },
  foam:     { h: 'fuzz',    bump: 0.15, rough: 0.72, rep: 6 },
  gum:      { h: null,      bump: 0, rough: 0.5, clear: 0.3, rep: 1, gum: true },
  fabric:   { h: 'weave',   bump: 0.4, rough: 0.95, rep: 8 },
  metal:    { h: null,      bump: 0, rough: 0.25, metal: 1, rep: 1 },
};

const matCache = new Map();

/** A shared material for (kind, colour, flags). Shared materials are never disposed with a shoe. */
export function shoeMaterial(kind, color, { tier, icy = false } = {}) {
  const key = `${kind}|${color}|${icy}|${tier?.name}`;
  if (matCache.has(key)) return matCache.get(key);
  let m;
  if (icy || kind === 'icy') {
    const transmission = tier?.transmission;
    m = new T.MeshPhysicalMaterial({
      color: new T.Color(color).lerp(new T.Color('#d8f2ff'), 0.55),
      roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05,
      ior: 1.45, iridescence: 0.6, iridescenceIOR: 1.3,
      ...(transmission ? { transmission: 0.85, thickness: 0.06, attenuationColor: new T.Color('#9fd8ff'), attenuationDistance: 0.25 }
                       : { transparent: true, opacity: 0.78 }),
    });
  } else {
    const r = RECIPES[kind] ?? RECIPES.leather;
    m = new T.MeshPhysicalMaterial({ color: new T.Color(color), roughness: r.rough, metalness: r.metal ?? 0 });
    if (r.h) {
      m.bumpMap = height(r.h, r.rep);
      m.bumpScale = r.bump;
    }
    if (r.clear) { m.clearcoat = r.clear; m.clearcoatRoughness = kind === 'patent' ? 0.03 : 0.4; }
    if (r.sheen) { m.sheen = r.sheen * 0.5; m.sheenRoughness = 0.75; m.sheenColor = new T.Color(color).lerp(new T.Color('#ffffff'), 0.35); }
    if (r.gum) { m.color = new T.Color(color); m.sheen = 0.2; }
  }
  m.userData.shared = true;
  matCache.set(key, m);
  return m;
}

/** Brand marks: simple invented glyphs drawn on canvas (white on transparent). */
export function markTexture(mark) {
  return canvasTex(`mark:${mark}`, 128, (g, s) => {
    g.clearRect(0, 0, s, s);
    g.fillStyle = '#fff';
    g.strokeStyle = '#fff';
    g.lineWidth = 12;
    g.lineCap = 'round';
    const c = s / 2;
    switch (mark) {
      case 'ring':      g.beginPath(); g.arc(c, c, 38, 0.35, Math.PI * 2 - 0.35); g.stroke(); g.beginPath(); g.arc(c, c, 10, 0, 7); g.fill(); break;
      case 'tridot':    for (const [x, y] of [[c - 26, c + 16], [c, c - 22], [c + 26, c + 16]]) { g.beginPath(); g.arc(x, y, 13, 0, 7); g.fill(); } break;
      case 'hash':      for (const d of [-16, 16]) { g.beginPath(); g.moveTo(c + d, 22); g.lineTo(c + d, s - 22); g.moveTo(22, c + d); g.lineTo(s - 22, c + d); g.stroke(); } break;
      case 'hourglass': g.beginPath(); g.moveTo(30, 26); g.lineTo(s - 30, 26); g.lineTo(30, s - 26); g.lineTo(s - 30, s - 26); g.closePath(); g.fill(); break;
      case 'crescent':  g.beginPath(); g.arc(c, c, 40, 0, 7); g.fill(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(c + 20, c - 8, 34, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over'; break;
      case 'bar':       g.fillRect(c - 12, 18, 24, s - 36); g.fillRect(c - 34, s - 34, 68, 12); break;
      case 'diamond':   g.beginPath(); g.moveTo(c, 16); g.lineTo(s - 22, c); g.lineTo(c, s - 16); g.lineTo(22, c); g.closePath(); g.stroke(); g.beginPath(); g.arc(c, c, 9, 0, 7); g.fill(); break;
      case 'peak':      g.beginPath(); g.moveTo(18, s - 28); g.lineTo(c - 8, 30); g.lineTo(c + 12, 62); g.lineTo(c + 26, 46); g.lineTo(s - 18, s - 28); g.closePath(); g.fill(); break;
      default:          g.beginPath(); g.arc(c, c, 30, 0, 7); g.stroke();
    }
  });
}

export function tagTexture() {
  return canvasTex('tag:deadstock', 128, (g, s) => {
    g.fillStyle = '#f4f1e8'; g.fillRect(0, 0, s, s);
    g.fillStyle = '#111'; g.font = '900 17px Arial'; g.textAlign = 'center';
    g.fillText('DEADSTOCK', s / 2, 36);
    g.font = '700 10px monospace'; g.fillText('UNWORN · OG BOX', s / 2, 54);
    for (let x = 22; x < s - 22; x += 3) { const w = (x * 7) % 5 < 2 ? 2 : 1; g.fillRect(x, 66, w, 34); }
    g.beginPath(); g.arc(s / 2, 12, 5, 0, 7); g.fillStyle = '#999'; g.fill();
  });
}
