/*
 * The avatars: grey renders tinted here, a drawn face, hair in front and behind, a plain base layer.
 * Every picture is VIEW-sized (100 × 200 cm at 7 px/cm); landmarks come from assets/avatar/bodies.json.
 */
import { image, over } from './dress/raster.js';
import { VIEW, PX, makeBody } from './dress/worn.js';

export const SKINS = ['#f3d7c6', '#e8bfa3', '#d6a27f', '#b98058', '#8f5c3d', '#6a4230', '#4a2f25'];
export const HAIRS = ['#1d1917', '#3b271d', '#6b4329', '#a06a37', '#cfa766', '#a34a28', '#8d8a88', '#dcd9d4'];
export const STYLES = ['nessuno', 'rasati', 'corti', 'ciuffo', 'ricci', 'caschetto', 'lunghi', 'raccolti', 'trecce', 'foulard'];
export const BODIES = ['aria', 'noor', 'sasha', 'teo', 'bruno', 'manichino'];
export const DEFAULT = { body: 'sasha', skin: 2, hair: 'caschetto', tone: 1, beard: false, height: 0, width: 0, shoulders: 0, hips: 0, legs: 0 };
const BASE = new URL('../assets/avatar/', import.meta.url).href;
export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

const cache = new Map();
async function pixels(name, flip) {
  const k = name; if (cache.has(k)) return cache.get(k);
  const job = (async () => { const r = await fetch(BASE + name); if (!r.ok) throw new Error(name); const b = await createImageBitmap(await r.blob()), c = document.createElement('canvas'); c.width = VIEW.w * PX; c.height = VIEW.h * PX; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0, c.width, c.height); const i = g.getImageData(0, 0, c.width, c.height); b.close?.(); c.width = 0; return { w: i.width, h: i.height, d: i.data }; })();
  cache.set(k, job); job.catch(() => cache.delete(k)); return job;
}

/** Grey render × colour, with slightly warmer shadows so that skin does not turn to ash. */
function tint(src, col, mid = 158, warm = 0.10) {
  const o = image(src.w, src.h), s = src.d, d = o.d;
  for (let i = 0; i < s.length; i += 4) { if (!s[i + 3]) continue; const k = s[i] / mid, sh = Math.max(0, 1 - k), hi = Math.max(0, k - 1) * 0.55; for (let c = 0; c < 3; c++) { const v = col[c] * Math.min(1, k) * (1 + (c === 0 ? warm : c === 2 ? -warm * 0.6 : 0) * sh); d[i + c] = v + (255 - v) * hi; } d[i + 3] = s[i + 3]; }
  return o;
}

/** Smooth displacement for the body sliders, in picture cm. Landmarks and pixels go through the same function. */
export function shaper(L, a) {
  const kH = 1 + a.height * 0.055, wd = a.width * 0.09, sh = a.shoulders * 1.8, hp = a.hips * 2.2, lg = a.legs * 0.05, base = 8, bump = (y, c, r) => Math.exp(-(((y - c) / r) ** 2)), T = Object.fromEntries(L.w.map(([y, w], i) => [i, w]));
  const tw = (y) => { for (let i = 1; i < L.w.length; i++) if (y >= L.w[i][0]) { const [a0, b] = [L.w[i - 1], L.w[i]], t = Math.min(1, (y - b[0]) / (a0[0] - b[0])); return b[1] + (a0[1] - b[1]) * t; } return L.w[L.w.length - 1][1]; };
  return (x, y) => {
    const s = Math.sign(x), ax = Math.abs(x), below = 1 - Math.min(1, Math.max(0, (y - L.neckBase + 1) / 7)), w = tw(y), inn = Math.min(1, ax / w), atSh = sh + L.sh * wd, atHip = hp * bump(y, L.hip, 22) + w * wd;
    // legs scale about their own centre, arms move with the shoulder and make room for the hips
    let dx; if (y < L.crotch) { const f = Math.min(1, (L.crotch - y) / 20), c = L.legx; dx = (1 - f) * atHip * inn + f * ((ax - c) * wd * 1.1 + hp * bump(y, L.hip, 30) * 0.7 + c * wd * 0.4); } else dx = (y > L.armpit ? atSh * Math.min(1, ax / L.sh) : atHip * inn + sh * bump(y, L.armpit, 14) * inn);
    if (ax > w + 1.2 && y > L.hand[1] - 22 && y < L.armpit) { const f = Math.min(1, (ax - w - 1.2) / 2.5); dx = dx * (1 - f) + f * Math.max(atSh, (hp + L.w[6][1] * wd) * 0.95 * Math.min(1, (L.armpit - y) / 30)); }
    const Y = y < L.crotch ? (y - base) * (1 + lg) : (y - base) + (L.crotch - base) * lg; return [x + s * dx * below, base + Y * kH];
  };
}

