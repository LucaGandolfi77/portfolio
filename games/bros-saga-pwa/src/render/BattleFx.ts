import { L } from '../i18n';
import type { CueButton, EnemyAttackKind } from '../game/types';

type G = CanvasRenderingContext2D;

export interface AttackPoint { x: number; y: number }
export interface AttackColors { body: string; accent: string; eye: string }

export interface EnemyAttackDraw {
  kind: EnemyAttackKind;
  name: string;
  button: CueButton | '';
  /** 0..1 travel progress from the enemy (right) to the defending cogmouse (left). */
  progress: number;
  /** True while the enemy is telegraphing, before the cue window opens. */
  windup: boolean;
  /** Boss phase 2: red callout and faster chains. */
  enraged?: boolean;
  time: number;
  from: AttackPoint;
  to: AttackPoint;
  colors: AttackColors;
}

const TAU = Math.PI * 2;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

const hexToRgb = (hex: string): [number, number, number] | null => {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return null;
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

const withAlpha = (hex: string, alpha: number) => {
  const rgb = hexToRgb(hex);
  return rgb ? `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha})` : hex;
};

const shade = (hex: string, amount: number) => {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  const c = (v: number) => Math.max(0, Math.min(255, v + amount));
  return `rgb(${c(rgb[0])},${c(rgb[1])},${c(rgb[2])})`;
};

function glowOrb(g: G, x: number, y: number, r: number, core: string, glow: string, alpha = 1) {
  g.save();
  g.globalAlpha = alpha;
  const grad = g.createRadialGradient(x, y, 1, x, y, r * 2.4);
  grad.addColorStop(0, withAlpha(glow, 0.75));
  grad.addColorStop(1, withAlpha(glow, 0));
  g.fillStyle = grad;
  g.beginPath(); g.arc(x, y, r * 2.4, 0, TAU); g.fill();
  g.fillStyle = core;
  g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  g.fillStyle = 'rgba(255,255,255,.7)';
  g.beginPath(); g.arc(x - r * 0.3, y - r * 0.32, Math.max(1, r * 0.28), 0, TAU); g.fill();
  g.restore();
}

function starShape(g: G, x: number, y: number, r: number, points = 5, inner = 0.45, rotation = -Math.PI / 2) {
  g.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const rad = i % 2 === 0 ? r : r * inner;
    const a = rotation + (i * Math.PI) / points;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
  }
  g.closePath();
}

function diamond(g: G, x: number, y: number, w: number, h: number, color: string, rotation = 0) {
  g.save();
  g.translate(x, y);
  g.rotate(rotation);
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(-w, 0); g.lineTo(0, -h); g.lineTo(w, 0); g.lineTo(0, h);
  g.closePath();
  g.fill();
  g.restore();
}

function lightning(g: G, x1: number, y1: number, x2: number, y2: number, seed: number, color: string, width = 2.5) {
  const segs = 6;
  const pts: [number, number][] = [];
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const off = i === 0 || i === segs ? 0 : Math.sin(seed * 12.7 + i * 9.3) * 7;
    pts.push([lerp(x1, x2, t) + nx * off, lerp(y1, y2, t) + ny * off]);
  }
  const stroke = (w: number, c: string, alpha: number) => {
    g.save();
    g.globalAlpha = alpha;
    g.strokeStyle = c;
    g.lineWidth = w;
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.beginPath();
    pts.forEach(([px, py], i) => { if (i === 0) g.moveTo(px, py); else g.lineTo(px, py); });
    g.stroke();
    g.restore();
  };
  stroke(width * 3, color, 0.25);
  stroke(width, color, 1);
  stroke(width * 0.45, '#ffffff', 0.9);
}

function gearShape(g: G, x: number, y: number, r: number, teeth: number, color: string, rotation: number) {
  g.save();
  g.translate(x, y);
  g.rotate(rotation);
  g.fillStyle = color;
  const inner = r * 0.72;
  g.beginPath();
  for (let i = 0; i < teeth; i++) {
    const a0 = (i / teeth) * TAU;
    const a1 = ((i + 0.34) / teeth) * TAU;
    const a2 = ((i + 0.5) / teeth) * TAU;
    const a3 = ((i + 0.66) / teeth) * TAU;
    const a4 = ((i + 1) / teeth) * TAU;
    g.lineTo(Math.cos(a0) * r, Math.sin(a0) * r);
    g.lineTo(Math.cos(a1) * r, Math.sin(a1) * r);
    g.lineTo(Math.cos(a2) * inner, Math.sin(a2) * inner);
    g.lineTo(Math.cos(a3) * inner, Math.sin(a3) * inner);
    g.lineTo(Math.cos(a4) * inner, Math.sin(a4) * inner);
  }
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(10,12,22,.55)';
  g.beginPath(); g.arc(0, 0, r * 0.3, 0, TAU); g.fill();
  g.restore();
}

