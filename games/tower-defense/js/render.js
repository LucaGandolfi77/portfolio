/* Rendering Canvas: tutto in coordinate logiche 960x600 */

import { VIEW_W, VIEW_H, PATH, PATH_WIDTH, PATH_LENGTH, TOWERS, PHARMA_MAPS } from './config.js';
import { state } from './state.js';
import { canPlace } from './entities.js';
import { SPRITE_NAMES, ATLAS, DRUG_COLORS } from './pharma-data.js';

/* ---------------- Atlante sprite Pharma (modellato e renderizzato con Blender) ---------------- */

const atlas = new Image();
let atlasReady = false;
atlas.onload = () => { atlasReady = true; };
atlas.src = ATLAS.src;

function drawSprite(ctx, name, cx, cy, size, rotation) {
  const idx = SPRITE_NAMES.indexOf(name);
  if (idx < 0 || !atlasReady) return false;
  const sx = (idx % ATLAS.cols) * ATLAS.cell;
  const sy = Math.floor(idx / ATLAS.cols) * ATLAS.cell;
  if (rotation) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rotation);
    ctx.drawImage(atlas, sx, sy, ATLAS.cell, ATLAS.cell, -size / 2, -size / 2, size, size);
    ctx.restore();
  } else {
    ctx.drawImage(atlas, sx, sy, ATLAS.cell, ATLAS.cell, cx - size / 2, cy - size / 2, size, size);
  }
  return true;
}

let dpr = 1;

export function resizeCanvas(canvas) {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(VIEW_W * dpr);
  canvas.height = Math.round(VIEW_H * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

function rr(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, radius);
  else {
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }
}


/* ---------------- Sfondo Pharma: tessuto e vaso, disegnati una volta per mappa ---------------- */

let bgCache = null;
let bgKey = '';
let pathCum = null;
let pathCumFor = null;

function seeded(seed) {
  let x = seed >>> 0;
  return () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 4294967296; };
}

function buildPharmaBackground() {
  const map = PHARMA_MAPS[state.mapId];
  const c = document.createElement('canvas');
  c.width = Math.round(VIEW_W * dpr);
  c.height = Math.round(VIEW_H * dpr);
  const g = c.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);

  const grad = g.createLinearGradient(0, 0, VIEW_W, VIEW_H);
  grad.addColorStop(0, map.tissue[0]);
  grad.addColorStop(0.5, map.tissue[1]);
  grad.addColorStop(1, map.tissue[2]);
  g.fillStyle = grad;
  g.fillRect(0, 0, VIEW_W, VIEW_H);

  /* Cellule del tessuto: cerchi tenui con nucleo */
  const rnd = seeded(map.id.charCodeAt(0) * 977);
  for (let i = 0; i < 110; i++) {
    const x = rnd() * VIEW_W, y = rnd() * VIEW_H, r = 14 + rnd() * 34;
    g.fillStyle = 'rgba(255,255,255,' + (0.012 + rnd() * 0.022).toFixed(3) + ')';
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.03)';
    g.lineWidth = 1.5;
    g.stroke();
    g.fillStyle = 'rgba(0,0,0,0.12)';
    g.beginPath(); g.arc(x + r * 0.1, y - r * 0.1, r * 0.32, 0, Math.PI * 2); g.fill();
  }
  const glow = g.createRadialGradient(VIEW_W * 0.5, VIEW_H * 0.45, 20, VIEW_W * 0.5, VIEW_H * 0.45, VIEW_W * 0.6);
  glow.addColorStop(0, map.glow);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, VIEW_W, VIEW_H);

  /* Vaso: parete, lume interno */
  const trace = () => {
    g.beginPath();
    g.moveTo(PATH[0].x, PATH[0].y);
    for (let i = 1; i < PATH.length; i++) g.lineTo(PATH[i].x, PATH[i].y);
  };
  g.lineCap = 'round';
  g.lineJoin = 'round';
  trace(); g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = PATH_WIDTH + 26; g.stroke();
  trace(); g.strokeStyle = map.wall; g.lineWidth = PATH_WIDTH + 12; g.stroke();
  trace(); g.strokeStyle = map.lumen; g.lineWidth = PATH_WIDTH + 4; g.stroke();
  trace(); g.strokeStyle = 'rgba(255,255,255,0.05)'; g.lineWidth = PATH_WIDTH - 12; g.stroke();
  return c;
}

