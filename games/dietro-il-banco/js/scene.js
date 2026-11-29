/* ============================================================
   Dietro il Banco — the bar, seen from the customer's stool
   ------------------------------------------------------------
   Nino stands still behind the counter; behind him the back bar
   with thirteen bottles. He reaches for a bottle, pours, shakes,
   stirs and strains. Logical size 360 × 400, scaled to fit.
   ============================================================ */
import { BOTTLES, SHELF, BOTTLE, GARNISH } from './data.js';
import { total, colourOf } from './bar.js';

export const W = 360, H = 400;
export const COUNTER = 302;
const GLASS_X = 122, TOOL_X = 240, ICE_X = 42, DISH_X = 318;
const TAU = Math.PI * 2;

/** Where each bottle stands: centre x, base y. The middle of the lower shelf is behind Nino. */
export const SPOTS = (() => {
  const out = {};
  SHELF.top.forEach((id, i) => { out[id] = { x: 30 + i * 50, y: 104 }; });
  [28, 74, 120, 240, 286, 332].forEach((x, i) => { out[SHELF.low[i]] = { x, y: 190 }; });
  return out;
})();
export const SPOT_SIZE = { w: 40, h: 76 };

const SHAPE = {
  round: { w: 22, h: 40, neck: 7, nh: 18, glass: '#3a3a22', see: false },
  square: { w: 25, h: 38, neck: 7, nh: 12, glass: null, see: true },
  slim: { w: 18, h: 46, neck: 6, nh: 18, glass: null, see: true },
  tall: { w: 20, h: 50, neck: 7, nh: 12, glass: 'rgba(150,210,215,.55)', see: true },
  frost: { w: 20, h: 48, neck: 7, nh: 13, glass: 'rgba(235,240,245,.85)', see: false },
  squat: { w: 27, h: 30, neck: 8, nh: 12, glass: null, see: true },
  sparkling: { w: 22, h: 44, neck: 8, nh: 20, glass: '#24402a', see: false },
  siphon: { w: 21, h: 44, neck: 9, nh: 12, glass: 'rgba(160,205,225,.6)', see: true },
  juice: { w: 18, h: 32, neck: 8, nh: 10, glass: null, see: true },
  syrup: { w: 18, h: 32, neck: 6, nh: 12, glass: null, see: true },
};
const LABEL = { 'vermouth-rosso': 'ROSSO', 'vermouth-bianco': 'BIANCO', bourbon: 'BOURBON', bitter: 'BITTER', gin: 'GIN', vodka: 'VODKA', 'triple-sec': 'TRIPLE', spumante: 'SPUMANTE', champagne: 'CHAMP.', soda: 'SODA', limone: 'LIMONE', zucchero: 'SCIROPPO', lime: 'LIME' };

