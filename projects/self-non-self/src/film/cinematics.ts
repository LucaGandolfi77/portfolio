import type { ActPalette } from './palette';
import { STAGE_H, STAGE_W } from './timeline';
import { clamp, mod, noise1, rgba, seeded, smoothstep } from './util';

/**
 * Small, deterministic film-craft layers. They are functions of time, so the
 * film can still be scrubbed exactly and no state survives a seek.
 */

export function drawDust(
  ctx: CanvasRenderingContext2D,
  time: number,
  palette: ActPalette,
  count = 38,
): void {
  const rng = seeded('cinematic-dust');
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < count; i++) {
    const x0 = rng() * STAGE_W;
    const y0 = rng() * STAGE_H;
    const radius = 0.6 + rng() * 2.1;
    const phase = rng() * Math.PI * 2;
    const speed = 1.2 + rng() * 4.2;
    const x = x0 + Math.sin(time * 0.08 + phase) * 18;
    const y = mod(y0 - time * speed, STAGE_H + 40) - 20;
    const alpha = (0.05 + rng() * 0.1) * (0.55 + Math.sin(time * 0.6 + phase) * 0.45);
    ctx.fillStyle = rgba(i % 4 === 0 ? palette.glow : palette.accent, alpha);
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawLightLeak(
  ctx: CanvasRenderingContext2D,
  time: number,
  palette: ActPalette,
): void {
  const x = mod(time * 11, STAGE_W + 620) - 310;
  const gradient = ctx.createLinearGradient(x, 0, x + 280, STAGE_H);
  gradient.addColorStop(0, rgba(palette.glow, 0));
  gradient.addColorStop(0.45, rgba(palette.glow, 0.022));
  gradient.addColorStop(0.55, rgba(palette.accent, 0.014));
  gradient.addColorStop(1, rgba(palette.glow, 0));
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);
  ctx.restore();
}

export function drawGateFlicker(
  ctx: CanvasRenderingContext2D,
  time: number,
  reducedMotion: boolean,
): void {
  if (reducedMotion) return;
  const flicker = noise1(time * 5.7, 3);
  if (flicker < 0.55) return;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = `rgba(255, 244, 225, ${(flicker - 0.55) * 0.018})`;
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);
  ctx.restore();
}

export function drawChromaticEdges(
  ctx: CanvasRenderingContext2D,
  time: number,
  palette: ActPalette,
): void {
  const breathe = 0.7 + Math.sin(time * 0.21) * 0.3;
  const left = ctx.createLinearGradient(0, 0, 46, 0);
  left.addColorStop(0, rgba(palette.accent, 0.045 * breathe));
  left.addColorStop(1, rgba(palette.accent, 0));
  const right = ctx.createLinearGradient(STAGE_W, 0, STAGE_W - 46, 0);
  right.addColorStop(0, rgba(palette.other, 0.04 * breathe));
  right.addColorStop(1, rgba(palette.other, 0));
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = left;
  ctx.fillRect(0, 0, 46, STAGE_H);
  ctx.fillStyle = right;
  ctx.fillRect(STAGE_W - 46, 0, 46, STAGE_H);
  ctx.restore();
}

/**
 * Chapter openings dip up from black; a few action cuts get a single warm
 * flash. Everything else stays a hard cut, which is what a film wants.
 */
export function drawCutTransition(
  ctx: CanvasRenderingContext2D,
  chapterLocal: number,
  shotLocal: number,
  shotId: string,
  reducedMotion: boolean,
): void {
  const fromBlack = 1 - smoothstep(0, 1.15, chapterLocal);
  if (fromBlack > 0.001) {
    ctx.fillStyle = `rgba(3, 3, 4, ${fromBlack * 0.72})`;
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);
  }
  if (reducedMotion) return;
  const flashShots = new Set(['b3', 'g1', 'a2', 'z1']);
  if (flashShots.has(shotId) && shotLocal < 0.28) {
    const flash = 1 - smoothstep(0, 0.28, shotLocal);
    ctx.fillStyle = `rgba(246, 210, 138, ${flash * 0.07})`;
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);
  }
}

/** A very soft letterbox scrim, not bars: it keeps the eye in the frame. */
export function drawTopBottomScrim(ctx: CanvasRenderingContext2D, time: number): void {
  const strength = 0.12 + Math.sin(time * 0.13) * 0.015;
  const top = ctx.createLinearGradient(0, 0, 0, 110);
  top.addColorStop(0, `rgba(2, 2, 3, ${strength})`);
  top.addColorStop(1, 'rgba(2, 2, 3, 0)');
  const bottom = ctx.createLinearGradient(0, STAGE_H, 0, STAGE_H - 160);
  bottom.addColorStop(0, `rgba(2, 2, 3, ${strength + 0.08})`);
  bottom.addColorStop(1, 'rgba(2, 2, 3, 0)');
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, STAGE_W, 110);
  ctx.fillStyle = bottom;
  ctx.fillRect(0, STAGE_H - 160, STAGE_W, 160);
}

/** A slow pulse of warmth used behind the title cards and the poster. */
export function drawAura(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  time: number,
): void {
  const pulse = 0.5 + Math.sin(time * 0.6) * 0.5;
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, rgba(color, 0.12 + pulse * 0.05));
  gradient.addColorStop(0.45, rgba(color, 0.05));
  gradient.addColorStop(1, rgba(color, 0));
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = gradient;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  ctx.restore();
}

export function drawBloomMotes(
  ctx: CanvasRenderingContext2D,
  time: number,
  color: string,
  strength = 1,
): void {
  const rng = seeded('bloom-motes');
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 26; i++) {
    const angle = rng() * Math.PI * 2;
    const speed = 8 + rng() * 34;
    const radius = 20 + mod(time * speed + rng() * 400, 420);
    const x = 360 + Math.cos(angle) * radius;
    const y = 640 + Math.sin(angle) * radius * 0.85;
    const alpha = clamp((1 - radius / 460) * (0.15 + rng() * 0.25) * strength, 0, 1);
    ctx.fillStyle = rgba(color, alpha);
    ctx.beginPath();
    ctx.arc(x, y, 0.8 + rng() * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