function roundRect(g: G, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.lineTo(x + w - r, y);
  g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r);
  g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r);
  g.quadraticCurveTo(x, y, x + r, y);
  g.closePath();
}

function drawBanner(g: G, o: EnemyAttackDraw) {
  if (!o.name) return;
  const col = o.enraged ? '#ff8a6a' : o.button === 'b' ? '#7fd8f0' : '#f4c542';
  const text = `! ${o.name}${o.button ? `  [${o.button.toUpperCase()}]` : ''}`;
  g.save();
  g.font = 'bold 8px monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const w = Math.min(180, g.measureText(L(text)).width + 14);
  const cx = Math.max(120, Math.min(300, o.from.x - 78));
  const cy = 54 + Math.sin(o.time * 10) * 0.8;
  g.globalAlpha = 0.94;
  g.fillStyle = 'rgba(8,13,26,.86)';
  roundRect(g, cx - w / 2, cy - 6.5, w, 13, 4);
  g.fill();
  g.strokeStyle = col;
  g.lineWidth = 1;
  roundRect(g, cx - w / 2, cy - 6.5, w, 13, 4);
  g.stroke();
  g.fillStyle = col;
  g.fillText(L(text), cx, cy + 0.5);
  g.restore();
}

function drawWindup(g: G, o: EnemyAttackDraw) {
  const { from, to, colors, time } = o;
  const col = o.enraged ? '#ff8a6a' : o.button === 'b' ? '#7fd8f0' : '#f4c542';
  const pulse = 0.5 + 0.5 * Math.sin(time * 12);
  g.save();
  g.strokeStyle = withAlpha(col, 0.7 + pulse * 0.25);
  g.lineWidth = 2;
  g.setLineDash([4, 3]);
  g.beginPath();
  g.arc(from.x, from.y + 2, 18 + pulse * 3, 0, TAU);
  g.stroke();
  g.setLineDash([]);
  for (let i = 0; i < 4; i++) {
    const a = time * 4 + i * (TAU / 4);
    const dist = 28 - ((time * 28 + i * 7) % 18);
    g.fillStyle = withAlpha(colors.accent, 0.85);
    g.fillRect(Math.round(from.x + Math.cos(a) * dist), Math.round(from.y + 2 + Math.sin(a) * dist), 2, 2);
  }
  // dotted line hinting where the attack is aimed
  g.fillStyle = withAlpha(col, 0.45);
  for (let k = 1; k <= 5; k++) {
    const t = k / 6;
    const px = lerp(from.x - 22, to.x + 12, t);
    const py = lerp(from.y + 4, to.y - 12, t) - Math.sin(t * Math.PI) * 10;
    g.fillRect(Math.round(px), Math.round(py), 2, 2);
  }
  g.restore();
}

/**
 * Draws the active enemy attack travelling from its stage slot on the right
 * toward the defending cogmouse on the left. Every EnemyAttackKind has its own
 * silhouette and motion so each enemy reads differently.
 */