function rounded(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

/** A bottle with its base at the origin, standing up (y grows down). */
export function drawBottle(ctx, id, glow = 0) {
  const b = BOTTLE[id], s = SHAPE[b.shape];
  const top = -s.h, neckTop = top - s.nh;
  ctx.save();
  if (glow) { ctx.shadowColor = `rgba(255,214,120,${glow})`; ctx.shadowBlur = 16; }
  // body
  ctx.beginPath();
  if (b.shape === 'square' || b.shape === 'squat' || b.shape === 'siphon') rounded(ctx, -s.w / 2, top, s.w, s.h, 3);
  else {
    ctx.moveTo(-s.w / 2, 0); ctx.lineTo(-s.w / 2, top + 10); ctx.quadraticCurveTo(-s.w / 2, top, -s.neck / 2, top - 4);
    ctx.lineTo(s.neck / 2, top - 4); ctx.quadraticCurveTo(s.w / 2, top, s.w / 2, top + 10); ctx.lineTo(s.w / 2, 0); ctx.closePath();
  }
  ctx.fillStyle = s.see ? b.liquid : s.glass;
  ctx.fill();
  ctx.shadowBlur = 0;
  if (s.see && s.glass) { ctx.fillStyle = s.glass; ctx.fill(); }
  ctx.lineWidth = 1.4; ctx.strokeStyle = 'rgba(10,6,4,.85)'; ctx.stroke();
  // neck and cap
  ctx.fillStyle = s.see ? b.liquid : s.glass;
  ctx.fillRect(-s.neck / 2, neckTop, s.neck, s.nh);
  ctx.strokeRect(-s.neck / 2, neckTop, s.neck, s.nh);
  if (b.shape === 'sparkling') { ctx.fillStyle = b.label; ctx.fillRect(-s.neck / 2 - 1, neckTop - 2, s.neck + 2, 13); }
  else if (b.shape === 'siphon') { ctx.fillStyle = '#9aa4ac'; ctx.fillRect(-7, neckTop - 6, 14, 10); ctx.fillRect(4, neckTop - 9, 9, 3); }
  else { ctx.fillStyle = b.shape === 'syrup' ? '#c9ccd0' : '#2a1c12'; ctx.fillRect(-s.neck / 2 - 0.5, neckTop - 4, s.neck + 1, 5); }
  // label
  const lw = s.w - 4, lh = Math.min(16, s.h * 0.42), ly = top + s.h * 0.35;
  ctx.fillStyle = b.label; ctx.fillRect(-lw / 2, ly, lw, lh);
  ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 0.6; ctx.strokeRect(-lw / 2, ly, lw, lh);
  const dark = ['#1e1a16', '#141414', '#2f6f73', '#c8202c', '#e8741c', '#6cbf3a'].includes(b.label);
  ctx.fillStyle = dark ? '#f6eedd' : '#2a1a10';
  ctx.font = '700 4.6px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(LABEL[id], 0, ly + lh / 2, lw - 1);
  // a glint
  ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fillRect(-s.w / 2 + 3, top + 6, 2.5, s.h - 12);
  ctx.restore();
}

/* ---------- glasses ---------- */

/** Inside of each glass: [bottom y, top y, half width at bottom, half width at top], from the counter. */
const BOWL = {
  'tumbler-basso': { stem: 0, y0: -5, y1: -44, w0: 21, w1: 23 },
  'tumbler-alto': { stem: 0, y0: -5, y1: -80, w0: 17, w1: 19 },
  coppetta: { stem: 30, y0: -34, y1: -58, w0: 6, w1: 31 },
  flute: { stem: 24, y0: -28, y1: -86, w0: 6, w1: 11 },
  calice: { stem: 26, y0: -30, y1: -80, w0: 12, w1: 22, round: true },
};

function bowlPath(ctx, g, x, y) {
  const s = BOWL[g];
  ctx.beginPath();
  if (s.round) {
    ctx.moveTo(x - s.w0, y + s.y0); ctx.bezierCurveTo(x - 30, y + s.y0 - 8, x - 26, y + s.y1 + 10, x - s.w1, y + s.y1);
    ctx.lineTo(x + s.w1, y + s.y1); ctx.bezierCurveTo(x + 26, y + s.y1 + 10, x + 30, y + s.y0 - 8, x + s.w0, y + s.y0);
  } else {
    ctx.moveTo(x - s.w0, y + s.y0); ctx.lineTo(x - s.w1, y + s.y1); ctx.lineTo(x + s.w1, y + s.y1); ctx.lineTo(x + s.w0, y + s.y0);
  }
  ctx.closePath();
}

export function drawGlass(ctx, g, x, y, box, ice, garnishId, cap, glow = 0) {
  const s = BOWL[g];
  ctx.save();
  if (glow) { ctx.shadowColor = `rgba(255,214,120,${glow})`; ctx.shadowBlur = 14; }
  if (s.stem) {
    ctx.fillStyle = 'rgba(220,235,240,.5)';
    ctx.beginPath(); ctx.ellipse(x, y - 1.5, s.w0 + 9, 3, 0, 0, TAU); ctx.fill();
    ctx.fillRect(x - 1.6, y + s.y0, 3.2, -s.y0);
  } else {
    ctx.fillStyle = 'rgba(220,235,240,.45)'; ctx.fillRect(x - s.w0 - 1, y - 5, (s.w0 + 1) * 2, 5);
  }
  ctx.shadowBlur = 0;
  // liquid, then ice, inside the bowl
  const vol = total(box), colour = colourOf(box);
  ctx.save();
  bowlPath(ctx, g, x, y); ctx.clip();
  ctx.fillStyle = 'rgba(200,225,235,.12)'; ctx.fillRect(x - 40, y + s.y1, 80, s.y0 - s.y1);
  if (vol > 0) {
    const k = Math.min(1, vol / (cap * (ice ? 0.75 : 1)));
    const level = y + s.y0 + (s.y1 - s.y0) * (ice ? 0.12 + k * 0.85 : k);
    ctx.fillStyle = colour; ctx.globalAlpha = 0.9;
    ctx.fillRect(x - 40, level, 80, y + s.y0 - level + 1);
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x - 40, level, 80, 1.4);
  }
  if (ice) {
    ctx.fillStyle = 'rgba(235,248,255,.55)'; ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 0.8;
    const n = s.stem ? 0 : g === 'tumbler-alto' ? 6 : 4;
    for (let i = 0; i < n; i++) {
      const cx = x + ((i % 2) ? 7 : -7) + (i % 3) - 1, cy = y + s.y0 - 9 - i * 11;
      ctx.save(); ctx.translate(cx, cy); ctx.rotate((i * 0.7) % 1 - 0.4); ctx.fillRect(-7, -6, 14, 12); ctx.strokeRect(-7, -6, 14, 12); ctx.restore();
    }
    if (g === 'calice') for (let i = 0; i < 3; i++) { ctx.save(); ctx.translate(x - 8 + i * 8, y + s.y0 - 10 - (i % 2) * 8); ctx.rotate(i * 0.5); ctx.fillRect(-6, -5, 12, 10); ctx.strokeRect(-6, -5, 12, 10); ctx.restore(); }
  }
  ctx.restore();
  bowlPath(ctx, g, x, y);
  ctx.strokeStyle = 'rgba(235,248,255,.85)'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x - s.w1 + 3, y + s.y1 + 4); ctx.lineTo(x - s.w0 + 2, y + s.y0 - 4); ctx.stroke();
  if (garnishId) {
    ctx.font = '15px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(GARNISH[garnishId].icon, x + s.w1 - 2, y + s.y1 - 2);
  }
  ctx.restore();
}