function pathPoint(dist) {
  if (pathCumFor !== PATH) {
    pathCum = [0];
    for (let i = 1; i < PATH.length; i++) {
      pathCum.push(pathCum[i - 1] + Math.hypot(PATH[i].x - PATH[i - 1].x, PATH[i].y - PATH[i - 1].y));
    }
    pathCumFor = PATH;
  }
  const total = pathCum[pathCum.length - 1];
  let d = ((dist % total) + total) % total;
  let i = 1;
  while (i < pathCum.length - 1 && pathCum[i] < d) i++;
  const seg = pathCum[i] - pathCum[i - 1] || 1;
  const t = (d - pathCum[i - 1]) / seg;
  return {
    x: PATH[i - 1].x + (PATH[i].x - PATH[i - 1].x) * t,
    y: PATH[i - 1].y + (PATH[i].y - PATH[i - 1].y) * t,
    a: Math.atan2(PATH[i].y - PATH[i - 1].y, PATH[i].x - PATH[i - 1].x)
  };
}

function drawPharmaBackground(ctx, time) {
  const key = state.mapId + '|' + dpr;
  if (bgKey !== key) { bgCache = buildPharmaBackground(); bgKey = key; }
  ctx.drawImage(bgCache, 0, 0, VIEW_W, VIEW_H);

  /* Globuli rossi che scorrono lungo il vaso (decorazione, nessun costo di gioco) */
  const total = PATH_LENGTH || 1;
  ctx.globalAlpha = 0.5;
  for (let i = 0; i < 14; i++) {
    const p = pathPoint(time * 0.012 + i * total / 14);
    const off = ((i * 37) % 21 - 10);
    const px = p.x - Math.sin(p.a) * off;
    const py = p.y + Math.cos(p.a) * off;
    drawSprite(ctx, 'd_rbc', px, py, 22, time * 0.0007 + i);
  }
  ctx.globalAlpha = 1;

  /* Entrata e uscita */
  const start = PATH[0];
  const end = PATH[PATH.length - 1];
  ctx.fillStyle = 'rgba(248,113,113,0.9)';
  ctx.beginPath(); ctx.arc(Math.max(14, start.x + 8), start.y, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(74,222,128,0.9)';
  ctx.beginPath(); ctx.arc(Math.min(VIEW_W - 14, end.x - 8), Math.min(VIEW_H - 14, end.y), 7, 0, Math.PI * 2); ctx.fill();
}

function drawPharmaTower(ctx, tower, time) {
  const size = 62 + Math.min(tower.level, 8) * 0.9;
  ctx.save();
  if (tower.kind === 'zone') {
    const pulse = 0.5 + 0.5 * Math.sin(time * 0.003 + tower.x);
    const g = ctx.createRadialGradient(tower.x, tower.y, 10, tower.x, tower.y, tower.range);
    g.addColorStop(0, 'rgba(192,132,252,0.20)');
    g.addColorStop(1, 'rgba(192,132,252,0.03)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(tower.x, tower.y, tower.range, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(216,180,254,' + (0.25 + pulse * 0.25).toFixed(2) + ')';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 8]);
    ctx.lineDashOffset = -time * 0.02;
    ctx.beginPath(); ctx.arc(tower.x, tower.y, tower.range, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
  if (tower.flash > 0) {
    ctx.fillStyle = tower.color;
    ctx.globalAlpha = Math.min(0.35, tower.flash / 300);
    ctx.beginPath(); ctx.arc(tower.x, tower.y, 28, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  const drawn = drawSprite(ctx, tower.sprite, tower.x, tower.y - size * 0.13, size, 0);
  if (!drawn) {
    ctx.fillStyle = tower.color;
    ctx.beginPath(); ctx.arc(tower.x, tower.y, 16, 0, Math.PI * 2); ctx.fill();
  }
  /* Indicatore di mira */
  if (tower.kind !== 'zone') {
    ctx.translate(tower.x, tower.y);
    ctx.rotate(tower.angle);
    ctx.fillStyle = tower.color;
    ctx.beginPath();
    ctx.moveTo(25, 0); ctx.lineTo(19, -4); ctx.lineTo(19, 4); ctx.closePath();
    ctx.fill();
    ctx.rotate(-tower.angle);
    ctx.translate(-tower.x, -tower.y);
  }
  const pips = Math.min(tower.level, 8);
  for (let i = 0; i < pips; i++) {
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(tower.x - 15 + i * 4, tower.y + 22, 2.6, 2.6);
  }
  ctx.restore();
}

function drawPharmaEnemy(ctx, e, time) {
  const size = e.radius * 4.2 * (e.sizeMul || 1);
  const rot = e.spin ? time * 0.0013 + e.spinOffset : e.angle + Math.sin(time * 0.006 + e.spinOffset) * 0.12;

  if (e.vuln > 0 || e.zone) {
    ctx.strokeStyle = 'rgba(232,121,249,0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(e.x, e.y, e.radius + 5, 0, Math.PI * 2); ctx.stroke();
  }
  if (e.guard > 0) {
    ctx.strokeStyle = 'rgba(251,191,36,0.55)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([3, 4]);
    ctx.beginPath(); ctx.arc(e.x, e.y, e.radius + 9, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
  if (e.hitFlash > 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.arc(e.x, e.y, e.radius + 2, 0, Math.PI * 2); ctx.fill();
  }
  if (!drawSprite(ctx, e.sprite, e.x, e.y, size, rot)) {
    ctx.fillStyle = e.color;
    ctx.beginPath(); ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2); ctx.fill();
  }
  /* Resistenze acquisite: puntini colorati per classe di farmaco */
  let n = 0;
  for (const drug in e.resist) {
    if (!e.resist[drug]) continue;
    ctx.fillStyle = DRUG_COLORS[drug];
    ctx.beginPath();
    ctx.arc(e.x - 6 + n * 7, e.y + e.radius + 5, 2.8, 0, Math.PI * 2);
    ctx.fill();
    n++;
  }
}

function drawBackground(ctx, time) {
  const g = ctx.createLinearGradient(0, 0, VIEW_W, VIEW_H);
  g.addColorStop(0, '#0a1220');
  g.addColorStop(0.55, '#0d1728');
  g.addColorStop(1, '#0a101c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  ctx.strokeStyle = 'rgba(125, 211, 252, 0.045)';
  ctx.lineWidth = 1;
  const step = 40;
  ctx.beginPath();
  for (let x = 0; x <= VIEW_W; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, VIEW_H); }
  for (let y = 0; y <= VIEW_H; y += step) { ctx.moveTo(0, y); ctx.lineTo(VIEW_W, y); }
  ctx.stroke();

  /* Bagliori ambientali */
  const glow = ctx.createRadialGradient(VIEW_W * 0.5, VIEW_H * 0.45, 20, VIEW_W * 0.5, VIEW_H * 0.45, VIEW_W * 0.55);
  glow.addColorStop(0, 'rgba(56,189,248,0.055)');
  glow.addColorStop(1, 'rgba(56,189,248,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  /* Linea di scansione */
  const scanY = (time * 0.035) % (VIEW_H + 120) - 60;
  const scan = ctx.createLinearGradient(0, scanY - 30, 0, scanY + 30);
  scan.addColorStop(0, 'rgba(125,211,252,0)');
  scan.addColorStop(0.5, 'rgba(125,211,252,0.035)');
  scan.addColorStop(1, 'rgba(125,211,252,0)');
  ctx.fillStyle = scan;
  ctx.fillRect(0, scanY - 30, VIEW_W, 60);
}

function tracePath(ctx) {
  ctx.beginPath();
  ctx.moveTo(PATH[0].x, PATH[0].y);
  for (let i = 1; i < PATH.length; i++) ctx.lineTo(PATH[i].x, PATH[i].y);
}

function drawPath(ctx, time) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  tracePath(ctx);
  ctx.strokeStyle = 'rgba(56,189,248,0.10)';
  ctx.lineWidth = PATH_WIDTH + 18;
  ctx.stroke();

  tracePath(ctx);
  ctx.strokeStyle = '#1d2b40';
  ctx.lineWidth = PATH_WIDTH;
  ctx.stroke();

  tracePath(ctx);
  ctx.strokeStyle = 'rgba(148,163,184,0.22)';
  ctx.lineWidth = 2;
  ctx.stroke();

  tracePath(ctx);
  ctx.strokeStyle = 'rgba(125,211,252,0.30)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([14, 26]);
  ctx.lineDashOffset = -(time * 0.045) % 40;
  ctx.stroke();
  ctx.setLineDash([]);

  /* Indicatori di ingresso / uscita */
  const start = PATH[0];
  const end = PATH[PATH.length - 1];
  ctx.fillStyle = 'rgba(248,113,113,0.9)';
  ctx.beginPath();
  ctx.arc(Math.max(14, start.x + 8), start.y, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(74,222,128,0.9)';
  ctx.beginPath();
  ctx.arc(Math.min(VIEW_W - 14, end.x - 8), end.y, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTower(ctx, tower, time) {
  if (tower.pharma) { drawPharmaTower(ctx, tower, time); return; }
  const def = TOWERS[tower.type];
  const size = 17 + tower.level * 0.5;

  ctx.save();
  ctx.translate(tower.x, tower.y);

  /* Base */
  ctx.shadowColor = tower.color;
  ctx.shadowBlur = tower.flash > 0 ? 22 : 10;
  rr(ctx, -size, -size, size * 2, size * 2, 6);
  ctx.fillStyle = '#111c2e';
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 2;
  ctx.strokeStyle = tower.color;
  ctx.stroke();

  /* Canne / indicatore direzione */
  ctx.rotate(tower.angle);
  ctx.fillStyle = tower.color;
  if (tower.kind === 'beam' || tower.kind === 'chain') {
    rr(ctx, 2, -3.5, size + 6, 7, 3);
  } else {
    rr(ctx, 2, -4, size + 9, 8, 2.5);
  }
  ctx.fill();
  ctx.rotate(-tower.angle);

  /* Glifo */
  ctx.fillStyle = tower.accent;
  ctx.font = 'bold 15px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(def.glyph, 0, 1);

  /* Livello */
  const pips = Math.min(tower.level, 8);
  for (let i = 0; i < pips; i++) {
    ctx.fillStyle = i < pips ? '#fde68a' : '#475569';
    ctx.fillRect(-size + 3 + i * 3.6, size - 5, 2.4, 2.4);
  }
  ctx.restore();
}

function drawEnemyShape(ctx, e) {
  const r = e.radius;
  ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : e.color;
  ctx.shadowColor = e.color;
  ctx.shadowBlur = e.boss ? 22 : 10;
  ctx.beginPath();
  switch (e.shape) {
    case 'triangle': {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(e.angle);
      ctx.moveTo(r * 1.2, 0);
      ctx.lineTo(-r, r * 0.85);
      ctx.lineTo(-r, -r * 0.85);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      break;
    }
    case 'square':
      ctx.rect(e.x - r, e.y - r, r * 2, r * 2);
      ctx.fill();
      break;
    case 'diamond':
      ctx.moveTo(e.x, e.y - r);
      ctx.lineTo(e.x + r, e.y);
      ctx.lineTo(e.x, e.y + r);
      ctx.lineTo(e.x - r, e.y);
      ctx.closePath();
      ctx.fill();
      break;
    case 'hexagon': {
      for (let i = 0; i < 6; i++) {
        const a = Math.PI / 6 + i * Math.PI / 3;
        const px = e.x + Math.cos(a) * r;
        const py = e.y + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'cross': {
      const w = r * 0.62;
      ctx.rect(e.x - w, e.y - r, w * 2, r * 2);
      ctx.rect(e.x - r, e.y - w, r * 2, w * 2);
      ctx.fill();
      break;
    }
    default:
      ctx.arc(e.x, e.y, r, 0, Math.PI * 2);
      ctx.fill();
  }
  ctx.shadowBlur = 0;
}

function drawEnemy(ctx, e, time) {
  ctx.save();
  if (e.slowUntil > state.elapsed) {
    ctx.fillStyle = 'rgba(125,211,252,0.14)';
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.radius + 6, 0, Math.PI * 2);
    ctx.fill();
  }
  if (e.healPulse > 0) {
    ctx.strokeStyle = 'rgba(52,211,153,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.radius + 8, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (e.sprite) drawPharmaEnemy(ctx, e, time);
  else drawEnemyShape(ctx, e);

  if (e.shield > 0) {
    ctx.strokeStyle = 'rgba(147,197,253,0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.radius + 4, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (e.boss) {
    ctx.fillStyle = '#fca5a5';
    ctx.font = 'bold 13px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('♛', e.x, e.y - e.radius - 16);
  }

  /* Barra HP */
  const w = Math.max(22, e.radius * 2.1);
  const x = e.x - w / 2;
  const y = e.y - e.radius - (e.boss ? 11 : 8);
  ctx.fillStyle = 'rgba(2,6,23,0.85)';
  rr(ctx, x - 1, y - 1, w + 2, 6, 2);
  ctx.fill();
  const pct = Math.max(0, Math.min(1, e.hp / e.maxHp));
  ctx.fillStyle = pct > 0.5 ? '#4ade80' : pct > 0.25 ? '#facc15' : '#f87171';
  rr(ctx, x, y, w * pct, 4, 2);
  ctx.fill();

  if (e.maxShield > 0 && e.shield > 0) {
    ctx.fillStyle = '#60a5fa';
    rr(ctx, x, y + 7, w * (e.shield / e.maxShield), 2.5, 1.5);
    ctx.fill();
  }
  ctx.restore();
}

export function draw(ctx, time) {
  const s = state;
  ctx.save();
  if (s.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
  }

  if (s.modeConfig.theme === 'pharma') {
    drawPharmaBackground(ctx, time);
  } else {
    drawBackground(ctx, time);
    drawPath(ctx, time);
  }

  /* Portata torre selezionata */
  if (s.selectedTower) {
    ctx.fillStyle = 'rgba(56,189,248,0.06)';
    ctx.strokeStyle = 'rgba(125,211,252,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.selectedTower.x, s.selectedTower.y, s.selectedTower.range, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 2;
    rr(ctx, s.selectedTower.x - 24, s.selectedTower.y - 24, 48, 48, 8);
    ctx.stroke();
  }

  for (const tower of s.towers) drawTower(ctx, tower, time);
  for (const e of s.enemies) drawEnemy(ctx, e, time);

  /* Proiettili */
  for (const p of s.projectiles) {
    for (let i = 0; i < p.trail.length; i++) {
      const pt = p.trail[i];
      ctx.globalAlpha = (i + 1) / (p.trail.length + 1) * 0.35;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = p.color;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.kind === 'splash' ? 6 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  /* Raggi */
  for (const b of s.beams) {
    const alpha = b.life / b.maxLife;
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = b.color;
    ctx.shadowColor = b.color;
    ctx.shadowBlur = 16;
    ctx.lineWidth = b.width || 3;
    ctx.beginPath();
    ctx.moveTo(b.x1, b.y1);
    ctx.lineTo(b.x2, b.y2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }

  /* Particelle */
  for (const p of s.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife));
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;

  /* Numeri fluttuanti */
  for (const f of s.floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life / f.maxLife));
    ctx.font = '800 ' + f.size + 'px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(2,6,23,0.85)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;

  /* Anteprima posizionamento */
  if (s.selectedTowerType && s.hoverInside) {
    const def = TOWERS[s.selectedTowerType];
    const ok = canPlace(s.hoverX, s.hoverY) &&
      (s.modeConfig.unlimitedMoney || s.money >= def.cost);
    const color = ok ? '#4ade80' : '#f87171';
    ctx.fillStyle = ok ? 'rgba(74,222,128,0.07)' : 'rgba(248,113,113,0.07)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 7]);
    ctx.beginPath();
    ctx.arc(s.hoverX, s.hoverY, def.range, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = def.color;
    rr(ctx, s.hoverX - 16, s.hoverY - 16, 32, 32, 6);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#0b1220';
    ctx.font = 'bold 14px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(def.glyph, s.hoverX, s.hoverY + 1);
  }

  /* Vignetta */
  const v = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.35, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.85);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  ctx.restore();
}