export function drawEnemyAttack(g: G, o: EnemyAttackDraw) {
  const { from, to, colors, time } = o;
  const { body, accent } = colors;
  if (o.windup) {
    drawWindup(g, o);
    drawBanner(g, o);
    return;
  }
  const p = clamp01(o.progress);
  switch (o.kind) {
    case 'bounce': {
      const bx = lerp(from.x, to.x, p);
      const ground = lerp(from.y + 15, to.y + 12, p);
      const hop = Math.abs(Math.sin(p * Math.PI * 2.5)) * 18 * (1 - p * 0.35);
      const by = ground - 8 - hop;
      g.fillStyle = 'rgba(10,12,22,.25)';
      g.beginPath(); g.ellipse(bx, ground + 2, 9, 2.2, 0, 0, TAU); g.fill();
      glowOrb(g, bx, by, 8.5, body, accent, 1);
      g.fillStyle = accent;
      g.beginPath(); g.ellipse(bx, by + 3, 4.6, 3.2, 0, 0, TAU); g.fill();
      g.fillStyle = colors.eye;
      g.fillRect(Math.round(bx) - 4, Math.round(by) - 4, 2, 2);
      g.fillRect(Math.round(bx) + 2, Math.round(by) - 4, 2, 2);
      break;
    }
    case 'bite': {
      const mx = lerp(from.x, to.x, p);
      const my = lerp(from.y, to.y, p) - Math.sin(p * Math.PI) * 8;
      const open = p < 0.82 ? Math.sin((p / 0.82) * Math.PI) * 9 + 2 : 0.5;
      g.strokeStyle = withAlpha(accent, 0.45);
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(mx + 20, my - 6); g.lineTo(mx + 34, my - 6);
      g.moveTo(mx + 22, my + 6); g.lineTo(mx + 32, my + 6);
      g.stroke();
      g.fillStyle = body;
      g.beginPath();
      g.moveTo(mx + 16, my - 10 - open * 0.5); g.lineTo(mx - 17, my - 2 - open); g.lineTo(mx + 14, my - 0.5);
      g.closePath(); g.fill();
      g.beginPath();
      g.moveTo(mx + 16, my + 10 + open * 0.5); g.lineTo(mx - 17, my + 2 + open); g.lineTo(mx + 14, my + 0.5);
      g.closePath(); g.fill();
      g.fillStyle = accent;
      for (let k = 0; k < 3; k++) {
        const tx = mx - 12 + k * 8;
        const innerT = my - 2 - open * (0.6 - k * 0.12);
        g.beginPath(); g.moveTo(tx, innerT); g.lineTo(tx + 4, innerT); g.lineTo(tx + 2, innerT + 4); g.closePath(); g.fill();
        const innerB = my + 2 + open * (0.6 - k * 0.12);
        g.beginPath(); g.moveTo(tx, innerB); g.lineTo(tx + 4, innerB); g.lineTo(tx + 2, innerB - 4); g.closePath(); g.fill();
      }
      break;
    }
    case 'dive': {
      const dx = lerp(from.x, to.x, p);
      const dy = lerp(from.y - 14, to.y - 2, p) - Math.sin(p * Math.PI) * 16;
      g.strokeStyle = withAlpha(accent, 0.55);
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(dx + 26, dy - 10); g.lineTo(dx + 8, dy - 2); g.stroke();
      g.beginPath(); g.moveTo(dx + 24, dy + 4); g.lineTo(dx + 8, dy + 2); g.stroke();
      g.fillStyle = body;
      g.beginPath(); g.moveTo(dx - 10, dy + 2); g.lineTo(dx + 6, dy - 11); g.lineTo(dx + 4, dy + 1); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(dx - 10, dy + 2); g.lineTo(dx + 6, dy + 11); g.lineTo(dx + 4, dy + 1); g.closePath(); g.fill();
      g.fillStyle = accent;
      g.beginPath(); g.moveTo(dx - 16, dy + 2); g.lineTo(dx - 8, dy - 2); g.lineTo(dx - 8, dy + 5); g.closePath(); g.fill();
      g.fillStyle = colors.eye;
      g.fillRect(Math.round(dx - 4), Math.round(dy - 3), 2, 2);
      break;
    }
    case 'ember': {
      const pos = (t: number) => {
        const tt = clamp01(t);
        return { x: lerp(from.x, to.x, tt), y: lerp(from.y, to.y - 4, tt) - Math.sin(tt * Math.PI) * 34 };
      };
      for (let k = 3; k >= 1; k--) {
        const q = pos(p - k * 0.07);
        glowOrb(g, q.x, q.y, 4 + (3 - k), accent, accent, 0.22 + (3 - k) * 0.12);
      }
      const cur = pos(p);
      const flicker = 1 + Math.sin(time * 26) * 0.12;
      glowOrb(g, cur.x, cur.y, 7.5 * flicker, body, accent, 1);
      glowOrb(g, cur.x, cur.y, 3.6, '#fff2b0', accent, 0.95);
      break;
    }
    case 'spore': {
      for (let k = 0; k < 3; k++) {
        const pk = clamp01(p - k * 0.07);
        const sx = lerp(from.x + 6, to.x + 10, pk);
        const ground = lerp(from.y + 13, to.y + 10, pk);
        const sy = ground - 5 - Math.abs(Math.sin(pk * Math.PI * 3 + k)) * 8;
        glowOrb(g, sx, sy, 6.5 - k, body, accent, 0.9 - k * 0.18);
        g.fillStyle = withAlpha(accent, 0.7);
        g.beginPath(); g.arc(sx + 5, sy - 4 - k * 2, 1.6, 0, TAU); g.fill();
        g.beginPath(); g.arc(sx - 6, sy - 2, 1.3, 0, TAU); g.fill();
      }
      break;
    }
    case 'roll': {
      const rx = lerp(from.x, to.x, p);
      const ry = lerp(from.y + 13, to.y + 8, p);
      g.strokeStyle = withAlpha(accent, 0.5);
      g.lineWidth = 1;
      for (let k = 0; k < 3; k++) {
        g.beginPath();
        g.moveTo(rx + 13 + k * 4, ry - 4 + k * 3);
        g.lineTo(rx + 22 + k * 4, ry - 4 + k * 3);
        g.stroke();
      }
      g.fillStyle = 'rgba(10,12,22,.25)';
      g.beginPath(); g.ellipse(rx, ry + 10, 11, 2.5, 0, 0, TAU); g.fill();
      g.save();
      g.translate(rx, ry);
      g.rotate(p * 16);
      g.fillStyle = body;
      g.beginPath(); g.arc(0, 0, 10, 0, TAU); g.fill();
      g.strokeStyle = shade(body, -40);
      g.lineWidth = 2;
      g.beginPath(); g.arc(0, 0, 10, 0, TAU); g.stroke();
      g.fillStyle = accent;
      g.fillRect(-5, -5, 4, 4);
      g.fillRect(2, 3, 4, 3);
      g.restore();
      break;
    }
    case 'gust': {
      const gx = lerp(from.x + 8, to.x - 6, p);
      const gy = lerp(from.y, to.y, p);
      for (let k = 0; k < 3; k++) {
        const yy = gy + (k - 1) * 9;
        const xx = gx - k * 9;
        g.strokeStyle = withAlpha(accent, 0.85 - k * 0.16);
        g.lineWidth = 2.4 - k * 0.4;
        g.beginPath();
        g.arc(xx + 12, yy, 11 + k * 3, Math.PI * 0.62, Math.PI * 1.38);
        g.stroke();
      }
      g.strokeStyle = withAlpha(body, 0.5);
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(gx + 30, gy - 6); g.lineTo(gx + 6, gy - 6);
      g.moveTo(gx + 26, gy + 8); g.lineTo(gx + 2, gy + 8);
      g.stroke();
      break;
    }
    case 'mimic': {
      const mx = lerp(from.x, to.x, p);
      const my = lerp(from.y, to.y, p) - Math.sin(p * Math.PI) * 8;
      const open = p < 0.78 ? Math.sin((p / 0.78) * Math.PI) * 9 + 1.5 : 0.5;
      g.fillStyle = shade(body, -54);
      g.fillRect(mx - 8, my - open, 16, open * 2 + 4);
      g.fillStyle = body;
      g.fillRect(mx - 9, my + 2, 18, 8);
      g.fillStyle = accent;
      g.fillRect(mx - 10, my - 8 - open, 20, 5);
      g.fillStyle = '#fff6d0';
      for (let k = 0; k < 3; k++) {
        const tx = mx - 6 + k * 6;
        g.fillRect(tx, my - 3 - open * 0.35, 2, 3);
        g.fillRect(tx + 3, my + 1 + open * 0.35, 2, 3);
      }
      g.fillStyle = colors.eye;
      g.fillRect(Math.round(mx) - 4, Math.round(my) + 5, 2, 2);
      g.fillRect(Math.round(mx) + 2, Math.round(my) + 5, 2, 2);
      break;
    }
    case 'ram': {
      const rx = lerp(from.x, to.x, p);
      const ry = lerp(from.y, to.y - 4, p) - Math.sin(p * Math.PI) * 5;
      g.strokeStyle = withAlpha(accent, 0.6);
      g.lineWidth = 2;
      for (let k = 0; k < 3; k++) {
        g.beginPath();
        g.moveTo(rx + 16 + k * 6, ry - 6 + k * 5);
        g.lineTo(rx + 28 + k * 6, ry - 6 + k * 5);
        g.stroke();
      }
      g.fillStyle = body;
      g.fillRect(rx - 12, ry - 10, 24, 20);
      g.strokeStyle = accent;
      g.lineWidth = 2;
      g.strokeRect(rx - 12, ry - 10, 24, 20);
      g.fillStyle = accent;
      for (const [ox, oy] of [[-8, -6], [8, -6], [-8, 6], [8, 6]]) {
        g.beginPath(); g.arc(rx + ox, ry + oy, 1.8, 0, TAU); g.fill();
      }
      g.fillStyle = shade(body, -30);
      g.fillRect(rx - 4, ry - 10, 4, 20);
      break;
    }
    case 'cloud': {
      const cx = lerp(from.x + 6, to.x + 6, p);
      const cy = lerp(from.y, to.y - 6, p) - Math.sin(p * Math.PI) * 6;
      g.save();
      g.globalAlpha = 0.9;
      g.fillStyle = body;
      for (const [ox, oy, r] of [[10, 2, 9], [0, -3, 11], [-11, 2, 8], [2, 4, 8]]) {
        g.beginPath(); g.arc(cx + ox, cy + oy, r, 0, TAU); g.fill();
      }
      g.fillStyle = accent;
      g.beginPath(); g.arc(cx - 2, cy - 5, 6, 0, TAU); g.fill();
      g.restore();
      g.strokeStyle = withAlpha(accent, 0.7);
      g.lineWidth = 1;
      for (let k = 0; k < 3; k++) {
        const dx = cx + (k - 1) * 9;
        const dy = cy + 8 + ((time * 34 + k * 9) % 12);
        g.beginPath(); g.moveTo(dx, dy); g.lineTo(dx - 2, dy + 4); g.stroke();
      }
      break;
    }
    case 'starfall': {
      for (let k = 0; k < 3; k++) {
        const pk = clamp01(p * 1.1 - k * 0.14);
        const sx = lerp(from.x + 4, to.x + (k - 1) * 7, pk);
        const sy = lerp(from.y - 12, to.y + (k - 1) * 4, pk) - Math.sin(pk * Math.PI) * (20 - k * 4);
        if (pk > 0.08) {
          const pt = Math.max(0, pk - 0.08);
          const prevX = lerp(from.x + 4, to.x + (k - 1) * 7, pt);
          const prevY = lerp(from.y - 12, to.y + (k - 1) * 4, pt) - Math.sin(pt * Math.PI) * (20 - k * 4);
          g.strokeStyle = withAlpha(accent, 0.5);
          g.lineWidth = 2;
          g.beginPath(); g.moveTo(prevX, prevY); g.lineTo(sx, sy); g.stroke();
        }
        g.fillStyle = k === 1 ? '#fff6c8' : body;
        starShape(g, sx, sy, 7 - k, 5, 0.45);
        g.fill();
        g.strokeStyle = accent;
        g.lineWidth = 1;
        g.stroke();
      }
      break;
    }
    case 'burrow': {
      const ground = lerp(from.y + 15, to.y + 12, p);
      const bx = lerp(from.x, to.x, p);
      g.fillStyle = 'rgba(10,12,22,.22)';
      g.beginPath(); g.ellipse(bx, ground + 1, 14, 2.6, 0, 0, TAU); g.fill();
      g.fillStyle = body;
      g.beginPath();
      g.moveTo(bx - 13, ground + 2);
      g.quadraticCurveTo(bx, ground - 15, bx + 13, ground + 2);
      g.closePath();
      g.fill();
      g.strokeStyle = accent;
      g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(bx - 8, ground); g.quadraticCurveTo(bx, ground - 9, bx + 8, ground); g.stroke();
      g.fillStyle = withAlpha(accent, 0.75);
      for (let k = 0; k < 4; k++) {
        const t = (time * 3 + k * 0.27) % 1;
        g.fillRect(Math.round(bx + 8 + t * 16), Math.round(ground - 4 - Math.sin(t * Math.PI) * 10 + k * 2), 2, 2);
      }
      if (p > 0.78) {
        const er = (p - 0.78) / 0.22;
        const tx = to.x, ty = to.y + 12;
        g.fillStyle = body;
        for (let k = -2; k <= 2; k++) {
          const h = (12 - Math.abs(k) * 2.5) * (0.5 + er * 0.5);
          g.beginPath();
          g.moveTo(tx + k * 7 - 4, ty);
          g.lineTo(tx + k * 7, ty - h);
          g.lineTo(tx + k * 7 + 4, ty);
          g.closePath();
          g.fill();
        }
      }
      break;
    }
    case 'icicle': {
      for (let k = -1; k <= 1; k++) {
        const pk = clamp01(p * 1.12 - Math.abs(k) * 0.04);
        const sx = lerp(from.x, to.x, pk);
        const sy = lerp(from.y, to.y + k * 11, pk) - Math.sin(pk * Math.PI) * 3;
        g.strokeStyle = withAlpha(accent, 0.45);
        g.lineWidth = 2;
        g.beginPath(); g.moveTo(sx + 14, sy); g.lineTo(sx + 3, sy); g.stroke();
        diamond(g, sx, sy, 9, 3.2, '#e8f8ff', 0);
        diamond(g, sx + 1, sy, 6, 2, accent, 0);
        g.fillStyle = '#ffffff';
        g.fillRect(Math.round(sx - 10), Math.round(sy), 2, 1);
        g.fillRect(Math.round(sx - 11), Math.round(sy) - 2, 1, 1);
      }
      break;
    }
    case 'sonic': {
      for (let k = 0; k < 3; k++) {
        const pk = clamp01(p * 1.1 - k * 0.09);
        const cx = lerp(from.x, to.x, pk) - 4;
        const cy = lerp(from.y, to.y, pk);
        const r = 9 + k * 5;
        g.strokeStyle = withAlpha(k === 0 ? accent : body, 0.85 - k * 0.22);
        g.lineWidth = 3 - k * 0.6;
        g.beginPath();
        g.arc(cx, cy, r, Math.PI * 0.6, Math.PI * 1.4);
        g.stroke();
      }
      break;
    }
    case 'sandquake': {
      for (let k = 0; k < 3; k++) {
        const pk = clamp01(p * 1.1 - k * 0.1);
        const wx = lerp(from.x + 8, to.x - 6, pk);
        const wy = lerp(from.y + 14, to.y + 12, pk);
        g.fillStyle = k === 1 ? accent : body;
        g.beginPath();
        g.moveTo(wx - 12, wy);
        g.lineTo(wx - 3, wy - 10 + k * 2);
        g.lineTo(wx + 5, wy - 5);
        g.lineTo(wx + 13, wy);
        g.closePath();
        g.fill();
        g.fillStyle = withAlpha(accent, 0.65);
        g.fillRect(Math.round(wx - 10 + ((time * 30 + k * 11) % 20)), Math.round(wy - 12 - k * 2), 2, 2);
      }
      if (p > 0.72) {
        const tx = to.x, ty = to.y + 12;
        g.strokeStyle = withAlpha(accent, 0.8);
        g.lineWidth = 1.5;
        for (let k = -2; k <= 2; k++) {
          g.beginPath();
          g.moveTo(tx + k * 4, ty);
          g.lineTo(tx + k * 8, ty - (k % 2 === 0 ? 9 : 6));
          g.stroke();
        }
      }
      break;
    }
    case 'frostbreath': {
      const tipX = lerp(from.x - 6, to.x - 4, p);
      const tipY = lerp(from.y, to.y, p);
      g.save();
      const grad = g.createLinearGradient(from.x, from.y, tipX, tipY);
      grad.addColorStop(0, withAlpha(accent, 0.75));
      grad.addColorStop(1, withAlpha('#ffffff', 0.45));
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(from.x - 6, from.y - 5);
      g.lineTo(tipX, tipY - 11);
      g.lineTo(tipX, tipY + 10);
      g.lineTo(from.x - 6, from.y + 5);
      g.closePath();
      g.fill();
      g.strokeStyle = withAlpha('#ffffff', 0.75);
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(from.x - 6, from.y);
      g.lineTo(tipX, tipY);
      g.stroke();
      g.restore();
      for (let k = 0; k < 4; k++) {
        const t = (time * 1.6 + k * 0.25) % 1;
        const fx = lerp(from.x, to.x, t);
        const fy = lerp(from.y, to.y, t) + Math.sin(time * 5 + k * 2) * 7;
        g.fillStyle = withAlpha('#ffffff', 0.8);
        g.fillRect(Math.round(fx), Math.round(fy), 2, 2);
      }
      break;
    }
    case 'thunderdive': {
      const cx = from.x - 12;
      const cy = from.y - 18;
      g.save();
      g.globalAlpha = 0.92;
      g.fillStyle = body;
      for (const [ox, oy, r] of [[8, 2, 8], [-2, -2, 10], [-12, 2, 7], [0, 4, 7]]) {
        g.beginPath(); g.arc(cx + ox, cy + oy, r, 0, TAU); g.fill();
      }
      g.restore();
      const bx = lerp(cx, to.x, p);
      const by = lerp(cy + 4, to.y, p);
      lightning(g, cx, cy + 4, bx, by, Math.floor(time * 22) + 3, accent, 2.4);
      if (p > 0.9) {
        g.fillStyle = '#ffffff';
        starShape(g, to.x, to.y, 8, 4, 0.35, time * 2);
        g.fill();
      }
      break;
    }
    case 'prism': {
      for (let k = -1; k <= 1; k++) {
        const pk = clamp01(p * 1.12 - Math.abs(k) * 0.05);
        const sx = lerp(from.x, to.x, pk);
        const sy = lerp(from.y, to.y + k * 12, pk) - Math.sin(pk * Math.PI) * 7 * Math.abs(k);
        const rot = (time * 6 + k) * 0.8;
        diamond(g, sx, sy, 7, 4, k === 0 ? '#ffffff' : accent, rot);
        diamond(g, sx, sy, 5, 2.5, body, rot);
        g.strokeStyle = withAlpha('#ffffff', 0.7);
        g.lineWidth = 1;
        g.beginPath(); g.moveTo(sx - 10, sy); g.lineTo(sx - 4, sy); g.stroke();
      }
      break;
    }
    case 'magma': {
      const mx = lerp(from.x, to.x, p);
      const my = lerp(from.y - 8, to.y - 6, p) - Math.sin(p * Math.PI) * 26;
      const flicker = 1 + Math.sin(time * 24) * 0.1;
      glowOrb(g, mx, my, 10 * flicker, body, accent, 1);
      g.strokeStyle = accent;
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(mx - 5, my - 3); g.lineTo(mx, my + 1); g.lineTo(mx + 4, my - 4);
      g.moveTo(mx - 2, my + 4); g.lineTo(mx + 3, my + 6);
      g.stroke();
      if (p > 0.85) {
        const tx = to.x, ty = to.y + 12;
        g.strokeStyle = withAlpha(accent, 0.85);
        g.lineWidth = 2;
        for (let k = 0; k < 5; k++) {
          const a = Math.PI + (k / 4) * Math.PI;
          g.beginPath();
          g.moveTo(tx + Math.cos(a) * 8, ty + Math.sin(a) * 4);
          g.lineTo(tx + Math.cos(a) * 20, ty + Math.sin(a) * 9);
          g.stroke();
        }
      }
      break;
    }
    case 'tide': {
      const wx = lerp(from.x + 12, to.x - 8, p);
      const wy = lerp(from.y + 12, to.y + 10, p);
      g.save();
      g.globalAlpha = 0.92;
      g.fillStyle = body;
      g.beginPath();
      g.moveTo(wx + 28, wy + 6);
      g.quadraticCurveTo(wx + 14, wy - 30, wx - 16, wy - 10);
      g.quadraticCurveTo(wx - 6, wy - 4, wx - 18, wy + 6);
      g.closePath();
      g.fill();
      g.strokeStyle = accent;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(wx - 2, wy - 12, 10, Math.PI * 1.0, Math.PI * 1.85);
      g.stroke();
      g.fillStyle = '#eaf6ff';
      for (let k = 0; k < 3; k++) {
        g.beginPath();
        g.arc(wx - 10 + k * 7, wy - 14 - k * 2 + Math.sin(time * 9 + k) * 1.5, 3 - k * 0.5, 0, TAU);
        g.fill();
      }
      g.restore();
      break;
    }
    case 'void': {
      const vx = lerp(from.x, to.x, p);
      const vy = lerp(from.y, to.y, p) - Math.sin(p * Math.PI) * 8;
      const pulseR = 8 + Math.sin(time * 9) * 1.2;
      const grad = g.createRadialGradient(vx, vy, 1, vx, vy, 22);
      grad.addColorStop(0, withAlpha(accent, 0.6));
      grad.addColorStop(0.45, withAlpha(body, 0.5));
      grad.addColorStop(1, withAlpha(body, 0));
      g.fillStyle = grad;
      g.beginPath(); g.arc(vx, vy, 22, 0, TAU); g.fill();
      g.fillStyle = '#120a1e';
      g.beginPath(); g.arc(vx, vy, pulseR, 0, TAU); g.fill();
      g.strokeStyle = accent;
      g.lineWidth = 1.5;
      g.beginPath(); g.arc(vx, vy, pulseR + 3, 0, TAU); g.stroke();
      for (let k = 0; k < 3; k++) {
        const a = time * 5 + k * (TAU / 3);
        g.fillStyle = withAlpha(accent, 0.9);
        g.fillRect(Math.round(vx + Math.cos(a) * (pulseR + 6)), Math.round(vy + Math.sin(a) * (pulseR + 6)), 2, 2);
      }
      break;
    }
    case 'beacon': {
      const tipX = lerp(from.x - 6, to.x, p);
      const tipY = lerp(from.y, to.y, p);
      g.save();
      g.translate(from.x, from.y);
      g.rotate(time * 3);
      g.fillStyle = withAlpha(accent, 0.5);
      for (let k = 0; k < 4; k++) {
        g.rotate(Math.PI / 2);
        g.beginPath(); g.moveTo(0, -2); g.lineTo(24, -5); g.lineTo(24, 5); g.lineTo(0, 2); g.closePath(); g.fill();
      }
      g.restore();
      g.save();
      g.strokeStyle = withAlpha(accent, 0.35);
      g.lineWidth = 8;
      g.beginPath(); g.moveTo(from.x - 6, from.y); g.lineTo(tipX, tipY); g.stroke();
      g.strokeStyle = accent;
      g.lineWidth = 3;
      g.beginPath(); g.moveTo(from.x - 6, from.y); g.lineTo(tipX, tipY); g.stroke();
      g.strokeStyle = '#ffffff';
      g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(from.x - 6, from.y); g.lineTo(tipX, tipY); g.stroke();
      g.restore();
      glowOrb(g, from.x, from.y, 6, '#fff8d8', accent, 1);
      break;
    }
    case 'gear': {
      for (let k = 0; k < 2; k++) {
        const pk = clamp01(p * 1.15 - k * 0.22);
        const gx = lerp(from.x, to.x, pk);
        const gy = lerp(from.y, to.y, pk) - Math.sin(pk * Math.PI) * (18 - k * 7) + k * 9;
        gearShape(g, gx, gy, 9 - k * 2.5, 8, k === 0 ? body : accent, time * 7 + k * 1.4);
        if (k === 0) gearShape(g, gx + 1, gy, 3, 6, accent, -time * 7);
      }
      break;
    }
    case 'tempest': {
      const cx = from.x - 8;
      const cy = from.y - 18;
      g.save();
      g.globalAlpha = 0.92;
      g.fillStyle = body;
      for (const [ox, oy, r] of [[10, 2, 8], [0, -2, 10], [-12, 2, 7], [2, 5, 7]]) {
        g.beginPath(); g.arc(cx + ox, cy + oy, r, 0, TAU); g.fill();
      }
      g.restore();
      for (let k = 0; k < 2; k++) {
        const pk = clamp01(p * 1.25 - k * 0.3);
        if (pk <= 0) continue;
        const sx = cx - k * 10;
        const sy = cy + 4 + k * 5;
        const ex = lerp(sx, to.x + (k === 0 ? 6 : -6), pk);
        const ey = lerp(sy, to.y + (k === 0 ? -4 : 6), pk);
        lightning(g, sx, sy, ex, ey, Math.floor(time * 26) + k * 7, k === 0 ? accent : '#fff2b0', 2.2);
      }
      g.strokeStyle = withAlpha(accent, 0.45);
      g.lineWidth = 1;
      for (let k = 0; k < 4; k++) {
        const rx = lerp(from.x + 10, to.x + 10, (p + k * 0.2) % 1);
        const ry = 44 + ((time * 70 + k * 23) % 60);
        g.beginPath(); g.moveTo(rx, ry); g.lineTo(rx - 3, ry + 6); g.stroke();
      }
      break;
    }
    case 'eclipse': {
      const r = 13 + Math.sin(time * 6) * 1.5;
      g.save();
      g.translate(from.x + 4, from.y);
      g.strokeStyle = withAlpha(accent, 0.8);
      g.lineWidth = 2;
      for (let k = 0; k < 8; k++) {
        const a = time * 1.6 + (k * TAU) / 8;
        g.beginPath();
        g.moveTo(Math.cos(a) * (r + 3), Math.sin(a) * (r + 3));
        g.lineTo(Math.cos(a) * (r + 9), Math.sin(a) * (r + 9));
        g.stroke();
      }
      g.fillStyle = accent;
      g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
      g.fillStyle = '#140c22';
      g.beginPath(); g.arc(0, 0, r - 3.5, 0, TAU); g.fill();
      g.restore();
      const tipX = lerp(from.x - 8, to.x, p);
      const tipY = lerp(from.y, to.y, p);
      g.save();
      g.lineCap = 'round';
      g.strokeStyle = withAlpha('#140c22', 0.9);
      g.lineWidth = 12;
      g.beginPath(); g.moveTo(from.x - 8, from.y); g.lineTo(tipX, tipY); g.stroke();
      g.strokeStyle = accent;
      g.lineWidth = 3;
      g.beginPath(); g.moveTo(from.x - 8, from.y); g.lineTo(tipX, tipY); g.stroke();
      g.strokeStyle = withAlpha('#ffffff', 0.8);
      g.lineWidth = 1;
      g.beginPath(); g.moveTo(from.x - 8, from.y); g.lineTo(tipX, tipY); g.stroke();
      g.restore();
      break;
    }
    default:
      break;
  }
  drawBanner(g, o);
}