function warp(src, f) {
  // forward mesh warp: 2 cm cells, drawn with the garment rasteriser
  const st = 2.5, C = Math.round(VIEW.w / st) + 1, R = Math.round(VIEW.h / st) + 1, P = [];
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { const x = c * st - VIEW.w / 2, y = VIEW.h - r * st, [X, Y] = f(x, y); P.push({ x: (X + VIEW.w / 2) * PX, y: (VIEW.h - Y) * PX, u: c * st * PX, v: r * st * PX, k: 1 }); }
  return import('./dress/raster.js').then(({ drawGrid }) => drawGrid(image(src.w, src.h), src, P, R, C));
}

function moved(L, f) {
  const O = { ...L }, y = (v) => f(0, v)[1]; for (const k of ['top', 'chin', 'neckBase', 'shoulder', 'armpit', 'chest', 'under', 'waist', 'hip', 'crotch', 'knee', 'ankle']) O[k] = y(L[k]);
  for (const k of ['joint', 'elbow', 'wrist', 'hand', 'toe', 'heel', 'ank']) O[k] = f(...L[k]); O.w = L.w.map(([v, w]) => { const [X, Y] = f(w, v); return [Y, X]; }); O.sh = O.w[0][1]; O.legx = f(L.legx, L.crotch - 25)[0]; O.kneex = f(L.kneex, L.knee)[0]; return O;
}