function drawTool(ctx, tool, x, y, box, glow, lift = 0, tilt = 0) {
  ctx.save();
  ctx.translate(x, y - lift); ctx.rotate(tilt);
  if (glow) { ctx.shadowColor = `rgba(255,214,120,${glow})`; ctx.shadowBlur = 14; }
  if (tool === 'shaker') {
    const g = ctx.createLinearGradient(-17, 0, 17, 0);
    g.addColorStop(0, '#7d858c'); g.addColorStop(0.4, '#e6ebef'); g.addColorStop(1, '#6d747a');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(-17, -44); ctx.lineTo(17, -44); ctx.lineTo(14, 0); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-15, -46); ctx.lineTo(-10, -62); ctx.lineTo(10, -62); ctx.lineTo(15, -46); ctx.closePath(); ctx.fill();
    ctx.fillRect(-5, -70, 10, 9);
    ctx.shadowBlur = 0; ctx.strokeStyle = '#3a3f44'; ctx.lineWidth = 1; ctx.stroke();
    const k = Math.min(1, total(box) / 30);
    if (k > 0) { ctx.fillStyle = colourOf(box); ctx.fillRect(18, -2, 3, -40 * k); }
  } else if (tool === 'mixing') {
    ctx.save();
    ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(-20, -52); ctx.lineTo(20, -52); ctx.lineTo(18, 0); ctx.closePath();
    ctx.fillStyle = 'rgba(210,230,240,.25)'; ctx.fill();
    ctx.clip();
    const vol = total(box);
    if (vol > 0) {
      const level = -4 - Math.min(1, vol / 40) * 44;
      ctx.fillStyle = colourOf(box); ctx.globalAlpha = 0.85; ctx.fillRect(-22, level, 44, -level); ctx.globalAlpha = 1;
    }
    ctx.fillStyle = 'rgba(235,248,255,.6)';
    for (let i = 0; i < 4; i++) ctx.fillRect(-12 + (i % 2) * 12, -12 - i * 9, 11, 9);
    ctx.restore();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(235,248,255,.85)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(-20, -52); ctx.lineTo(20, -52); ctx.lineTo(18, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(20, -52); ctx.lineTo(26, -50); ctx.stroke();
  }
  ctx.restore();
}

/* ---------- Nino ---------- */

const SKIN = '#e2b593', SHIRT = '#f1ece2', VEST = '#244a3b', TIE = '#8a1f2c', HAIR = '#2c1d14';

