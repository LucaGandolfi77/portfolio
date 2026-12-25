import type { BroColors, BroId, CueButton, DefendResult } from '../game/types';
import type { StageSlot } from './battleLayout';

type G = CanvasRenderingContext2D;

export interface HeroTarget {
  x: number;
  y: number;
  scale: number;
  alive: boolean;
  colors: { body: string; accent: string; eye: string };
}

export interface HeroAttackCtx {
  moveId: string;
  phase: 'timing' | 'resolve';
  /** 0..1 progress of the move (advances with each cue; frozen while resolving). */
  progress: number;
  /** 0..1 progress of the resolve window (0 during timing). */
  resolveProgress: number;
  time: number;
  activeId: BroId;
  heroes: { nib: StageSlot; tock: StageSlot };
  nibColors: BroColors;
  tockColors: BroColors;
  targets: HeroTarget[];
  targetIndex: number;
}

export interface HeroPose {
  x: number;
  y: number;
  action: boolean;
}

const TAU = Math.PI * 2;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const ease = (t: number) => t * t * (3 - 2 * t);
const GROUND = 162;

const hexToRgb = (hex: string): [number, number, number] | null => {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return null;
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

const withAlpha = (hex: string, alpha: number) => {
  const rgb = hexToRgb(hex);
  return rgb ? `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha})` : hex;
};

function glowOrb(g: G, x: number, y: number, r: number, core: string, glow: string, alpha = 1) {
  g.save();
  g.globalAlpha *= alpha;
  const grad = g.createRadialGradient(x, y, 1, x, y, r * 2.4);
  grad.addColorStop(0, withAlpha(glow, 0.7));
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

function lightning(g: G, x1: number, y1: number, x2: number, y2: number, seed: number, color: string, width = 2.5) {
  const segs = 6;
  const pts: [number, number][] = [];
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const off = i === 0 || i === segs ? 0 : Math.sin(seed * 12.7 + i * 9.3) * 6;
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

/** Tock's horseshoe magnet held out on a short arm (red body, steel poles facing the target). */
function drawHammer(g: G, px: number, py: number, angle: number, scale: number, _head: string, _handle: string) {
  g.save();
  g.translate(px, py);
  g.rotate(angle * 0.35);
  g.scale(scale, scale);
  g.lineCap = 'butt';
  g.strokeStyle = '#1a1a2a';
  g.lineWidth = 8;
  g.beginPath(); g.arc(8, 0, 7, Math.PI * 0.5, Math.PI * 1.5); g.lineTo(18, -7); g.moveTo(8, 7); g.lineTo(18, 7); g.stroke();
  g.strokeStyle = '#d8443c';
  g.lineWidth = 5.5;
  g.beginPath(); g.arc(8, 0, 7, Math.PI * 0.5, Math.PI * 1.5); g.lineTo(15, -7); g.moveTo(8, 7); g.lineTo(15, 7); g.stroke();
  g.strokeStyle = '#d9dde6';
  g.beginPath(); g.moveTo(15, -7); g.lineTo(19, -7); g.moveTo(15, 7); g.lineTo(19, 7); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.45)';
  g.lineWidth = 1.2;
  g.beginPath(); g.arc(8, 0, 8, Math.PI * 0.65, Math.PI * 1.1); g.stroke();
  g.restore();
}

/** Magnetic field arcs travelling from the magnet poles toward the target. */
function magnetWaves(g: G, sx: number, sy: number, ex: number, ey: number, amount: number, time: number, color = '#7fe8f4') {
  const dx = ex - sx, dy = ey - sy;
  const ang = Math.atan2(dy, dx);
  const len = Math.hypot(dx, dy);
  g.save();
  g.translate(sx, sy);
  g.rotate(ang);
  for (let k = 0; k < 4; k++) {
    const t = ((time * 1.8 + k / 4) % 1);
    const d = t * len * amount;
    const rr = 5 + t * 10;
    g.strokeStyle = withAlpha(color, (1 - t) * 0.85 * amount);
    g.lineWidth = 2;
    g.beginPath(); g.arc(d, 0, rr, -0.9, 0.9); g.stroke();
  }
  g.restore();
}

function targetPoint(ctx: HeroAttackCtx): HeroTarget {
  const picked = ctx.targets[ctx.targetIndex];
  if (picked && picked.alive) return picked;
  return ctx.targets.find((t) => t.alive) ?? picked ?? { x: 360, y: 145, scale: 1.3, alive: true, colors: { body: '#888', accent: '#ccc', eye: '#111' } };
}

function impactOf(t: HeroTarget): { x: number; y: number } {
  return { x: t.x - t.scale * 16 - 10, y: t.y };
}

/**
 * Where Nib and Tock should be drawn while the active move plays.
 * Protagonists launch from the left toward the enemies on the right, and walk
 * back to their slots during the resolve window.
 */
export function heroAttackPoses(ctx: HeroAttackCtx): { nib: HeroPose; tock: HeroPose } {
  const nib0 = ctx.heroes.nib;
  const tock0 = ctx.heroes.tock;
  const imp = impactOf(targetPoint(ctx));
  const p = clamp01(ctx.progress);
  const resolving = ctx.phase === 'resolve';
  const activeSlot = ctx.activeId === 'nib' ? nib0 : tock0;
  const idleNib: HeroPose = { x: nib0.x, y: nib0.y, action: false };
  const idleTock: HeroPose = { x: tock0.x, y: tock0.y, action: false };
  const withActive = (pose: HeroPose, partnerAction = false): { nib: HeroPose; tock: HeroPose } =>
    ctx.activeId === 'nib'
      ? { nib: pose, tock: { x: tock0.x, y: tock0.y, action: partnerAction } }
      : { tock: pose, nib: { x: nib0.x, y: nib0.y, action: partnerAction } };
  const backTo = (r: number, span: number) => ease(clamp01(r / span));

  switch (ctx.moveId) {
    case 'kick':
    case 'spring_storm': {
      const hops = ctx.moveId === 'spring_storm' ? 3 : 2;
      const hopH = hops === 3 ? 18 : 24;
      const finalX = lerp(activeSlot.x, imp.x, p);
      const finalY = activeSlot.y - Math.abs(Math.sin(p * Math.PI * hops)) * hopH;
      if (!resolving) return withActive({ x: finalX, y: finalY, action: true });
      const back = backTo(ctx.resolveProgress, 0.68);
      return withActive({
        x: lerp(finalX, activeSlot.x, back),
        y: lerp(finalY, activeSlot.y, back) - Math.sin(back * Math.PI) * 12,
        action: true
      });
    }
    case 'pull': {
      if (!resolving) return withActive({ x: activeSlot.x + ease(p) * 14, y: activeSlot.y, action: true });
      const back = backTo(ctx.resolveProgress, 0.5);
      return withActive({ x: activeSlot.x + 14 * (1 - back), y: activeSlot.y, action: true });
    }
    case 'ember_kick': {
      const recoil = Math.min(1, p * 3) * 2;
      const x = resolving ? activeSlot.x - recoil * (1 - backTo(ctx.resolveProgress, 0.4)) : activeSlot.x - recoil;
      return withActive({ x, y: activeSlot.y, action: true });
    }
    case 'static_pull':
      return withActive({ x: activeSlot.x, y: activeSlot.y, action: true });
    case 'cog_combo': {
      const pn = clamp01(p * 2);
      const pt = clamp01(p * 2 - 1);
      const fNib = { x: lerp(nib0.x, imp.x, ease(pn)), y: nib0.y - Math.sin(pn * Math.PI) * 24 };
      const fTock = { x: lerp(tock0.x, imp.x - 8, ease(pt)), y: tock0.y - Math.sin(pt * Math.PI) * 10 };
      if (!resolving) return { nib: { ...fNib, action: true }, tock: { ...fTock, action: true } };
      const back = backTo(ctx.resolveProgress, 0.7);
      return {
        nib: { x: lerp(fNib.x, nib0.x, back), y: lerp(fNib.y, nib0.y, back) - Math.sin(back * Math.PI) * 12, action: true },
        tock: { x: lerp(fTock.x, tock0.x, back), y: lerp(fTock.y, tock0.y, back) - Math.sin(back * Math.PI) * 8, action: true }
      };
    }
    case 'gearstorm':
    case 'clockstar_rush':
    case 'spark_burst': {
      const midNib = 190, midTock = 248;
      const adv = ctx.moveId === 'gearstorm'
        ? ease(clamp01(p / 0.5))
        : ctx.moveId === 'clockstar_rush'
          ? ease(clamp01(p / 0.4))
          : ease(clamp01((p - 0.2) / 0.45));
      const hop = ctx.moveId === 'gearstorm' ? Math.abs(Math.sin(p * Math.PI * 6)) * 3 : 0;
      const fNib = { x: lerp(nib0.x, midNib, adv), y: nib0.y - hop };
      const fTock = { x: lerp(tock0.x, midTock, adv), y: tock0.y - hop };
      if (!resolving) return { nib: { ...fNib, action: true }, tock: { ...fTock, action: true } };
      const back = backTo(ctx.resolveProgress, 0.62);
      return {
        nib: { x: lerp(fNib.x, nib0.x, back), y: lerp(fNib.y, nib0.y, back) - Math.sin(back * Math.PI) * 10, action: true },
        tock: { x: lerp(fTock.x, tock0.x, back), y: lerp(fTock.y, tock0.y, back) - Math.sin(back * Math.PI) * 10, action: true }
      };
    }
    case 'anvil_drop': {
      const mid = 186;
      let finalX: number, finalY: number;
      if (p <= 0.5) {
        const t1 = p * 2;
        finalX = lerp(activeSlot.x, mid, ease(t1));
        finalY = activeSlot.y - Math.sin(t1 * Math.PI) * 44;
      } else {
        const t2 = (p - 0.5) * 2;
        finalX = mid;
        finalY = activeSlot.y - Math.abs(Math.sin(t2 * Math.PI)) * 4;
      }
      if (!resolving) return withActive({ x: finalX, y: finalY, action: true });
      const back = backTo(ctx.resolveProgress, 0.68);
      return withActive({ x: lerp(finalX, activeSlot.x, back), y: lerp(finalY, activeSlot.y, back) - Math.sin(back * Math.PI) * 12, action: true });
    }
    case 'forge_rush': {
      const reach = imp.x;
      const finalX = lerp(activeSlot.x, reach, ease(p));
      const finalY = activeSlot.y - Math.abs(Math.sin(p * Math.PI * 3)) * 9;
      if (!resolving) return withActive({ x: finalX, y: finalY, action: true });
      const back = backTo(ctx.resolveProgress, 0.65);
      return withActive({ x: lerp(finalX, activeSlot.x, back), y: lerp(finalY, activeSlot.y, back) - Math.sin(back * Math.PI) * 12, action: true });
    }
    case 'arc_tether':
    case 'link_guard':
      return withActive({ x: activeSlot.x, y: activeSlot.y, action: true }, ctx.moveId === 'link_guard');
    default:
      if (ctx.moveId.startsWith('item_')) return withActive({ x: activeSlot.x, y: activeSlot.y, action: true });
      return { nib: idleNib, tock: idleTock };
  }
}

/**
 * Draws the protagonists' attack effects travelling from left to right toward
 * the enemies: one bespoke animation for every player move and item.
 */
export function drawHeroAttack(g: G, ctx: HeroAttackCtx, poses: { nib: HeroPose; tock: HeroPose }) {
  const p = clamp01(ctx.progress);
  const r = clamp01(ctx.resolveProgress);
  const resolving = ctx.phase === 'resolve';
  const target = targetPoint(ctx);
  const imp = impactOf(target);
  const time = ctx.time;
  const active = poses[ctx.activeId];
  const activeColors = ctx.activeId === 'nib' ? ctx.nibColors : ctx.tockColors;
  const backEase = (span: number) => ease(clamp01(r / span));

  switch (ctx.moveId) {
    case 'kick': {
      const sx = ctx.heroes[ctx.activeId].x, sy = ctx.heroes[ctx.activeId].y;
      g.save();
      g.strokeStyle = withAlpha(activeColors.accent, 0.6);
      g.lineWidth = 1.5;
      g.setLineDash([3, 3]);
      g.beginPath();
      g.moveTo(sx, sy + 8);
      g.quadraticCurveTo((sx + active.x) / 2, Math.min(sy, active.y) - 12, active.x, active.y + 8);
      g.stroke();
      g.restore();
      const landed = resolving ? clamp01(r / 0.35) : (p >= 0.95 ? 0 : -1);
      const firstBounce = !resolving && p >= 0.45 && p < 0.62;
      if (firstBounce) {
        g.save();
        g.strokeStyle = withAlpha('#f4c542', 0.7);
        g.lineWidth = 2;
        g.beginPath(); g.ellipse(lerp(sx, imp.x, 0.5), GROUND, 11, 4, 0, 0, TAU); g.stroke();
        g.restore();
      }
      if (landed >= 0) {
        g.save();
        g.strokeStyle = withAlpha('#f4c542', 1 - landed);
        g.lineWidth = 2.5;
        g.beginPath(); g.ellipse(imp.x, GROUND, 10 + landed * 18, 4 + landed * 5, 0, 0, TAU); g.stroke();
        g.fillStyle = withAlpha('#fff2b0', 1 - landed);
        starShape(g, imp.x, imp.y - 2, 9 * (1 - landed * 0.5), 5, 0.45, time * 3);
        g.fill();
        g.restore();
      }
      if (!resolving && p > 0.02 && p < 0.98) {
        g.fillStyle = withAlpha(activeColors.accent, 0.85);
        g.fillRect(Math.round(active.x - 9), Math.round(active.y + 6), 2, 2);
        g.fillRect(Math.round(active.x + 8), Math.round(active.y + 3), 2, 2);
        g.fillRect(Math.round(active.x - 2), Math.round(active.y + 13), 2, 2);
      }
      break;
    }
    case 'spring_storm': {
      g.save();
      g.strokeStyle = withAlpha(activeColors.accent, 0.85);
      g.lineWidth = 2;
      for (let k = 0; k < 2; k++) {
        const a = time * 12 + k * Math.PI;
        g.beginPath();
        g.arc(active.x, active.y - 2, 15 + k * 4, a, a + Math.PI * 1.15);
        g.stroke();
      }
      g.restore();
      if (p >= 0.95 || resolving) {
        const f = resolving ? clamp01(r / 0.35) : 0;
        g.save();
        g.strokeStyle = withAlpha('#f4c542', 1 - f);
        g.lineWidth = 2.5;
        g.beginPath(); g.ellipse(imp.x, GROUND, 10 + f * 18, 4 + f * 5, 0, 0, TAU); g.stroke();
        g.fillStyle = withAlpha('#fff2b0', 1 - f);
        starShape(g, imp.x, imp.y - 2, 9, 5, 0.45, time * 4);
        g.fill();
        g.restore();
      }
      break;
    }
    case 'pull': {
      // Magnet Pull: aim the magnet, send field waves, then yank the target in.
      const aim = resolving ? 1 - backEase(0.45) * 0.9 : ease(clamp01(p / 0.4));
      drawHammer(g, active.x + 8, active.y - 2, lerp(-0.6, 0, aim), 1.1, '', '');
      const reach = resolving ? clamp01(1 - r / 0.35) : ease(clamp01((p - 0.3) / 0.7));
      if (reach > 0.03) magnetWaves(g, active.x + 28, active.y - 2, imp.x, imp.y - 4, reach, time);
      if (reach >= 0.98 || resolving) {
        const f = resolving ? clamp01(r / 0.4) : 0;
        g.save();
        g.strokeStyle = withAlpha('#7fe8f4', 1 - f);
        g.lineWidth = 2;
        for (let k = 0; k < 3; k++) {
          g.beginPath(); g.arc(imp.x, imp.y - 2, 6 + k * 5 + f * 12, 0, TAU); g.stroke();
        }
        g.fillStyle = withAlpha('#ffffff', 0.8 * (1 - f));
        starShape(g, imp.x, imp.y - 2, 7 * (1 - f * 0.5), 4, 0.45, time * 3);
        g.fill();
        g.restore();
      }
      break;
    }
    case 'ember_kick': {
      const origin = { x: active.x + 9, y: active.y - 5 };
      const travel = resolving ? 1 : ease(clamp01((p - 0.18) / 0.82));
      const posAt = (t: number) => ({
        x: lerp(origin.x, target.x, t),
        y: lerp(origin.y, target.y, t) - Math.sin(t * Math.PI) * 12
      });
      if (!resolving && p < 0.3) glowOrb(g, origin.x, origin.y, 3 + p * 9, '#ffd479', '#f28a3a', 0.9);
      if (travel > 0.02) {
        for (let k = 5; k >= 1; k--) {
          const q = posAt(clamp01(travel - k * 0.055));
          glowOrb(g, q.x, q.y, 5 - k * 0.5, k > 3 ? '#f28a3a' : '#ffd479', '#f28a3a', 0.25 + (5 - k) * 0.12);
        }
        const cur = posAt(travel);
        glowOrb(g, cur.x, cur.y, 7.5 + Math.sin(time * 24) * 0.8, '#ffb347', '#f28a3a', 1);
        glowOrb(g, cur.x, cur.y, 3.6, '#fff6c8', '#ffd479', 0.95);
      }
      if (resolving && p > 0.6) {
        const f = clamp01(r / 0.6);
        g.save();
        g.strokeStyle = withAlpha('#ffb347', 0.9 * (1 - f));
        g.lineWidth = 3;
        g.beginPath(); g.arc(target.x, target.y, 8 + f * 22, 0, TAU); g.stroke();
        g.fillStyle = withAlpha('#fff2b0', 1 - f);
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * TAU + time;
          g.fillRect(Math.round(target.x + Math.cos(a) * (10 + f * 20)), Math.round(target.y + Math.sin(a) * (10 + f * 20)), 2, 2);
        }
        g.restore();
      }
      break;
    }
    case 'static_pull': {
      const origin = { x: active.x + 8, y: active.y - 5 };
      const pulse = 0.5 + 0.5 * Math.sin(time * 14);
      glowOrb(g, origin.x, origin.y, 3 + pulse * 2 + (resolving ? 0 : p * 5), '#bff4ff', '#5fc8e8', 0.9);
      g.save();
      g.strokeStyle = withAlpha('#8fe6ef', 0.8);
      g.lineWidth = 1.5;
      g.beginPath(); g.arc(origin.x, origin.y, 8 + pulse * 2, 0, TAU); g.stroke();
      g.restore();
      const chain = resolving ? 1 : clamp01((p - 0.12) / 0.88);
      if (chain > 0.03) {
        const end = { x: lerp(origin.x, target.x, chain), y: lerp(origin.y, target.y, chain) };
        lightning(g, origin.x, origin.y, end.x, end.y, Math.floor(time * 24) + 5, '#8fe6ef', 2.2);
        if (chain > 0.9) {
          g.fillStyle = '#e8fbff';
          starShape(g, target.x, target.y, 7 + pulse * 2, 4, 0.35, time * 3);
          g.fill();
        }
      }
      if (resolving) {
        const f = clamp01(r / 0.5);
        g.save();
        g.strokeStyle = withAlpha('#8fe6ef', 0.9 * (1 - f));
        g.lineWidth = 2;
        g.beginPath(); g.arc(target.x, target.y, 9 + f * 20, 0, TAU); g.stroke();
        g.restore();
      }
      break;
    }
    case 'cog_combo': {
      const springP = clamp01(p * 2);
      const hammerP = clamp01(p * 2 - 1);
      if (springP > 0.03) {
        const nx = poses.nib.x, ny = poses.nib.y;
        g.save();
        g.strokeStyle = withAlpha('#f28a3a', 0.65);
        g.lineWidth = 2;
        g.setLineDash([3, 3]);
        g.beginPath();
        g.moveTo(ctx.heroes.nib.x, ctx.heroes.nib.y + 8);
        g.quadraticCurveTo((ctx.heroes.nib.x + nx) / 2, Math.min(ctx.heroes.nib.y, ny) - 10, nx, ny + 8);
        g.stroke();
        g.restore();
      }
      if (springP >= 0.95 || (resolving && p >= 0.4)) {
        const f = resolving ? clamp01(r / 0.4) : 0;
        g.save();
        g.strokeStyle = withAlpha('#f4c542', 1 - f);
        g.lineWidth = 2;
        g.beginPath(); g.ellipse(imp.x, GROUND, 9 + f * 12, 4 + f * 4, 0, 0, TAU); g.stroke();
        g.fillStyle = withAlpha('#fff2b0', 1 - f);
        starShape(g, imp.x, imp.y - 2, 8 * (1 - f * 0.5), 5, 0.45, time * 2);
        g.fill();
        g.restore();
      }
      if (hammerP > 0.02 || resolving) {
        const swing = resolving ? 1 : ease(clamp01((hammerP - 0.15) / 0.85));
        drawHammer(g, poses.tock.x + 6, poses.tock.y - 3, lerp(-1.8, 0.8, swing), 0.95, '#c9a44c', '#274a65');
        const slash = resolving ? clamp01(1 - r / 0.35) : ease(clamp01((hammerP - 0.6) / 0.4));
        if (slash > 0.03) {
          const sx = poses.tock.x + 14, sy = poses.tock.y - 12;
          const ex = lerp(sx + 18, imp.x + 6, slash);
          const ey = lerp(sy - 2, imp.y - 2, slash);
          g.save();
          g.strokeStyle = withAlpha('#fff2b0', 0.9 * Math.min(1, slash * 1.4));
          g.lineWidth = 3.5;
          g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo((sx + ex) / 2, Math.min(sy, ey) - 14, ex, ey); g.stroke();
          g.restore();
        }
      }
      if (resolving && r < 0.5 && p >= 0.9) {
        const f = clamp01(r / 0.5);
        g.save();
        g.strokeStyle = withAlpha('#7fd8f0', 1 - f);
        g.lineWidth = 2.5;
        g.beginPath(); g.arc(imp.x, imp.y, 8 + f * 20, 0, TAU); g.stroke();
        g.fillStyle = withAlpha('#fff6c8', 1 - f);
        starShape(g, imp.x, imp.y - 2, 10 * (1 - f * 0.4), 6, 0.5, time * 2);
        g.fill();
        g.restore();
      }
      break;
    }
    case 'gearstorm': {
      const pAdvance = clamp01(p / 0.5);
      if (pAdvance > 0.1) {
        g.save();
        g.strokeStyle = withAlpha('#f4c542', 0.75);
        g.lineWidth = 2;
        for (const h of [poses.nib, poses.tock]) {
          for (let k = 0; k < 2; k++) {
            const a = time * 14 + k * Math.PI + h.x * 0.05;
            g.beginPath(); g.arc(h.x, h.y - 2, 16 + k * 3, a, a + Math.PI * 1.1); g.stroke();
          }
        }
        g.restore();
      }
      const total = resolving ? 1 + Math.min(0.4, r * 0.6) : p;
      for (let k = 0; k < 5; k++) {
        const start = 0.25 + k * 0.07;
        if (total < start) continue;
        const gk = clamp01((total - start) / 0.62);
        const gy = 124 + (k % 3) * 16 + Math.sin(gk * Math.PI) * (k % 2 ? 12 : -8);
        const gx = lerp(256, 470, gk);
        g.fillStyle = withAlpha('#f4c542', 0.45);
        g.fillRect(Math.round(gx - 12), Math.round(gy - 1), 7, 2);
        g.fillRect(Math.round(gx - 18), Math.round(gy + 3), 4, 2);
        gearShape(g, gx, gy, 9 - (k % 2) * 2, 8, k % 2 ? '#e8b455' : '#c9a44c', time * 9 + k * 1.3);
      }
      break;
    }
    case 'clockstar_rush': {
      const charge = clamp01((p - 0.25) / 0.4);
      const release = resolving ? 1 : clamp01((p - 0.65) / 0.35);
      const mid = { x: 220, y: 132 };
      if (p > 0.2) {
        g.save();
        g.strokeStyle = withAlpha('#f4c542', 0.5);
        g.lineWidth = 1.5;
        for (const h of [poses.nib, poses.tock]) {
          g.beginPath(); g.moveTo(h.x, h.y - 4); g.lineTo(mid.x, mid.y); g.stroke();
        }
        g.restore();
        glowOrb(g, mid.x, mid.y, 5 + charge * 9, '#fff6c8', '#f4c542', 0.9);
        for (let k = 0; k < 4; k++) {
          const a = time * 6 + (k * TAU) / 4;
          const rr = 14 + charge * 12;
          g.fillStyle = '#fff6c8';
          starShape(g, mid.x + Math.cos(a) * rr, mid.y + Math.sin(a) * rr, 3.5, 4, 0.4, a);
          g.fill();
        }
      }
      if (release > 0.01) {
        const starX = lerp(232, 452, ease(release));
        const starY = 134;
        g.save();
        g.strokeStyle = withAlpha('#fff2b0', 0.6);
        g.lineWidth = 3;
        g.beginPath(); g.moveTo(238, starY); g.lineTo(starX - 10, starY); g.stroke();
        glowOrb(g, starX, starY, 11, '#f4c542', '#fff0b0', 0.9);
        g.fillStyle = '#1a1a2a';
        starShape(g, starX, starY, 15, 8, 0.45, time * 3);
        g.fill();
        g.fillStyle = '#f4c542';
        starShape(g, starX, starY, 12, 8, 0.45, time * 3);
        g.fill();
        g.fillStyle = '#16233d';
        g.beginPath(); g.arc(starX, starY, 4.5, 0, TAU); g.fill();
        g.restore();
      }
      if (resolving) {
        const f = clamp01(r / 0.6);
        g.save();
        for (const t of ctx.targets.filter((x) => x.alive)) {
          g.strokeStyle = withAlpha('#f4c542', 1 - f);
          g.lineWidth = 2;
          g.beginPath(); g.arc(t.x, t.y, 10 + f * 22, 0, TAU); g.stroke();
          g.fillStyle = withAlpha('#fff6c8', 1 - f);
          starShape(g, t.x + Math.cos(time * 5 + t.x) * 14, t.y - 12 - f * 10, 4, 4, 0.4, time * 2);
          g.fill();
        }
        g.restore();
      }
      break;
    }
    case 'anvil_drop': {
      const leap = clamp01(p * 2);
      if (p <= 0.5) {
        g.save();
        g.strokeStyle = withAlpha('#f28a3a', 0.7);
        g.lineWidth = 2;
        g.beginPath(); g.ellipse(ctx.heroes[ctx.activeId].x, GROUND, 8 + leap * 8, 3 + leap * 2, 0, 0, TAU); g.stroke();
        g.restore();
      }
      if (p > 0.5) {
        const desc = resolving ? 1 : ease(clamp01((p - 0.55) / 0.45));
        g.save();
        g.strokeStyle = withAlpha('#f4c542', 0.45 + 0.3 * Math.sin(time * 12));
        g.lineWidth = 1.5;
        g.beginPath(); g.ellipse(360, GROUND + 1, 84, 12, 0, 0, TAU); g.stroke();
        g.restore();
        const ay = lerp(72, 122, desc);
        g.save();
        g.strokeStyle = withAlpha('#fff2b0', 0.5);
        g.lineWidth = 2;
        for (let k = -1; k <= 1; k++) {
          g.beginPath(); g.moveTo(360 + k * 14, ay - 26 - (1 - desc) * 10); g.lineTo(360 + k * 14, ay - 14); g.stroke();
        }
        g.translate(360, ay);
        g.fillStyle = '#1a1a2a';
        roundRect(g, -27, -15, 54, 30, 6); g.fill();
        g.fillStyle = '#8a94a6';
        roundRect(g, -24, -12, 48, 24, 4); g.fill();
        g.fillStyle = '#f4c542';
        g.fillRect(-24, -4, 48, 5);
        g.fillStyle = 'rgba(255,255,255,.25)';
        g.fillRect(-21, -10, 42, 3);
        g.fillStyle = '#5a4a3a';
        g.fillRect(-5, -22, 10, 8);
        g.restore();
      }
      if (resolving) {
        const f = clamp01(r / 0.6);
        g.save();
        g.strokeStyle = withAlpha('#f4c542', 1 - f);
        g.lineWidth = 3;
        g.beginPath(); g.ellipse(360, GROUND + 1, 60 + f * 60, 10 + f * 8, 0, 0, TAU); g.stroke();
        g.strokeStyle = withAlpha('#ffb45a', 0.8 * (1 - f));
        g.lineWidth = 2;
        for (let k = 0; k < 6; k++) {
          const x = 300 + k * 24;
          g.beginPath(); g.moveTo(x, GROUND + 2); g.lineTo(x + (k - 2.5) * 4, GROUND - 12 - f * 10); g.stroke();
        }
        g.restore();
      }
      break;
    }
    case 'forge_rush': {
      const startX = ctx.heroes[ctx.activeId].x;
      const reach = imp.x;
      const dist = reach - startX;
      if (p > 0.03 || resolving) {
        const pos = (t: number) => ({ x: startX + dist * ease(t), y: ctx.heroes[ctx.activeId].y + 2 });
        for (let k = 1; k <= 5; k++) {
          const t = clamp01(p - k * 0.05);
          if (t <= 0.005) continue;
          const q = pos(t);
          glowOrb(g, q.x, q.y - 2, 6.5 - k * 0.7, k < 3 ? '#ffd479' : '#f28a3a', '#f28a3a', 0.55 - k * 0.07);
        }
        for (let k = 1; k <= 3; k++) {
          const gate = k / 3;
          if (p + 0.02 >= gate) {
            const gx = startX + dist * ease(gate);
            const a = resolving ? 1 - clamp01(r / 0.7) : 1;
            g.save();
            g.strokeStyle = withAlpha(k === 3 ? '#fff2b0' : '#ffb45a', 0.85 * a);
            g.lineWidth = 2.5;
            g.beginPath(); g.ellipse(gx, ctx.heroes[ctx.activeId].y + 2, 11, 17, 0, 0, TAU); g.stroke();
            g.restore();
            glowOrb(g, gx, GROUND - 4, 4, '#ffd479', '#f28a3a', 0.8 * a);
          }
        }
        const cur = pos(clamp01(p));
        glowOrb(g, cur.x, cur.y - 3, 9, '#ffb347', '#f28a3a', 0.9);
      }
      if (resolving) {
        const f = clamp01(r / 0.55);
        g.save();
        g.strokeStyle = withAlpha('#ffb347', 0.9 * (1 - f));
        g.lineWidth = 3;
        g.beginPath(); g.arc(target.x, target.y, 9 + f * 24, 0, TAU); g.stroke();
        for (let k = 0; k < 7; k++) {
          const a = (k / 7) * TAU + time * 2;
          g.fillStyle = withAlpha(k % 2 ? '#ffd479' : '#f28a3a', 1 - f);
          g.fillRect(Math.round(target.x + Math.cos(a) * (12 + f * 24)), Math.round(target.y + Math.sin(a) * (12 + f * 24)), 3, 3);
        }
        g.restore();
      }
      break;
    }
    case 'arc_tether': {
      const origin = { x: active.x + 8, y: active.y - 5 };
      const pulse = 0.5 + 0.5 * Math.sin(time * 16);
      glowOrb(g, origin.x, origin.y, 4 + pulse * 2 + p * 6, '#bff4ff', '#5fc8e8', 0.95);
      g.save();
      g.strokeStyle = withAlpha('#8fe6ef', 0.8);
      g.lineWidth = 1.5;
      g.beginPath(); g.arc(origin.x, origin.y, 10 + pulse * 3, 0, TAU); g.stroke();
      g.strokeStyle = withAlpha('#8fe6ef', 0.45);
      g.beginPath(); g.arc(origin.x, origin.y, 15 + pulse * 2, 0.4, 2.2); g.stroke();
      g.restore();
      const live = ctx.targets.filter((t) => t.alive);
      live.forEach((t, k) => {
        const ck = resolving ? 1 : clamp01((p - 0.18 - k * 0.05) / 0.7);
        if (ck <= 0.02) return;
        const end = { x: lerp(origin.x, t.x, ck), y: lerp(origin.y, t.y, ck) };
        lightning(g, origin.x, origin.y, end.x, end.y, Math.floor(time * 26) + k * 11, '#8fe6ef', 2);
        if (ck > 0.9) {
          g.fillStyle = '#e8fbff';
          starShape(g, t.x, t.y, 7, 4, 0.35, time * 3 + k);
          g.fill();
        }
      });
      if (resolving) {
        const f = clamp01(r / 0.5);
        g.save();
        for (const t of live) {
          g.strokeStyle = withAlpha('#8fe6ef', 0.8 * (1 - f));
          g.lineWidth = 2;
          g.beginPath(); g.arc(t.x, t.y, 8 + f * 18, 0, TAU); g.stroke();
        }
        g.restore();
      }
      break;
    }
    case 'link_guard': {
      const ok = p >= 0.5;
      const grow = resolving ? 1 : ease(clamp01(p / 0.6));
      const fade = resolving ? 1 - ease(clamp01((r - 0.55) / 0.45)) : 1;
      if (grow > 0.05 && fade > 0.01) {
        const cx = (ctx.heroes.nib.x + ctx.heroes.tock.x) / 2;
        const cy = ctx.heroes.nib.y - 2;
        const rad = 30 + grow * 8 + Math.sin(time * 8) * 1.5;
        g.save();
        g.globalAlpha = (ok ? 1 : 0.5) * fade;
        const grad = g.createRadialGradient(cx, cy, rad * 0.4, cx, cy, rad);
        grad.addColorStop(0, 'rgba(127,216,240,0)');
        grad.addColorStop(1, 'rgba(127,216,240,.28)');
        g.fillStyle = grad;
        g.beginPath(); g.arc(cx, cy, rad, 0, TAU); g.fill();
        g.strokeStyle = '#7fd8f0';
        g.lineWidth = 2;
        g.beginPath(); g.arc(cx, cy, rad, 0, TAU); g.stroke();
        g.strokeStyle = withAlpha('#f4c542', 0.8);
        g.lineWidth = 1.5;
        g.setLineDash([6, 5]);
        g.beginPath(); g.arc(cx, cy, rad - 5, time * 1.5, time * 1.5 + TAU); g.stroke();
        g.setLineDash([]);
        g.restore();
        g.fillStyle = '#e8fbff';
        starShape(g, cx, cy - rad - 6, 4, 4, 0.4, time * 2);
        g.fill();
      }
      break;
    }
    case 'spark_burst': {
      const charge = clamp01(p / 0.7);
      for (const h of [poses.nib, poses.tock]) {
        const pulse = 0.5 + 0.5 * Math.sin(time * 14 + h.x);
        glowOrb(g, h.x, h.y - 4, 5 + charge * 6 + pulse * 2, '#bff4ff', '#7fd8f0', 0.9);
        for (let k = 0; k < 3; k++) {
          const a = time * 7 + k * 2.1 + h.x;
          g.fillStyle = k % 2 ? '#f4c542' : '#8fe6ef';
          g.fillRect(Math.round(h.x + Math.cos(a) * (12 + charge * 8)), Math.round(h.y - 4 + Math.sin(a) * (12 + charge * 8)), 2, 2);
        }
      }
      const wave = resolving ? 1 : clamp01((p - 0.68) / 0.32);
      if (wave > 0.01) {
        const wx = lerp(236, 462, ease(wave));
        const pulse = 0.5 + 0.5 * Math.sin(time * 18);
        g.save();
        g.fillStyle = withAlpha('#7fd8f0', 0.75);
        g.fillRect(wx - 4, 116, 5, 52 + pulse * 6);
        g.fillStyle = withAlpha('#f4c542', 0.8);
        g.fillRect(wx, 112, 4, 60);
        g.fillStyle = '#ffffff';
        g.fillRect(wx + 3, 120, 2, 44);
        glowOrb(g, wx, 142, 12 + pulse * 3, '#fff6c8', '#7fd8f0', 0.9);
        for (let k = 0; k < 8; k++) {
          const sy = 112 + ((k * 37) % 62);
          const sx = wx - 12 - ((k * 19 + time * 40) % 46);
          g.fillStyle = k % 2 ? '#f4c542' : '#8fe6ef';
          g.fillRect(Math.round(sx), Math.round(sy), 2, 2);
        }
        g.restore();
      }
      if (resolving) {
        const f = clamp01(r / 0.65);
        g.save();
        for (const t of ctx.targets.filter((x) => x.alive)) {
          g.strokeStyle = withAlpha('#7fd8f0', 0.9 * (1 - f));
          g.lineWidth = 2.5;
          g.beginPath(); g.arc(t.x, t.y, 10 + f * 20, 0, TAU); g.stroke();
          g.strokeStyle = withAlpha('#f4c542', 0.8 * (1 - f));
          g.beginPath(); g.arc(t.x, t.y, 5 + f * 12, 0, TAU); g.stroke();
        }
        g.restore();
      }
      break;
    }
    default: {
      if (!ctx.moveId.startsWith('item_')) break;
      const f = clamp01(r);
      const bob = Math.sin(Math.min(1, f * 1.4) * Math.PI) * 6;
      const hx = active.x;
      const hy = active.y - 30 - bob;
      if (ctx.moveId === 'item_bun') {
        glowOrb(g, hx, hy, 7, '#ffd479', '#f28a3a', 0.9);
        g.save();
        g.fillStyle = '#f4c542';
        g.beginPath(); g.arc(hx, hy + 1, 7, Math.PI, 0); g.closePath(); g.fill();
        g.fillStyle = '#f1d7b0';
        g.fillRect(hx - 5, hy + 1, 10, 4);
        g.fillStyle = '#fff6c8';
        g.fillRect(hx - 3, hy - 3, 2, 2);
        g.fillRect(hx + 2, hy - 4, 2, 2);
        g.strokeStyle = 'rgba(255,255,255,.6)';
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(hx - 2, hy - 9); g.lineTo(hx - 1, hy - 12);
        g.moveTo(hx + 2, hy - 9); g.lineTo(hx + 3, hy - 12);
        g.stroke();
        g.restore();
        for (let k = 0; k < 5; k++) {
          const t = (time * 1.4 + k * 0.2) % 1;
          const px = active.x + Math.sin(k * 2.4 + time) * 12;
          const py = active.y + 4 - t * 34;
          g.fillStyle = withAlpha('#ffd479', (1 - t) * 0.9);
          g.fillRect(Math.round(px - 2), Math.round(py), 4, 1);
          g.fillRect(Math.round(px), Math.round(py - 2), 1, 4);
        }
      } else if (ctx.moveId === 'item_root') {
        glowOrb(g, hx, hy, 7, '#ff9a4a', '#f4c542', 0.9);
        g.save();
        g.fillStyle = '#e8823a';
        g.beginPath();
        g.moveTo(hx, hy - 8);
        g.quadraticCurveTo(hx + 6, hy - 2, hx + 2, hy + 6);
        g.quadraticCurveTo(hx - 4, hy + 4, hx - 2, hy - 2);
        g.closePath();
        g.fill();
        g.strokeStyle = '#f4c542';
        g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(hx, hy - 8); g.quadraticCurveTo(hx + 3, hy - 11, hx + 5, hy - 10); g.stroke();
        g.restore();
        for (let k = 0; k < 5; k++) {
          const t = (time * 1.6 + k * 0.2) % 1;
          const px = active.x + Math.sin(k * 1.9) * 11;
          const py = active.y + 4 - t * 36;
          g.fillStyle = withAlpha(k % 2 ? '#ffd479' : '#ff7a4a', (1 - t) * 0.9);
          g.fillRect(Math.round(px), Math.round(py), 2, 2);
        }
      } else if (ctx.moveId === 'item_winding') {
        glowOrb(g, hx, hy, 7, '#fff2b0', '#f4c542', 0.9);
        g.save();
        g.translate(hx, hy);
        g.rotate(Math.sin(time * 7) * 0.4);
        g.strokeStyle = '#f4c542';
        g.lineWidth = 2;
        g.beginPath(); g.arc(-4, 0, 5, 0, TAU); g.stroke();
        g.fillStyle = '#e8b455';
        g.fillRect(0, -1.5, 10, 3);
        g.fillRect(7, 1.5, 3, 4);
        g.fillRect(4, 1.5, 2, 3);
        g.fillStyle = '#fff2b0';
        g.fillRect(-6, -4, 3, 2);
        g.restore();
        for (let k = 0; k < 6; k++) {
          const t = (time * 1.5 + k * 0.17) % 1;
          const px = active.x + Math.sin(k * 2.1 + time * 2) * 13;
          const py = active.y + 4 - t * 38;
          g.fillStyle = withAlpha(k % 2 ? '#f4c542' : '#7fd8f0', (1 - t) * 0.95);
          g.fillRect(Math.round(px) - 1, Math.round(py), 3, 3);
        }
      } else {
        g.save();
        for (const h of [poses.nib, poses.tock]) {
          const a = time * 8;
          g.strokeStyle = withAlpha('#5cc46b', 0.85);
          g.lineWidth = 2;
          g.beginPath(); g.arc(h.x, h.y - 2, 16, a, a + Math.PI * 1.1); g.stroke();
          g.strokeStyle = withAlpha('#7fd8f0', 0.7);
          g.beginPath(); g.arc(h.x, h.y - 2, 12, -a, -a + Math.PI * 1.0); g.stroke();
        }
        g.restore();
        glowOrb(g, (poses.nib.x + poses.tock.x) / 2, 124, 8, '#d8ffe0', '#5cc46b', 0.8);
      }
      break;
    }
  }
}

/* ------------------------------------------------------------------ defence */

export interface HeroDefendCtx {
  /** Outcome during the resolve window; 'none' while ready/defending. */
  result: DefendResult;
  button: CueButton | '';
  perfect: boolean;
  phase: 'ready' | 'resolve';
  resolveProgress: number;
  time: number;
  activeId: BroId;
  hero: StageSlot;
  colors: BroColors;
}

/**
 * Pose of the defending cogmouse. While the enemy attack is approaching the
 * hero braces for the required cue (crouched for A, hammer up for B); during
 * resolve it hops over the blow (dodge), swings the hammer (parry) or gets
 * knocked back (hit).
 */
export function heroDefendPose(ctx: HeroDefendCtx): HeroPose {
  const { hero } = ctx;
  if (ctx.phase === 'ready') {
    return { x: hero.x, y: hero.y + (ctx.button === 'a' ? 1 : 0), action: false };
  }
  const r = clamp01(ctx.resolveProgress);
  if (ctx.result === 'dodge') {
    const t = clamp01(r / 0.55);
    const lift = ctx.perfect ? 26 : 21;
    return {
      x: hero.x - Math.sin(t * Math.PI) * 9,
      y: hero.y - Math.sin(t * Math.PI) * lift,
      action: true
    };
  }
  if (ctx.result === 'parry') {
    const lunge = Math.sin(clamp01(r / 0.45) * Math.PI);
    return { x: hero.x + lunge * 9, y: hero.y, action: true };
  }
  if (ctx.result === 'hit') {
    const t = Math.sin(clamp01(r / 0.5) * Math.PI);
    return { x: hero.x - t * 10, y: hero.y + t * 2, action: false };
  }
  return { x: hero.x, y: hero.y, action: false };
}

/** Draws the defensive effects that accompany heroDefendPose. */
export function drawHeroDefend(g: G, ctx: HeroDefendCtx, pose: HeroPose) {
  const { hero, colors, time } = ctx;
  const r = clamp01(ctx.resolveProgress);

  if (ctx.phase === 'ready') {
    const col = ctx.button === 'b' ? '#7fd8f0' : '#f4c542';
    const pulse = 0.5 + 0.5 * Math.sin(time * 8);
    g.save();
    g.globalAlpha = 0.35 + pulse * 0.35;
    g.strokeStyle = col;
    g.lineWidth = 1.5;
    g.beginPath(); g.ellipse(hero.x, GROUND + 1, 11 + pulse * 2, 3.5 + pulse * 0.8, 0, 0, TAU); g.stroke();
    g.restore();
    if (ctx.button === 'b') {
      drawHammer(g, pose.x + 6, pose.y - 3, -1.95, 0.9, '#c9a44c', '#274a65');
    }
    return;
  }

  if (ctx.result === 'dodge') {
    const t = clamp01(r / 0.55);
    g.save();
    g.strokeStyle = withAlpha(ctx.perfect ? '#fff2b0' : '#f4c542', 0.75 * (1 - t));
    g.lineWidth = 2;
    g.setLineDash([3, 3]);
    g.beginPath(); g.arc(hero.x - 4, hero.y + 2, 16, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
    g.restore();
    if (t > 0.3 && t < 1) {
      const f = (t - 0.3) / 0.7;
      g.save();
      g.strokeStyle = withAlpha(ctx.perfect ? '#fff2b0' : '#7fd8f0', 0.9 * (1 - f));
      g.lineWidth = 2;
      g.beginPath(); g.ellipse(hero.x, GROUND + 1, 8 + f * 16, 3 + f * 4, 0, 0, TAU); g.stroke();
      const sparks = ctx.perfect ? 6 : 3;
      g.fillStyle = withAlpha(ctx.perfect ? '#fff2b0' : '#7fd8f0', 1 - f);
      for (let k = 0; k < sparks; k++) {
        const a = (k / sparks) * TAU + time;
        g.fillRect(Math.round(hero.x + Math.cos(a) * (8 + f * 14)), Math.round(hero.y - 4 + Math.sin(a) * (8 + f * 10)), 2, 2);
      }
      g.restore();
    }
    return;
  }

  if (ctx.result === 'parry') {
    const sw = clamp01(r / 0.22);
    const rec = clamp01((r - 0.22) / 0.4);
    const angle = lerp(-1.95, 0.65, ease(sw)) - ease(rec) * 0.9;
    drawHammer(g, pose.x + 6, pose.y - 3, angle, 0.95, '#c9a44c', '#274a65');
    if (r < 0.45) {
      const f = clamp01(r / 0.45);
      const px = hero.x + 16, py = hero.y - 4;
      g.save();
      g.strokeStyle = withAlpha('#7fd8f0', 0.9 * (1 - f));
      g.lineWidth = 2.5;
      g.beginPath(); g.arc(px, py, 6 + f * 16, 0, TAU); g.stroke();
      g.fillStyle = withAlpha('#fff2b0', 1 - f);
      starShape(g, px, py, 8 * (1 - f * 0.5), 6, 0.42, time * 2);
      g.fill();
      g.strokeStyle = withAlpha('#f4c542', 0.8 * (1 - f));
      g.lineWidth = 1.5;
      for (let k = 0; k < 4; k++) {
        const a = -0.9 + k * 0.6;
        g.beginPath();
        g.moveTo(px + Math.cos(a) * (8 + f * 10), py + Math.sin(a) * (8 + f * 10));
        g.lineTo(px + Math.cos(a) * (14 + f * 14), py + Math.sin(a) * (14 + f * 14));
        g.stroke();
      }
      g.restore();
    }
    return;
  }

  if (ctx.result === 'hit' && r < 0.45) {
    const f = clamp01(r / 0.45);
    const px = hero.x + 8, py = hero.y - 4;
    g.save();
    g.strokeStyle = withAlpha('#ff7a7a', 0.95 * (1 - f));
    g.lineWidth = 3;
    g.beginPath(); g.arc(px, py, 6 + f * 14, 0, TAU); g.stroke();
    g.fillStyle = withAlpha('#ffd0a0', 1 - f);
    starShape(g, px, py, 9 * (1 - f * 0.5), 5, 0.42, time * 3);
    g.fill();
    g.strokeStyle = withAlpha('#ff9a9a', 0.9 * (1 - f));
    g.lineWidth = 2;
    for (let k = 0; k < 3; k++) {
      g.beginPath();
      g.moveTo(px + 6 + k * 4, py - 12 - k * 3);
      g.lineTo(px - 2 + k * 4, py + 6 + k * 2);
      g.stroke();
    }
    g.restore();
    // brief red flash tint on the hero
    if (f < 0.5) {
      g.save();
      g.globalAlpha = (0.5 - f) * 0.5;
      g.fillStyle = colors.accent;
      g.fillRect(hero.x - 10, hero.y - 13, 20, 28);
      g.restore();
    }
  }
}