function canvasLayer(draw) {
  const c = document.createElement('canvas'); c.width = VIEW.w * PX; c.height = VIEW.h * PX; const g = c.getContext('2d', { willReadFrequently: true }); g.setTransform(PX, 0, 0, -PX, c.width / 2, c.height); draw(g); const i = g.getImageData(0, 0, c.width, c.height); c.width = 0; return { w: i.width, h: i.height, d: i.data };
}
const mixc = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`;

/** Eyes, brows and lips: small, calm, the same for everyone. */
function face(L, skin, tone, H) {
  const y = L.chin, k = 1, dark = skin[0] + skin[1] + skin[2] < 330, brow = mixc(tone, skin, 0.22), line = mixc([38, 24, 20], skin, dark ? 0 : 0.12);
  return canvasLayer((g) => {
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const s of [-1, 1]) {
      g.save(); g.translate(s * 3.05, y + 11.0); g.scale(s, 1);
      g.beginPath(); g.moveTo(-1.45, -0.12); g.quadraticCurveTo(-0.1, 1.02, 1.55, 0.22); g.quadraticCurveTo(0.2, -0.78, -1.45, -0.12); g.closePath(); g.fillStyle = mixc([250, 246, 240], skin, 0.14); g.fill(); g.save(); g.clip();
      g.fillStyle = '#3a251a'; g.beginPath(); g.arc(0.05, 0.12, 0.68, 0, 7); g.fill(); g.fillStyle = '#0d0908'; g.beginPath(); g.arc(0.05, 0.12, 0.34, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(-0.14 * s + 0.05, 0.36, 0.13, 0, 7); g.fill(); g.restore();
      g.strokeStyle = line; g.lineWidth = 0.27; g.beginPath(); g.moveTo(-1.45, -0.12); g.quadraticCurveTo(-0.1, 1.02, 1.62, 0.24); g.stroke(); g.globalAlpha = 0.35; g.lineWidth = 0.13; g.beginPath(); g.moveTo(-1.2, 0.5); g.quadraticCurveTo(0, 1.35, 1.6, 0.72); g.stroke(); g.globalAlpha = 1;
      g.strokeStyle = brow; g.lineWidth = 0.52; g.globalAlpha = 0.9; g.beginPath(); g.moveTo(-1.5, 1.95); g.quadraticCurveTo(0.3, 2.75, 2.1, 1.85); g.stroke(); g.restore();
    }
    const lip = mixc(skin, dark ? [120, 40, 44] : [176, 62, 62], 0.42); g.fillStyle = lip; g.globalAlpha = 0.72;
    g.beginPath(); g.moveTo(-2.15, y + 4.5); g.quadraticCurveTo(-0.9, y + 5.3, -0.3, y + 5.18); g.quadraticCurveTo(0, y + 5.02, 0.3, y + 5.18); g.quadraticCurveTo(0.9, y + 5.3, 2.15, y + 4.5); g.quadraticCurveTo(0, y + 3.0, -2.15, y + 4.5); g.fill();
    g.globalAlpha = 0.7; g.strokeStyle = mixc(skin, [70, 20, 22], 0.62); g.lineWidth = 0.16; g.beginPath(); g.moveTo(-2.05, y + 4.5); g.quadraticCurveTo(-0.8, y + 4.42, 0, y + 4.55); g.quadraticCurveTo(0.8, y + 4.42, 2.05, y + 4.5); g.stroke();
  });
}

/** A plain fitted top and shorts, so that the avatar is never undressed. */
function underlayer(L, body, grey) {
  const shape = canvasLayer((g) => {
    const W = (y) => body.torso(y) + 1.2, arm = L.armpit - 1; g.fillStyle = '#fff'; g.beginPath();
    g.moveTo(-L.sh * 0.62, L.shoulder + 4); g.lineTo(-L.sh * 0.42, L.shoulder + 5); g.quadraticCurveTo(-L.sh * 0.36, L.chest + 4.5, 0, L.chest + 4); g.quadraticCurveTo(L.sh * 0.36, L.chest + 4.5, L.sh * 0.42, L.shoulder + 5); g.lineTo(L.sh * 0.62, L.shoulder + 4); g.quadraticCurveTo(L.sh * 0.6, arm + 3, W(arm), arm - 2);
    for (let y = arm - 3; y > L.crotch - 9; y -= 3) g.lineTo((y < L.crotch + 2 ? body.leg(Math.min(y, L.crotch - 1))[0] : body.torso(y)) + 1, y); g.lineTo(L.hip, L.crotch - 9); g.lineTo(-W(L.hip) - 2, L.crotch - 9); for (let y = L.crotch - 9; y < arm - 2; y += 3) g.lineTo(-((y < L.crotch + 2 ? body.leg(Math.min(y, L.crotch - 1))[0] : body.torso(y)) + 1), y); g.quadraticCurveTo(-L.sh * 0.6, arm + 3, -L.sh * 0.62, L.shoulder + 4); g.fill();
    g.globalCompositeOperation = 'source-atop'; g.strokeStyle = 'rgba(200,195,190,1)'; g.lineWidth = 0.35; g.beginPath(); g.moveTo(-W(L.waist) - 2, L.waist - 5); g.lineTo(W(L.waist) + 2, L.waist - 5); g.stroke();
  });
  const o = image(grey.w, grey.h), col = [205, 197, 187]; for (let i = 0; i < o.d.length; i += 4) { const a = Math.min(shape.d[i + 3], grey.d[i + 3]); if (!a) continue; const k = (0.52 + 0.48 * Math.min(1.1, grey.d[i] / 158)) * (shape.d[i] / 255); for (let c = 0; c < 3; c++) o.d[i + c] = col[c] * k; o.d[i + 3] = a; } return o;
}

function shifted(src, dy) { const n = Math.round(dy * PX), o = image(src.w, src.h), row = src.w * 4; for (let y = 0; y < src.h; y++) { const t = y - n; if (t >= 0 && t < src.h) o.d.set(src.d.subarray(y * row, (y + 1) * row), t * row); } return o; }

let meta = null;
const loadMeta = () => (meta ||= Promise.all(['bodies.json', 'hair.json'].map((f) => fetch(BASE + f).then((r) => { if (!r.ok) throw new Error(f); return r.json(); }))).catch((e) => { meta = null; throw e; }));

/** @returns {body, bare, back, hair}: body for draping, bare = picture without hair, hair in front, back = behind everything. */
export async function buildAvatar(spec) {
  const a = { ...DEFAULT, ...spec }, [J, H] = await loadMeta(), dummy = a.body === 'manichino'; let L = J[a.body], grey = await pixels(`body-${a.body}.webp`);
  if (a.height || a.width || a.shoulders || a.hips || a.legs) { const f = shaper(L, a); grey = await warp(grey, f); L = moved(L, f); }
  const body = makeBody(L, grey), skin = dummy ? [226, 214, 196] : rgb(SKINS[a.skin] || SKINS[2]), tone = rgb(HAIRS[a.tone] || HAIRS[0]), bare = tint(grey, skin, 158, dummy ? 0.03 : 0.10);
  if (dummy) return { body, bare, hair: null, back: null, dummy };
  over(bare, underlayer(L, body, grey)); over(bare, face(L, skin, a.hair === 'foulard' ? [40, 28, 22] : tone)); const dy = L.chin - H.chin; let hair = null, back = null;
  if (a.beard) over(bare, tint(shifted(await pixels('hair-barba-front.webp'), dy), tone, 150, 0.05));
  if (a.hair !== 'nessuno') { const col = a.hair === 'foulard' ? [92, 112, 104] : tone; hair = tint(shifted(await pixels(`hair-${a.hair}-front.webp`), dy), col, 140, 0.05); if (a.hair === 'lunghi' || a.hair === 'trecce') back = tint(shifted(await pixels(`hair-${a.hair}-back.webp`), dy), col, 175, 0.05); }
  return { body, bare, hair, back, dummy };
}