function arm(ctx, sx, sy, hx, hy, bend = 1) {
  const mx = (sx + hx) / 2 + bend * 10, my = (sy + hy) / 2 + 8;
  ctx.strokeStyle = '#c9c2b4'; ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(mx, my, hx, hy); ctx.stroke();
  ctx.strokeStyle = SHIRT; ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(mx, my, hx, hy); ctx.stroke();
  // rolled sleeve and forearm
  ctx.strokeStyle = SKIN; ctx.lineWidth = 9;
  const fx = mx + (hx - mx) * 0.45, fy = my + (hy - my) * 0.45;
  ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(hx, hy); ctx.stroke();
  ctx.fillStyle = SKIN; ctx.beginPath(); ctx.arc(hx, hy, 6.5, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(80,40,20,.5)'; ctx.lineWidth = 1; ctx.stroke();
}

function head(ctx, x, y, look, blink, smile) {
  ctx.fillStyle = SKIN;
  ctx.fillRect(x - 7, y + 18, 14, 14);
  ctx.beginPath(); ctx.ellipse(x - 22, y + 2, 4, 6, 0, 0, TAU); ctx.ellipse(x + 22, y + 2, 4, 6, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x, y, 22, 25, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(90,50,30,.55)'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = HAIR;
  ctx.beginPath(); ctx.ellipse(x, y - 14, 23, 13, 0, Math.PI, TAU); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - 23, y - 12); ctx.quadraticCurveTo(x - 6, y - 26, x + 14, y - 16); ctx.quadraticCurveTo(x + 2, y - 10, x - 23, y - 8); ctx.fill();
  ctx.fillStyle = '#8a8580'; ctx.fillRect(x - 23, y - 8, 3, 10); ctx.fillRect(x + 20, y - 8, 3, 10);
  // eyes look where the hands are
  const ex = look * 2.4;
  if (blink) { ctx.strokeStyle = '#2a1a10'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x - 11, y - 1); ctx.lineTo(x - 4, y - 1); ctx.moveTo(x + 4, y - 1); ctx.lineTo(x + 11, y - 1); ctx.stroke(); }
  else {
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(x - 8, y - 1, 4.2, 3.4, 0, 0, TAU); ctx.ellipse(x + 8, y - 1, 4.2, 3.4, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#3a2416'; ctx.beginPath(); ctx.arc(x - 8 + ex, y - 0.5, 2.2, 0, TAU); ctx.arc(x + 8 + ex, y - 0.5, 2.2, 0, TAU); ctx.fill();
  }
  ctx.strokeStyle = HAIR; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(x - 13, y - 7); ctx.lineTo(x - 4, y - 8); ctx.moveTo(x + 4, y - 8); ctx.lineTo(x + 13, y - 7); ctx.stroke();
  ctx.fillStyle = '#c99474'; ctx.beginPath(); ctx.moveTo(x, y - 2); ctx.lineTo(x - 3, y + 7); ctx.lineTo(x + 3, y + 7); ctx.fill();
  // moustache and mouth
  ctx.fillStyle = HAIR;
  ctx.beginPath(); ctx.moveTo(x, y + 9); ctx.quadraticCurveTo(x - 10, y + 7, x - 13, y + 13); ctx.quadraticCurveTo(x - 6, y + 11, x, y + 12); ctx.quadraticCurveTo(x + 6, y + 11, x + 13, y + 13); ctx.quadraticCurveTo(x + 10, y + 7, x, y + 9); ctx.fill();
  ctx.strokeStyle = '#7a3a2a'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(x - 6, y + 16); ctx.quadraticCurveTo(x, y + 16 + smile * 4, x + 6, y + 16); ctx.stroke();
}

function torso(ctx, x, y, breath) {
  ctx.fillStyle = SHIRT;
  ctx.beginPath(); ctx.moveTo(x - 34, y + 8); ctx.quadraticCurveTo(x - 36, y - 4 - breath, x - 16, y - 8); ctx.lineTo(x + 16, y - 8); ctx.quadraticCurveTo(x + 36, y - 4 - breath, x + 34, y + 8); ctx.lineTo(x + 36, COUNTER + 4); ctx.lineTo(x - 36, COUNTER + 4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = VEST;
  ctx.beginPath(); ctx.moveTo(x - 30, y + 4); ctx.lineTo(x - 8, y - 4); ctx.lineTo(x, y + 28); ctx.lineTo(x + 8, y - 4); ctx.lineTo(x + 30, y + 4); ctx.lineTo(x + 32, COUNTER + 4); ctx.lineTo(x - 32, COUNTER + 4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d9b45a';
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(x + 1, y + 34 + i * 11, 1.8, 0, TAU); ctx.fill(); }
  ctx.fillStyle = TIE;
  ctx.beginPath(); ctx.moveTo(x - 7, y - 6); ctx.lineTo(x + 7, y - 6); ctx.lineTo(x + 3, y + 1); ctx.lineTo(x - 3, y + 1); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - 3, y + 1); ctx.lineTo(x + 3, y + 1); ctx.lineTo(x + 5, y + 24); ctx.lineTo(x, y + 30); ctx.lineTo(x - 5, y + 24); ctx.fill();
  ctx.fillStyle = '#f7f2e8'; ctx.beginPath(); ctx.moveTo(x - 9, y - 8); ctx.lineTo(x - 2, y - 3); ctx.lineTo(x - 12, y - 1); ctx.fill(); ctx.beginPath(); ctx.moveTo(x + 9, y - 8); ctx.lineTo(x + 2, y - 3); ctx.lineTo(x + 12, y - 1); ctx.fill();
}

/* ---------- the room ---------- */

function room(ctx, time) {
  const wall = ctx.createLinearGradient(0, 0, 0, COUNTER);
  wall.addColorStop(0, '#2a1a12'); wall.addColorStop(1, '#3b2518');
  ctx.fillStyle = wall; ctx.fillRect(0, 0, W, COUNTER);
  // the mirror behind the bottles
  const mirror = ctx.createLinearGradient(0, 20, W, 200);
  mirror.addColorStop(0, '#45392f'); mirror.addColorStop(0.5, '#5b4c3e'); mirror.addColorStop(1, '#3d322a');
  ctx.fillStyle = mirror; ctx.fillRect(6, 16, W - 12, 182);
  ctx.strokeStyle = '#b48a44'; ctx.lineWidth = 3; ctx.strokeRect(6, 16, W - 12, 182);
  ctx.strokeStyle = 'rgba(255,255,255,.06)'; ctx.lineWidth = 18;
  ctx.beginPath(); ctx.moveTo(40, 200); ctx.lineTo(150, 16); ctx.moveTo(230, 200); ctx.lineTo(320, 16); ctx.stroke();
  // shelves
  for (const y of [104, 190]) {
    ctx.fillStyle = '#5a3a22'; ctx.fillRect(4, y, W - 8, 7);
    ctx.fillStyle = '#c99a4c'; ctx.fillRect(4, y - 1.5, W - 8, 2);
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(4, y + 7, W - 8, 5);
  }
  // warm lamps
  for (const x of [70, 290]) {
    const g = ctx.createRadialGradient(x, 18, 2, x, 18, 140);
    g.addColorStop(0, `rgba(255,190,110,${0.24 + Math.sin(time * 1.3 + x) * 0.015})`); g.addColorStop(1, 'rgba(255,190,110,0)');
    ctx.fillStyle = g; ctx.fillRect(x - 140, 0, 280, 220);
    ctx.fillStyle = '#e9c27a'; ctx.beginPath(); ctx.ellipse(x, 12, 14, 5, 0, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = '#d9b45a'; ctx.font = '600 9px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('· BAR NINO · DAL 1962 ·', W / 2, 13);
}

function counter(ctx) {
  const top = ctx.createLinearGradient(0, COUNTER - 4, 0, COUNTER + 14);
  top.addColorStop(0, '#a26a3a'); top.addColorStop(1, '#6a4020');
  ctx.fillStyle = top; ctx.fillRect(0, COUNTER - 2, W, 16);
  ctx.fillStyle = 'rgba(255,230,190,.35)'; ctx.fillRect(0, COUNTER - 2, W, 1.5);
  ctx.fillStyle = '#3e2615'; ctx.fillRect(0, COUNTER + 14, W, H - COUNTER - 14);
  ctx.strokeStyle = '#2a190d'; ctx.lineWidth = 2;
  for (let x = 12; x < W; x += 58) ctx.strokeRect(x, COUNTER + 26, 46, H - COUNTER - 40);
  ctx.fillStyle = '#c99a4c'; ctx.fillRect(0, H - 10, W, 3);
}

function iceBucket(ctx, glow) {
  const x = ICE_X, y = COUNTER + 4;
  ctx.save();
  if (glow) { ctx.shadowColor = `rgba(255,214,120,${glow})`; ctx.shadowBlur = 14; }
  const g = ctx.createLinearGradient(x - 20, 0, x + 20, 0); g.addColorStop(0, '#7d858c'); g.addColorStop(0.5, '#dfe5ea'); g.addColorStop(1, '#6d747a');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 18, y); ctx.lineTo(x - 21, y - 30); ctx.lineTo(x + 21, y - 30); ctx.lineTo(x + 18, y); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(235,248,255,.9)';
  for (let i = 0; i < 5; i++) ctx.fillRect(x - 16 + i * 7, y - 36 + (i % 2) * 3, 8, 7);
  ctx.restore();
}

function dish(ctx, glow) {
  const x = DISH_X, y = COUNTER + 2;
  ctx.save();
  if (glow) { ctx.shadowColor = `rgba(255,214,120,${glow})`; ctx.shadowBlur = 14; }
  ctx.fillStyle = '#e8e2d4'; ctx.beginPath(); ctx.ellipse(x, y, 30, 6, 0, 0, TAU); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.font = '11px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ['🍊', '🍋', '🟢', '🫒', '🍒'].forEach((e, i) => ctx.fillText(e, x - 22 + i * 11, y - 5 - (i % 2) * 3));
  ctx.restore();
}

/**
 * The scene keeps its own little animations: reaching for a bottle,
 * putting it back, shaking, pouring.
 */
export function createScene(canvas) {
  const ctx = canvas.getContext('2d');
  let hand = null, reach = null, time = 0, blinkAt = 2, smileT = 0, dpr = 1, cssW = 360;

  function resize() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cssW = Math.max(1, r.width);
    canvas.width = Math.round(r.width * dpr);
    canvas.height = Math.round(r.height * dpr);
  }

  /** ui: { pouring, working, straining (0…1), glow: {kind, id} } */
  function draw(bar, ui, dt) {
    time += dt;
    if (bar.hand !== hand) { reach = { from: hand, to: bar.hand, t: 0 }; hand = bar.hand; }
    if (reach) { reach.t += dt / 0.45; if (reach.t >= 1) reach = null; }
    if (ui.smile) smileT = 1.5;
    smileT = Math.max(0, smileT - dt);
    const k = (canvas.width / W);
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.clearRect(0, 0, W, H);
    room(ctx, time);
    const glow = (kind, id) => (ui.glow && ui.glow.kind === kind && (!id || ui.glow.id === id) ? 0.55 + Math.sin(time * 6) * 0.35 : 0);
    // bottles; the one in hand (or travelling) is not on the shelf
    const away = new Set([hand, reach?.from, reach?.to].filter(Boolean));
    for (const b of BOTTLES) {
      if (away.has(b.id) && !(reach && reach.t < 0.5 && b.id === reach.to) && !(reach && reach.t >= 0.5 && b.id === reach.from)) continue;
      const p = SPOTS[b.id];
      ctx.save(); ctx.translate(p.x, p.y); drawBottle(ctx, b.id, glow('bottle', b.id)); ctx.restore();
    }
    // Nino
    const cx = W / 2, shoulders = 240, breath = Math.sin(time * 1.8) * 1.2;
    torso(ctx, cx, shoulders, breath);
    const blink = time > blinkAt && time < blinkAt + 0.12;
    if (time > blinkAt + 0.12) blinkAt = time + 2 + ((time * 7.3) % 3);
    const vessel = bar.tool && bar.tool !== 'glass' && !bar.strained ? TOOL_X : GLASS_X;
    let look = 0;
    // where the hands go
    let L = [cx - 40, COUNTER - 6 + breath * 0.3], Rh = [cx + 40, COUNTER - 6 + breath * 0.3];
    let held = null, tilt = 0, toolLift = 0, toolTilt = 0, shakerInHands = false;
    if (reach) {
      const id = reach.t < 0.5 ? reach.to : reach.from;
      const p = id ? SPOTS[id] : null;
      const u = reach.t < 0.5 ? reach.t * 2 : (1 - reach.t) * 2;
      if (p) {
        const e = u * u * (3 - 2 * u);
        Rh = [Rh[0] + (p.x - Rh[0]) * e, Rh[1] + (p.y - 30 - Rh[1]) * e];
        look = p.x < cx ? -1 : 1;
        if ((reach.t >= 0.5 && reach.to) || (reach.t < 0.5 && reach.from)) held = reach.t >= 0.5 ? reach.to : reach.from;
      }
    } else if (hand) {
      held = hand;
      look = vessel < cx ? -1 : 1;
      Rh = ui.pouring ? [vessel + 22, 222] : [cx + 52, 262];
      tilt = ui.pouring ? -2.2 : 0;
    } else if (ui.working && bar.tool === 'shaker') {
      const sh = Math.sin(time * 24) * 9;
      L = [cx - 12, 232 + sh]; Rh = [cx + 12, 232 + sh]; shakerInHands = true; toolLift = 0;
    } else if (ui.working && bar.tool === 'mixing') {
      L = [TOOL_X - 22, COUNTER - 22];
      Rh = [TOOL_X + Math.cos(time * 9) * 7, COUNTER - 62 + Math.sin(time * 9) * 3];
      look = 1;
    } else if (ui.straining > 0) {
      Rh = [GLASS_X + 52, 236]; L = [GLASS_X + 30, 250];
      toolLift = 1; toolTilt = -1.1; look = -1;
    }
    arm(ctx, cx - 30, shoulders + 2, L[0], L[1], -1);
    head(ctx, cx, 200 + breath * 0.4, look, blink, smileT > 0 ? 1 : 0.2);
    // counter and what stands on it
    counter(ctx);
    iceBucket(ctx, glow('ice'));
    dish(ctx, glow('garnish'));
    if (bar.glass) drawGlass(ctx, bar.glass, GLASS_X, COUNTER + 4, bar.inGlass, bar.ice, bar.garnish, ui.cap || 30, glow('serve') || glow('glass'));
    else { ctx.strokeStyle = glow('glass') ? `rgba(255,214,120,${glow('glass')})` : 'rgba(255,255,255,.18)'; ctx.setLineDash([4, 4]); ctx.strokeRect(GLASS_X - 22, COUNTER - 60, 44, 62); ctx.setLineDash([]); }
    if (bar.tool && bar.tool !== 'glass' && !bar.strained && !shakerInHands) {
      if (toolLift) drawTool(ctx, bar.tool, GLASS_X + 34, 236, bar.inTool, 0, 0, toolTilt);
      else drawTool(ctx, bar.tool, TOOL_X, COUNTER + 4, bar.inTool, glow('work') || glow('strain'));
    } else if (!bar.tool) {
      ctx.strokeStyle = glow('tool') ? `rgba(255,214,120,${glow('tool')})` : 'rgba(255,255,255,.12)'; ctx.setLineDash([4, 4]); ctx.strokeRect(TOOL_X - 22, COUNTER - 60, 44, 62); ctx.setLineDash([]);
    }
    if (shakerInHands) drawTool(ctx, 'shaker', cx, 250 + Math.sin(time * 24) * 9, bar.inTool, 0, 0, Math.sin(time * 24) * 0.15);
    if (ui.straining > 0) {
      ctx.strokeStyle = colourOf(bar.inTool) || 'rgba(255,255,255,.4)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(GLASS_X + 14, 232); ctx.quadraticCurveTo(GLASS_X + 4, 250, GLASS_X + 2, COUNTER - 30); ctx.stroke();
    }
    // the bottle in the hand, and the stream
    if (held) {
      ctx.save(); ctx.translate(Rh[0], Rh[1] + 14); ctx.rotate(tilt); drawBottle(ctx, held); ctx.restore();
      if (ui.pouring && !reach) {
        const mouth = [Rh[0] - 14, Rh[1] - 26];
        ctx.strokeStyle = BOTTLE[held].liquid; ctx.lineWidth = 2.4; ctx.globalAlpha = 0.9;
        const bottom = bar.tool && bar.tool !== 'glass' && !bar.strained ? COUNTER - 50 : COUNTER - 40;
        ctx.beginPath(); ctx.moveTo(mouth[0], mouth[1]); ctx.quadraticCurveTo(mouth[0] - 6, mouth[1] + 10, vessel, bottom); ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
    arm(ctx, cx + 30, shoulders + 2, Rh[0], Rh[1], 1);
  }

  /** Which bottle is at a point of the canvas (css pixels), for taps. */
  function hit(px, py) {
    const k = cssW / W, x = px / k, y = py / k;
    for (const b of BOTTLES) {
      const p = SPOTS[b.id];
      if (Math.abs(x - p.x) <= SPOT_SIZE.w / 2 && y <= p.y + 4 && y >= p.y - SPOT_SIZE.h) return b.id;
    }
    return null;
  }

  resize();
  return { draw, resize, hit };
}
