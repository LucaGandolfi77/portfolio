import { AREA_BY_ID } from '../data/areas';
import { L } from '../i18n';
import { BRO_BY_ID } from '../data/bros';
import { ENEMY_BY_ID } from '../data/enemies';
import { TILE, VIEW_H, VIEW_W } from '../game/constants';
import type { CueButton, EnemyDef } from '../game/types';
import type { BattleView } from '../systems/BattleSystem';
import type { Overworld } from '../systems/Overworld';
import { areaBackdrop } from './Art';
import { drawEnemyAttack } from './BattleFx';
import { enemyPositions, heroPositions } from './battleLayout';
import { drawHeroAttack, drawHeroDefend, heroAttackPoses, heroDefendPose, type HeroAttackCtx, type HeroDefendCtx, type HeroPose } from './HeroFx';
import { broSprite, chestSprite, enemySprite } from './Sprites';
import { doorTile, groundTile, npcSprite, wallTile } from './Tiles';

interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number; shape?: 'dot' | 'spark' | 'confetti'; rot?: number; vr?: number; grav?: number }
interface Popup { x: number; y: number; text: string; life: number; max: number; color: string; size: number }
interface Ring { x: number; y: number; color: string; maxR: number; life: number; max: number; width: number }
interface ScreenFlash { color: string; life: number; max: number; strength: number }
interface Emote { text: string; life: number; max: number }

type AmbientKind = 'pollen' | 'fireflies' | 'dust' | 'embers' | 'mist' | 'snow' | 'sparkle' | 'bubbles' | 'steam' | 'rain' | 'sand' | 'gold';
interface AmbientStyle { kind: AmbientKind; color: string; count: number; size: number; speed: number; depth: number }

const AMBIENT: Record<string, AmbientStyle> = {
  plains: { kind: 'pollen', color: '#f4e08a', count: 18, size: 1, speed: 6, depth: 0.5 },
  forest: { kind: 'fireflies', color: '#c8f0a0', count: 14, size: 1, speed: 4, depth: 0.45 },
  town: { kind: 'dust', color: '#ffe0b0', count: 10, size: 1, speed: 3, depth: 0.4 },
  cavern: { kind: 'embers', color: '#ff9a5a', count: 16, size: 1, speed: 10, depth: 0.55 },
  harbour: { kind: 'mist', color: '#c8e8ff', count: 8, size: 2, speed: 2, depth: 0.35 },
  keep: { kind: 'sparkle', color: '#ffe9a0', count: 12, size: 1, speed: 3, depth: 0.5 },
  dune: { kind: 'sand', color: '#f6e0a8', count: 20, size: 1, speed: 16, depth: 0.5 },
  frost: { kind: 'snow', color: '#ffffff', count: 26, size: 1, speed: 12, depth: 0.45 },
  citadel: { kind: 'sparkle', color: '#f0e8ff', count: 14, size: 1, speed: 4, depth: 0.5 },
  sunken: { kind: 'bubbles', color: '#c8e8f0', count: 14, size: 1, speed: 8, depth: 0.4 },
  clockworks: { kind: 'steam', color: '#f6e0a8', count: 12, size: 1, speed: 7, depth: 0.4 },
  stormpeak: { kind: 'rain', color: '#c8d8ff', count: 28, size: 1, speed: 40, depth: 0.6 },
  nightgate: { kind: 'gold', color: '#f4c542', count: 14, size: 1, speed: 6, depth: 0.5 }
};

const hash01 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

const withAlphaHex = (hex: string, alpha: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
};

export class Renderer {
  readonly ctx: CanvasRenderingContext2D;
  private readonly particles: Particle[] = [];
  private readonly popups: Popup[] = [];
  private readonly rings: Ring[] = [];
  private screenFlash: ScreenFlash | null = null;
  private enemyFlash = new Map<number, number>();
  private broEmotes: Partial<Record<'nib' | 'tock', Emote>> = {};
  private enemyEmotes = new Map<number, Emote>();
  private lastBattlePhase = '';
  private lastBattleTime = 0;
  /** Battle camera lean (logical px) for the 2.5D parallax. */
  private camX = 0;
  private victoryTime = 0;
  private defeatTime = 0;
  private confettiClock = 0;
  private shake = 0;
  private shakeX = 0;
  private shakeY = 0;
  reducedMotion = typeof window !== 'undefined'
    && !!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.setScale(2);
  }

  /** Backing-store scale: 2 = 960x540 (crisp hi-res sprites), 1 = 480x270 (low quality). */
  scale = 1;
  setScale(scale: 1 | 2) {
    if (this.scale === scale && this.canvas.width === VIEW_W * scale) return;
    this.scale = scale;
    this.canvas.width = VIEW_W * scale;
    this.canvas.height = VIEW_H * scale;
    this.ctx.setTransform(scale, 0, 0, scale, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
    this.particleScale = scale === 2 ? 1 : 0.5;
  }

  /** Quality multiplier for particle counts (1 = full, 0.5 = low quality). */
  particleScale = 1;
  private particlePool: Particle[] = [];
  private spawnParticle(): Particle | null {
    if (this.particles.length >= Math.round(260 * this.particleScale)) return null;
    const p = this.particlePool.pop() ?? { x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, color: '#fff', size: 1 };
    p.shape = undefined; p.rot = 0; p.vr = 0; p.grav = undefined;
    this.particles.push(p);
    return p;
  }

  burst(x: number, y: number, color: string, count = 10) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 30 + Math.random() * 90;
      const p = this.spawnParticle(); if (!p) break;
      p.x = x; p.y = y; p.vx = Math.cos(a) * s; p.vy = Math.sin(a) * s - 30; p.life = 0.3 + Math.random() * 0.35; p.max = 0.65; p.color = color; p.size = 1 + Math.random() * 2;
    }
  }

  /** Burst of 4-point sparkle particles (critical hits, victory). */
  sparkBurst(x: number, y: number, color: string, count = 8) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const s = 40 + Math.random() * 75;
      const p = this.spawnParticle(); if (!p) break;
      p.x = x; p.y = y; p.vx = Math.cos(a) * s; p.vy = Math.sin(a) * s - 20;
      p.life = 0.45 + Math.random() * 0.3; p.max = 0.75; p.color = color; p.size = 3 + Math.random() * 2;
      p.shape = 'spark'; p.rot = Math.random() * Math.PI; p.vr = (Math.random() - 0.5) * 8; p.grav = 90;
    }
  }

  /** Colourful confetti fountain used for the victory celebration. */
  confetti(x: number, y: number, count = 14) {
    const palette = ['#f4c542', '#7fd8f0', '#f28a3a', '#5cc46b', '#ff7aa2', '#fff2b0'];
    for (let i = 0; i < count; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.1;
      const s = 60 + Math.random() * 110;
      const p = this.spawnParticle(); if (!p) break;
      p.x = x + (Math.random() - 0.5) * 24; p.y = y;
      p.vx = Math.cos(a) * s * 0.6 + (Math.random() - 0.5) * 40;
      p.vy = Math.sin(a) * s * 0.55;
      p.life = 1.2 + Math.random() * 0.8; p.max = 2;
      p.color = palette[Math.floor(Math.random() * palette.length)];
      p.size = 1.5 + Math.random() * 2; p.shape = 'confetti';
      p.rot = Math.random() * Math.PI; p.vr = (Math.random() - 0.5) * 10; p.grav = 110;
    }
  }

  /** Expanding shockwave ring. */
  ring(x: number, y: number, color: string, maxR = 30, duration = 0.4, width = 2.5) {
    this.rings.push({ x, y, color, maxR, life: duration, max: duration, width });
  }

  /** Brief full-screen flash for PERFECT hits and battle transitions. */
  flash(color = '#ffffff', duration = 0.18, strength = 0.3) {
    if (this.reducedMotion) strength *= 0.25;
    this.screenFlash = { color, life: duration, max: duration, strength };
  }

  popup(text: string, x: number, y: number, color = '#f4c542', big = false) {
    this.popups.push({ x, y, text: L(text), life: big ? 1.35 : 1.15, max: big ? 1.35 : 1.15, color, size: big ? 19 : 13 });
  }

  kick(amount = 4) { if (!this.reducedMotion) this.shake = Math.max(this.shake, amount); }

  /** LINK! burst: a spark arc from both twins to the target, rings and a big popup. */
  private linkArcs: { from: [number, number][]; to: [number, number]; life: number }[] = [];
  linkFx(heroes: [number, number][], tx: number, ty: number, label = 'LINK!') {
    this.linkArcs.push({ from: heroes, to: [tx, ty], life: 0.55 });
    this.ring(tx, ty, '#5fe0f0', 34, 0.45, 3);
    this.ring(tx, ty, '#ff9a3a', 24, 0.35, 2);
    this.sparkBurst(tx, ty, '#fff2b0', 12);
    this.popup(label, tx, ty - 34, '#7fe8f4', true);
    this.flash('#bff6ff', 0.14, 0.22);
    this.kick(5);
  }

  private drawLinkArcs(g: CanvasRenderingContext2D, time: number, dt: number) {
    let live = 0;
    for (const a of this.linkArcs) {
      a.life -= dt;
      if (a.life <= 0) continue;
      this.linkArcs[live++] = a;
      const k = a.life / 0.55;
      g.save();
      g.globalAlpha = Math.min(1, k * 1.6);
      for (const [fx, fy] of a.from) {
        g.strokeStyle = '#ffffff'; g.lineWidth = 2.5;
        g.beginPath(); g.moveTo(fx, fy);
        const n = 7;
        for (let s = 1; s <= n; s++) {
          const t = s / n;
          const jitter = s === n ? 0 : Math.sin(time * 60 + s * 3.1 + fx) * 6;
          g.lineTo(fx + (a.to[0] - fx) * t, fy + (a.to[1] - fy) * t - Math.sin(t * Math.PI) * 18 + jitter);
        }
        g.stroke();
        g.strokeStyle = '#5fe0f0'; g.lineWidth = 1;
        g.stroke();
      }
      g.restore();
    }
    this.linkArcs.length = live;
  }

  /** Briefly flashes and nudges the enemy at the given formation slot when hit. */
  flashEnemy(index: number, duration = 0.24) { this.enemyFlash.set(index, Math.max(this.enemyFlash.get(index) ?? 0, duration)); }

  /** Shows a comic-style emote bubble over Nib or Tock (world and battle). */
  emoteBro(broId: 'nib' | 'tock', text: string, duration = 1.25) {
    this.broEmotes[broId] = { text, life: duration, max: duration };
  }

  /** Shows a comic-style emote bubble over the enemy in the given formation slot. */
  emoteEnemy(index: number, text: string, duration = 1.25) {
    this.enemyEmotes.set(index, { text, life: duration, max: duration });
  }

  update(dt: number) {
    this.shake = Math.max(0, this.shake - dt * 24);
    this.shakeX = (Math.random() - 0.5) * this.shake;
    this.shakeY = (Math.random() - 0.5) * this.shake * 0.6;
    for (const [k, v] of this.enemyFlash) {
      const next = v - dt;
      if (next <= 0) this.enemyFlash.delete(k); else this.enemyFlash.set(k, next);
    }
    for (const id of ['nib', 'tock'] as const) {
      const e = this.broEmotes[id];
      if (!e) continue;
      e.life -= dt;
      if (e.life <= 0) delete this.broEmotes[id];
    }
    for (const [k, v] of this.enemyEmotes) {
      const next = v.life - dt;
      if (next <= 0) this.enemyEmotes.delete(k); else v.life = next;
    }
    // In-place compaction: dead particles go back to the pool, no new arrays per frame.
    const parts = this.particles;
    let live = 0;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vy += (p.grav ?? 180) * dt;
      p.life -= dt;
      if (p.vr) p.rot = (p.rot ?? 0) + p.vr * dt;
      if (p.life > 0) parts[live++] = p; else this.particlePool.push(p);
    }
    parts.length = live;
    live = 0;
    for (let i = 0; i < this.popups.length; i++) {
      const p = this.popups[i];
      p.y -= (p.size > 15 ? 15 : 24) * dt; p.life -= dt;
      if (p.life > 0) this.popups[live++] = p;
    }
    this.popups.length = live;
    live = 0;
    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life > 0) this.rings[live++] = r;
    }
    this.rings.length = live;
    if (this.screenFlash) {
      this.screenFlash.life -= dt;
      if (this.screenFlash.life <= 0) this.screenFlash = null;
    }
  }

  private drawEffects(g: CanvasRenderingContext2D) {
    for (const r of this.rings) {
      const k = 1 - r.life / r.max;
      g.save();
      g.globalAlpha = Math.max(0, 1 - k);
      g.strokeStyle = r.color;
      g.lineWidth = r.width * (1 - k * 0.5);
      g.beginPath();
      g.arc(r.x, r.y, 4 + r.maxR * k, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }
    for (const p of this.particles) {
      const a = Math.max(0, p.life / p.max);
      g.globalAlpha = a;
      g.fillStyle = p.color;
      if (p.shape === 'spark') {
        const s = p.size * (0.7 + a * 0.6);
        g.save();
        g.translate(Math.round(p.x), Math.round(p.y));
        g.rotate(p.rot ?? 0);
        g.fillRect(-s, -0.75, s * 2, 1.5);
        g.fillRect(-0.75, -s, 1.5, s * 2);
        g.restore();
      } else if (p.shape === 'confetti') {
        g.save();
        g.translate(Math.round(p.x), Math.round(p.y));
        g.rotate(p.rot ?? 0);
        g.fillRect(-p.size, -p.size * 0.5, p.size * 2, p.size);
        g.restore();
      } else {
        g.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
      }
    }
    g.globalAlpha = 1;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.lineJoin = 'round';
    for (const p of this.popups) {
      const age = p.max - p.life;
      const scale = age < 0.12 ? 0.55 + (age / 0.12) * 0.55 : 1;
      const size = Math.max(8, Math.round(p.size * scale));
      g.save();
      g.globalAlpha = Math.min(1, p.life * 2);
      g.font = `bold ${size}px monospace`;
      g.lineWidth = size > 15 ? 4 : 3;
      g.strokeStyle = '#10182b';
      g.strokeText(p.text, Math.round(p.x), Math.round(p.y));
      g.fillStyle = p.color;
      g.fillText(p.text, Math.round(p.x), Math.round(p.y));
      g.restore();
    }
    if (this.screenFlash) {
      const f = this.screenFlash;
      g.save();
      g.globalAlpha = Math.max(0, f.life / f.max) * f.strength;
      g.fillStyle = f.color;
      g.fillRect(0, 0, VIEW_W, VIEW_H);
      g.restore();
    }
    g.globalAlpha = 1;
  }

  private roundRectPath(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
    const rr = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + rr, y);
    g.lineTo(x + w - rr, y);
    g.quadraticCurveTo(x + w, y, x + w, y + rr);
    g.lineTo(x + w, y + h - rr);
    g.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    g.lineTo(x + rr, y + h);
    g.quadraticCurveTo(x, y + h, x, y + h - rr);
    g.lineTo(x, y + rr);
    g.quadraticCurveTo(x, y, x + rr, y);
    g.closePath();
  }

  /** Comic emote bubble: rounded cream bubble with a tail, popping in over a character. */
  private drawEmoteBubble(g: CanvasRenderingContext2D, cx: number, cy: number, emote: Emote) {
    const age = emote.max - emote.life;
    const pop = age < 0.14 ? 0.55 + (age / 0.14) * 0.5 : 1;
    g.save();
    g.globalAlpha = Math.min(1, emote.life * 3.5);
    g.translate(Math.round(cx), Math.round(cy));
    g.scale(pop, pop);
    g.font = 'bold 9px monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const w = Math.max(18, Math.ceil(g.measureText(emote.text).width) + 9);
    const h = 15;
    const bx = -w / 2;
    const by = -h;
    this.roundRectPath(g, bx, by, w, h, 5);
    g.fillStyle = '#fff8e8';
    g.fill();
    g.strokeStyle = '#10182b';
    g.lineWidth = 1.5;
    g.stroke();
    g.beginPath();
    g.moveTo(-4, 0); g.lineTo(0, 5); g.lineTo(4, 0); g.closePath();
    g.fillStyle = '#fff8e8';
    g.fill();
    g.strokeStyle = '#10182b';
    g.beginPath(); g.moveTo(-4, 0); g.lineTo(0, 5); g.lineTo(4, 0); g.stroke();
    g.strokeStyle = '#fff8e8';
    g.beginPath(); g.moveTo(-3.5, 0); g.lineTo(3.5, 0); g.stroke();
    const t = emote.text;
    g.fillStyle = /[!★]/.test(t) ? '#b87808' : t.includes('>') ? '#b02a2a' : t.includes('?') ? '#1e6a9a' : '#1b2a48';
    g.fillText(L(t), 0, by + h / 2 + 0.5);
    g.restore();
  }

  /** Pixel gear used for Clockstar cog collectibles. */
  private drawGear(g: CanvasRenderingContext2D, x: number, y: number, r: number, teeth: number, rotation: number, color: string, hole: string) {
    g.save();
    g.translate(x, y);
    g.rotate(rotation);
    const n = Math.max(4, teeth) * 4;
    g.fillStyle = color;
    g.beginPath();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const rad = i % 4 === 0 || i % 4 === 1 ? r : r * 0.72;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath();
    g.fill();
    g.fillStyle = hole;
    g.beginPath(); g.arc(0, 0, r * 0.34, 0, Math.PI * 2); g.fill();
    g.restore();
  }

  renderWorld(world: Overworld, time: number) {
    const g = this.ctx;
    const def = AREA_BY_ID[world.areaId];
    const cam = world.camera;
    g.save();
    g.translate(this.shakeX, this.shakeY);
    g.fillStyle = def.sky;
    g.fillRect(-8, -8, VIEW_W + 16, VIEW_H + 16);

    const layer = this.tileLayer(world);
    if (layer) {
      const sc = this.layerScale;
      g.drawImage(layer, cam.x * sc, cam.y * sc, VIEW_W * sc, VIEW_H * sc, 0, 0, VIEW_W, VIEW_H);
      this.drawDynamicTiles(g, world, cam, time);
    } else {
      this.drawTiles(g, world, cam, time, true);
    }

    this.drawAmbient(g, world.areaId, cam, time);

    for (const c of world.data.chests) {
      g.drawImage(chestSprite(c.opened), Math.round(c.x * TILE - cam.x) - 8, Math.round(c.y * TILE - cam.y - 2), 32, 16);
    }
    for (const c of world.data.caches) {
      if (c.opened) continue;
      const cx = Math.round(c.x * TILE - cam.x) + 8;
      const cy = Math.round(c.y * TILE - cam.y) + 9;
      const bob = Math.sin(time * 3 + c.x) * 1.2;
      g.fillStyle = 'rgba(10,12,22,.3)';
      g.beginPath(); g.ellipse(cx, cy + 7, 8, 3, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#1a2438';
      g.fillRect(cx - 7, cy - 6 + bob, 14, 13);
      g.fillStyle = '#b8a06a';
      g.fillRect(cx - 5, cy - 4 + bob, 10, 9);
      g.fillStyle = '#e8b455';
      g.fillRect(cx - 8, cy - 8 + bob, 3, 4);
      g.fillRect(cx + 5, cy - 8 + bob, 3, 4);
      g.fillStyle = '#8fe6ef';
      const pulse = 0.55 + 0.45 * Math.sin(time * 5 + c.y);
      g.globalAlpha = pulse;
      g.fillRect(cx - 1, cy - 1 + bob, 3, 3);
      g.globalAlpha = 1;
    }

    // Hidden Clockstar cogs: spinning brass gears that sparkle when close.
    for (const c of world.data.collectibles ?? []) {
      if (c.collected) continue;
      const cx = Math.round(c.x * TILE - cam.x) + TILE / 2;
      const cy = Math.round(c.y * TILE - cam.y) + TILE / 2;
      const bob = Math.sin(time * 2.6 + c.x * 1.3) * 1.6;
      const pulse = 0.5 + 0.5 * Math.sin(time * 4 + c.y);
      g.save();
      g.globalAlpha = 0.18 + pulse * 0.16;
      g.fillStyle = '#f4c542';
      g.beginPath(); g.arc(cx, cy + bob, 9 + pulse * 2, 0, Math.PI * 2); g.fill();
      g.restore();
      g.fillStyle = 'rgba(10,12,22,.28)';
      g.beginPath(); g.ellipse(cx, cy + 8, 6, 2.5, 0, 0, Math.PI * 2); g.fill();
      this.drawGear(g, cx, cy + bob, 6, 6, time * 2.2 + c.x, '#f4c542', '#7a4a12');
      g.fillStyle = '#fff2b0';
      g.fillRect(cx - 1, cy + bob - 1, 2, 2);
      if (pulse > 0.72) {
        g.fillStyle = 'rgba(255,248,216,.95)';
        g.fillRect(cx + 6, cy + bob - 8, 1, 3);
        g.fillRect(cx + 5, cy + bob - 7, 3, 1);
      }
    }

    // Twin lock pedestal: spring socket A then hammer socket B within five seconds.
    if (world.data.coopLock) {
      const lock = world.data.coopLock;
      const lx = Math.round(lock.x * TILE - cam.x) + TILE / 2;
      const ly = Math.round(lock.y * TILE - cam.y) + TILE / 2;
      g.fillStyle = 'rgba(10,12,22,.32)';
      g.beginPath(); g.ellipse(lx, ly + 8, 14, 4, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = lock.unlocked ? '#4a4a52' : '#5a4c34';
      g.fillRect(lx - 13, ly - 1, 26, 9);
      g.fillStyle = lock.unlocked ? '#6a6a72' : '#8a744c';
      g.fillRect(lx - 15, ly - 4, 30, 4);
      if (lock.unlocked) {
        g.strokeStyle = '#8fe6a0';
        g.lineWidth = 2;
        g.beginPath(); g.moveTo(lx - 6, ly + 3); g.lineTo(lx - 1, ly + 7); g.lineTo(lx + 7, ly); g.stroke();
        g.fillStyle = '#5cc46b';
        g.fillRect(lx - 11, ly + 1, 2, 2);
        g.fillRect(lx + 9, ly + 1, 2, 2);
      } else {
        const primed = world.coopPrimed && world.coopTimer > 0;
        const aGlow = primed ? 0.5 + 0.5 * Math.sin(time * 10) : 0.25 + 0.25 * Math.sin(time * 4);
        g.save();
        g.globalAlpha = aGlow;
        g.fillStyle = '#f4c542';
        g.beginPath(); g.arc(lx - 7, ly - 10, 7, 0, Math.PI * 2); g.fill();
        g.restore();
        g.fillStyle = '#1a1a24';
        g.font = 'bold 7px monospace';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('A', lx - 7, ly - 9.5);
        g.fillStyle = '#fff2b0';
        g.fillRect(lx - 10, ly - 16, 6, 1);
        g.fillRect(lx - 10, ly - 15, 2, 2);
        const bGlow = primed ? 0.55 + 0.45 * Math.sin(time * 10 + 1) : 0.22 + 0.2 * Math.sin(time * 4 + 1);
        g.save();
        g.globalAlpha = bGlow;
        g.fillStyle = '#7fd8f0';
        g.beginPath(); g.arc(lx + 7, ly - 10, 7, 0, Math.PI * 2); g.fill();
        g.restore();
        g.fillStyle = '#1a1a24';
        g.fillText('B', lx + 7, ly - 9.5);
        g.fillStyle = '#d8f6ff';
        g.fillRect(lx + 4, ly - 17, 6, 2);
        g.fillRect(lx + 6, ly - 15, 2, 2);
        if (primed) {
          g.fillStyle = 'rgba(8,13,26,.8)';
          g.fillRect(lx - 11, ly - 25, 22, 3);
          g.fillStyle = '#f4c542';
          g.fillRect(lx - 10, ly - 24, Math.max(1, 20 * Math.min(1, world.coopTimer / 5)), 1);
        }
      }
    }

    // Cobble Town cog shop stall.
    if (world.shop) {
      const sx = Math.round(world.shop.x - cam.x);
      const sy = Math.round(world.shop.y - cam.y);
      g.fillStyle = 'rgba(10,12,22,.32)';
      g.beginPath(); g.ellipse(sx, sy + 9, 16, 4, 0, 0, Math.PI * 2); g.fill();
      // counter
      g.fillStyle = '#2a2030';
      g.fillRect(sx - 15, sy - 4, 30, 13);
      g.fillStyle = '#a87034';
      g.fillRect(sx - 14, sy - 3, 28, 9);
      g.fillStyle = '#d89a54';
      g.fillRect(sx - 14, sy - 3, 28, 2);
      // awning posts
      g.fillStyle = '#2a2030';
      g.fillRect(sx - 14, sy - 22, 3, 19);
      g.fillRect(sx + 11, sy - 22, 3, 19);
      // shopkeeper peeking over the counter
      g.fillStyle = '#7fd8f0';
      g.fillRect(sx - 6, sy - 14, 12, 8);
      g.fillStyle = '#f4c542';
      g.fillRect(sx - 2, sy - 16, 4, 4);
      g.fillStyle = '#20202a';
      g.fillRect(sx - 4, sy - 11, 2, 2);
      g.fillRect(sx + 2, sy - 11, 2, 2);
      // goods on the counter
      g.fillStyle = '#f28a3a';
      g.fillRect(sx + 6, sy - 7, 4, 4);
      g.fillStyle = '#f4c542';
      g.fillRect(sx - 11, sy - 7, 3, 4);
      // striped awning and scalloped edge
      for (let i = 0; i < 6; i++) {
        g.fillStyle = i % 2 ? '#f3ead8' : '#c85a4a';
        g.fillRect(sx - 18 + i * 6, sy - 25, 6, 7);
        g.beginPath(); g.arc(sx - 15 + i * 6, sy - 18, 3, 0, Math.PI); g.fill();
      }
      // sign
      g.font = 'bold 7px monospace';
      g.textAlign = 'center';
      g.textBaseline = 'alphabetic';
      const label = 'SHOP';
      const sw = g.measureText(L(label)).width + 8;
      g.fillStyle = 'rgba(8,13,26,.85)';
      g.fillRect(sx - sw / 2, sy - 37, sw, 11);
      g.strokeStyle = '#f4c542';
      g.lineWidth = 1;
      g.strokeRect(sx - sw / 2 + 0.5, sy - 36.5, sw - 1, 10);
      g.fillStyle = '#f4c542';
      g.fillText(L(label), sx, sy - 29);
    }
    for (const e of world.enemies) {
      const ed = ENEMY_BY_ID[e.kind];
      const s = enemySprite(ed, Math.floor(time * 3));
      const ex = Math.round(e.x - cam.x), ey = Math.round(e.y - cam.y);
      g.fillStyle = 'rgba(10,12,22,.3)';
      g.beginPath(); g.ellipse(ex, ey + 7, 11, 3, 0, 0, Math.PI * 2); g.fill();
      g.drawImage(s, ex - 16, ey - 16, 32, 28);
      if (ed?.boss) {
        const bob = Math.sin(time * 3 + e.phase) * 1.5;
        g.fillStyle = '#f4c542';
        g.beginPath();
        g.moveTo(ex - 6, ey - 19 + bob);
        g.lineTo(ex - 6, ey - 24 + bob);
        g.lineTo(ex - 3, ey - 21 + bob);
        g.lineTo(ex, ey - 26 + bob);
        g.lineTo(ex + 3, ey - 21 + bob);
        g.lineTo(ex + 6, ey - 24 + bob);
        g.lineTo(ex + 6, ey - 19 + bob);
        g.closePath();
        g.fill();
        g.fillStyle = '#8a5a12';
        g.fillRect(ex - 4, ey - 20 + bob, 1, 1);
        g.fillRect(ex, ey - 22 + bob, 1, 1);
        g.fillRect(ex + 4, ey - 20 + bob, 1, 1);
      }
    }
    if (world.npc) {
      const nx = Math.round(world.npc.x - cam.x);
      const ny = Math.round(world.npc.y - cam.y);
      const npc = npcSprite(world.areaId);
      g.fillStyle = 'rgba(10,12,22,.3)';
      g.beginPath(); g.ellipse(nx, ny + 8, 8, 3, 0, 0, Math.PI * 2); g.fill();
      if (npc) {
        const bob = Math.round(Math.sin(time * 2 + 1.3));
        g.drawImage(npc, nx - 8, ny - 9 + bob, 16, 24);
        g.fillStyle = '#f4c542';
        g.fillRect(nx - 1, ny - 19 + bob, 2, 6);
        g.fillRect(nx - 1, ny - 11 + bob, 2, 2);
      } else {
        g.fillStyle = '#f4c542';
        g.fillRect(nx - 6, ny - 14, 12, 16);
        g.fillStyle = '#10182b';
        g.fillRect(nx - 1, ny - 11, 2, 6);
        g.fillRect(nx - 1, ny - 3, 2, 2);
      }
    }

    const f = world.follower;
    const fId = world.leader === 'nib' ? 'tock' : 'nib';
    const fDef = BRO_BY_ID[fId];
    this.drawBro(g, fDef, f.x - cam.x, f.y - cam.y, time, false, world.moving, world.facing < 0);
    const lDef = BRO_BY_ID[world.leader];
    this.drawBro(g, lDef, world.x - cam.x, world.y - cam.y, time, world.actionFlash > 0, world.moving, world.facing < 0);
    const fEmote = this.broEmotes[fId];
    if (fEmote) this.drawEmoteBubble(g, f.x - cam.x, f.y - cam.y - 19, fEmote);
    const lEmote = this.broEmotes[world.leader];
    if (lEmote) this.drawEmoteBubble(g, world.x - cam.x, world.y - cam.y - 19, lEmote);

    this.drawEffects(g);
    g.restore();
  }

  private drawBro(g: CanvasRenderingContext2D, def: (typeof BRO_BY_ID)[string], x: number, y: number, time: number, action: boolean, moving = false, flip = false, pose?: 'hurt' | 'cheer', scale = 1) {
    g.fillStyle = 'rgba(10,12,22,.32)';
    g.beginPath(); g.ellipse(Math.round(x), Math.round(y + 14), 9 * scale, 3 * Math.min(scale, 1.3), 0, 0, Math.PI * 2); g.fill();
    if (scale !== 1) {
      // Keep the feet on the same ground line (y + 15) while enlarging the sprite.
      g.save();
      g.translate(x, y + 15);
      g.scale(scale, scale);
      g.translate(-x, -(y + 15));
      this.drawBro(g, def, x, y, time, action, moving, flip, pose, 1);
      g.restore();
      return;
    }
    // Idle breathing alternates two frames; walking cycles four.
    const idle = !moving && !action && !pose && Math.floor(time * 1.6) % 2 === 1 ? 'idle' : undefined;
    const frame = moving ? Math.floor(time * 8) : 0;
    const sprite = broSprite(def, frame, action, pose ?? idle);
    if (flip) {
      g.save();
      g.translate(Math.round(x), 0);
      g.scale(-1, 1);
      g.drawImage(sprite, -10, Math.round(y - 13), 20, 28);
      g.restore();
    } else {
      g.drawImage(sprite, Math.round(x - 10), Math.round(y - 13), 20, 28);
    }
  }

  private drawAmbient(g: CanvasRenderingContext2D, areaId: string, cam: { x: number; y: number }, time: number) {
    if (this.reducedMotion) return;
    const style = AMBIENT[areaId];
    if (!style) return;
    const W = VIEW_W + 24, H = VIEW_H + 24;
    for (let i = 0; i < style.count; i++) {
      const seed = i + 1;
      const bx = hash01(seed * 12.9898) * W;
      const by = hash01(seed * 78.233) * H;
      const phase = hash01(seed * 3.17) * Math.PI * 2;
      let x: number, y: number;
      if (style.kind === 'rain') {
        x = (bx - cam.x * style.depth + time * style.speed * 0.35) % W;
        y = (by - cam.y * style.depth + time * style.speed) % H;
      } else if (style.kind === 'snow') {
        x = (bx - cam.x * style.depth + Math.sin(time * 0.5 + phase) * 10) % W;
        y = (by - cam.y * style.depth + time * style.speed) % H;
      } else if (style.kind === 'sand') {
        x = (bx - cam.x * style.depth + time * style.speed) % W;
        y = (by - cam.y * style.depth + Math.sin(time * 1.2 + phase) * 4) % H;
      } else if (style.kind === 'embers' || style.kind === 'gold' || style.kind === 'bubbles' || style.kind === 'steam') {
        x = (bx - cam.x * style.depth + Math.sin(time * 0.7 + phase) * 8) % W;
        y = (by - cam.y * style.depth - time * style.speed) % H;
      } else if (style.kind === 'fireflies') {
        x = (bx - cam.x * style.depth + Math.sin(time * 0.4 + phase) * 18) % W;
        y = (by - cam.y * style.depth + Math.cos(time * 0.35 + phase) * 12) % H;
      } else {
        x = (bx - cam.x * style.depth + Math.sin(time * 0.3 + phase) * 10) % W;
        y = (by - cam.y * style.depth + Math.cos(time * 0.25 + phase) * 6) % H;
      }
      x = ((x % W) + W) % W - 12;
      y = ((y % H) + H) % H - 12;
      let alpha = 0.5;
      if (style.kind === 'fireflies' || style.kind === 'sparkle') {
        alpha = 0.2 + 0.55 * (0.5 + 0.5 * Math.sin(time * 2 + phase));
      } else if (style.kind === 'mist') {
        alpha = 0.16;
      } else if (style.kind === 'dust') {
        alpha = 0.3;
      } else if (style.kind === 'rain') {
        alpha = 0.35;
      } else if (style.kind === 'bubbles') {
        alpha = 0.35;
      }
      g.globalAlpha = alpha;
      g.fillStyle = style.color;
      if (style.kind === 'rain') g.fillRect(Math.round(x), Math.round(y), 1, 3);
      else if (style.kind === 'mist') g.fillRect(Math.round(x), Math.round(y), 2, 1);
      else g.fillRect(Math.round(x), Math.round(y), style.size, style.size);
    }
    g.globalAlpha = 1;
  }

  /** Pre-rendered static tile layer for the current area (one drawImage per frame instead of ~560). */
  private layerCanvas: HTMLCanvasElement | null = null;
  private layerKey = '';
  private layerScale = 1;
  private layerData: unknown = null;
  private tileLayer(world: Overworld): HTMLCanvasElement | null {
    if (typeof document === 'undefined' || !world.data) return null;
    const ready = !!groundTile(world.areaId, 0);
    const key = `${world.areaId}:${ready}:${this.scale}`;
    if (key === this.layerKey && this.layerData === world.data && this.layerCanvas) return this.layerCanvas;
    const w = world.data.width * TILE, h = world.data.height * TILE;
    if (w < VIEW_W || h < VIEW_H) return null;
    const c = this.layerCanvas ?? document.createElement('canvas');
    c.width = w * this.scale; c.height = h * this.scale;
    const lg = c.getContext('2d', { alpha: false });
    if (!lg) return null;
    lg.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    lg.imageSmoothingEnabled = false;
    this.drawTiles(lg, world, { x: 0, y: 0 }, 0, false, true);
    this.layerCanvas = c; this.layerKey = key; this.layerData = world.data; this.layerScale = this.scale;
    return c;
  }

  /** Animated door glints and boss seals drawn over the cached layer. */
  private drawDynamicTiles(g: CanvasRenderingContext2D, world: Overworld, cam: { x: number; y: number }, time: number) {
    const def = AREA_BY_ID[world.areaId];
    for (const exit of world.data.exits) {
      const px = Math.round(exit.x * TILE - cam.x), py = Math.round(exit.y * TILE - cam.y);
      if (px < -TILE || py < -TILE * 2 || px > VIEW_W || py > VIEW_H + TILE) continue;
      if (doorTile(world.areaId)) {
        g.globalAlpha = 0.3 + 0.25 * Math.sin(time * 3 + exit.x);
        g.fillStyle = def.accent;
        g.fillRect(px + 7, py - 3, 2, 2);
        g.globalAlpha = 1;
      }
      if (world.exitLocked(exit)) {
        const glow = 0.55 + 0.35 * Math.sin(time * 5 + exit.x);
        g.fillStyle = 'rgba(8,10,20,.35)';
        g.fillRect(px + 1, py - 4, 14, 18);
        g.globalAlpha = glow;
        g.strokeStyle = '#f4c542';
        g.lineWidth = 1.5;
        g.strokeRect(px + 1.5, py - 3.5, 13, 17);
        g.globalAlpha = 1;
        g.fillStyle = '#f4c542';
        g.fillRect(px + 4, py + 2, 8, 7);
        g.beginPath(); g.arc(px + 8, py + 2, 3, Math.PI, 0); g.stroke();
        g.fillStyle = '#4a2c12';
        g.fillRect(px + 7, py + 4, 2, 3);
      }
    }
  }

  private drawTiles(g: CanvasRenderingContext2D, world: Overworld, cam: { x: number; y: number }, time: number, dynamic: boolean, all = false) {
    const def = AREA_BY_ID[world.areaId];
    const startX = all ? 0 : Math.floor(cam.x / TILE);
    const startY = all ? 0 : Math.floor(cam.y / TILE);
    const cols = all ? world.data.width : Math.ceil(VIEW_W / TILE) + 1;
    const rows = all ? world.data.height : Math.ceil(VIEW_H / TILE) + 1;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const tx = startX + x, ty = startY + y;
        if (tx < 0 || ty < 0 || tx >= world.data.width || ty >= world.data.height) continue;
        const t = world.data.tiles[ty][tx];
        const px = Math.round(tx * TILE - cam.x), py = Math.round(ty * TILE - cam.y);
        const h = (tx * 73856093 ^ ty * 19349663) >>> 0;
        if (t === '#') {
          const wt = wallTile(world.areaId, (h >>> 4) % 2);
          if (wt) {
            g.drawImage(wt, px, py, TILE, TILE);
          } else {
            g.fillStyle = def.wall;
            g.fillRect(px, py, TILE, TILE);
            g.fillStyle = this.shade(def.wall, 26);
            g.fillRect(px, py, TILE, 3);
            g.fillStyle = this.shade(def.wall, -26);
            g.fillRect(px, py + TILE - 3, TILE, 3);
            // brick joints
            g.fillStyle = 'rgba(0,0,0,.12)';
            g.fillRect(px + ((tx % 2) * 7), py + 7, TILE, 1);
          }
        } else {
          const gt = groundTile(world.areaId, h % 4);
          if (gt) {
            g.drawImage(gt, px, py, TILE, TILE);
          } else {
            g.fillStyle = (tx + ty) % 2 ? def.ground : this.shade(def.ground, -8);
            g.fillRect(px, py, TILE, TILE);
            // small deterministic decorations
            if (h % 11 === 0) {
              g.fillStyle = this.shade(def.ground, 24);
              g.fillRect(px + 4, py + 9, 2, 3);
              g.fillRect(px + 10, py + 6, 2, 4);
            } else if (h % 13 === 0) {
              g.fillStyle = def.accent;
              g.fillRect(px + 7, py + 7, 2, 2);
            }
          }
          if (t === 'D') {
            const dt = doorTile(world.areaId);
            if (dt) {
              g.drawImage(dt, px, py - 6, 16, 22);
              g.globalAlpha = dynamic ? 0.3 + 0.25 * Math.sin(time * 3 + tx) : 0;
              g.fillStyle = def.accent;
              g.fillRect(px + 7, py - 3, 2, 2);
              g.globalAlpha = 1;
            } else {
              g.fillStyle = def.accent;
              g.fillRect(px + 3, py + 1, 10, 15);
              g.fillStyle = '#1a1a24';
              g.fillRect(px + 6, py + 5, 4, 11);
              g.fillStyle = this.shade(def.accent, 40);
              g.fillRect(px + 7, py + 7, 2, 2);
            }
            const exit = dynamic ? world.data.exits.find((ex) => ex.x === tx && ex.y === ty) : undefined;
            if (exit && world.exitLocked(exit)) {
              const glow = 0.55 + 0.35 * Math.sin(time * 5 + tx);
              g.fillStyle = 'rgba(8,10,20,.35)';
              g.fillRect(px + 1, py - 4, 14, 18);
              g.globalAlpha = glow;
              g.strokeStyle = '#f4c542';
              g.lineWidth = 1.5;
              g.strokeRect(px + 1.5, py - 3.5, 13, 17);
              g.globalAlpha = 1;
              g.fillStyle = '#f4c542';
              g.fillRect(px + 4, py + 2, 8, 7);
              g.strokeStyle = '#f4c542';
              g.lineWidth = 1.5;
              g.beginPath(); g.arc(px + 8, py + 2, 3, Math.PI, 0); g.stroke();
              g.fillStyle = '#4a2c12';
              g.fillRect(px + 7, py + 4, 2, 3);
            }
          }
        }
      }
    }

  }

  renderBattle(view: BattleView, time: number) {
    const g = this.ctx;
    const dt = Math.min(0.05, Math.max(0, time - this.lastBattleTime));
    this.lastBattleTime = time;
    if (this.lastBattlePhase !== view.phase) {
      this.lastBattlePhase = view.phase;
      this.victoryTime = 0;
      this.defeatTime = 0;
      this.confettiClock = 0;
      if (view.phase === 'victory') this.startVictoryFx(view);
      else if (view.phase === 'defeat') this.flash('#ff4a4a', 0.22, 0.2);
    }
    if (view.phase === 'victory') {
      this.victoryTime += dt;
      this.confettiClock += dt;
      if (this.victoryTime < 2.8 && this.confettiClock > 0.18) {
        this.confettiClock = 0;
        this.confetti(70 + Math.random() * 340, 6, 6);
      }
    } else if (view.phase === 'defeat') {
      this.defeatTime += dt;
    }
    g.save();
    g.translate(this.shakeX, this.shakeY);
    // 2.5D parallax: the camera leans toward whoever acts; the painted backdrop
    // moves at a third of the speed of the fighters, foreground motes faster.
    const lean = this.reducedMotion ? 0 : view.phase === 'timing' ? -7 : view.phase === 'enemy' || view.phase === 'defend' ? 7 : 0;
    this.camX += (lean - this.camX) * Math.min(1, dt * 3);
    const camX = Math.round(this.camX * 2) / 2;
    const backdrop = areaBackdrop(view.areaId);
    if (backdrop) {
      const bw = VIEW_W * 1.05, bh = VIEW_H * 1.05;
      g.drawImage(backdrop, (VIEW_W - bw) / 2 + camX * 0.35, (VIEW_H - bh) * 0.8, bw, bh);
      const vignette = g.createLinearGradient(0, VIEW_H - 78, 0, VIEW_H);
      vignette.addColorStop(0, 'rgba(10,14,26,0)');
      vignette.addColorStop(1, 'rgba(10,14,26,.4)');
      g.fillStyle = vignette;
      g.fillRect(0, VIEW_H - 78, VIEW_W, 78);
    } else {
      const grad = g.createLinearGradient(0, 0, 0, VIEW_H);
      grad.addColorStop(0, '#33498a');
      grad.addColorStop(0.6, '#5a6ba8');
      grad.addColorStop(1, '#1b2748');
      g.fillStyle = grad;
      g.fillRect(0, 0, VIEW_W, VIEW_H);
      g.fillStyle = '#3d5a72';
      for (let i = 0; i < 8; i++) {
        const x = i * 70 - ((time * 6) % 70);
        g.beginPath(); g.moveTo(x, 170); g.lineTo(x + 35, 118 - (i % 3) * 10); g.lineTo(x + 70, 170); g.fill();
      }
      g.fillStyle = '#405c38';
      g.fillRect(0, 196, VIEW_W, 74);
      g.fillStyle = '#6e9a52';
      g.fillRect(0, 196, VIEW_W, 5);
      g.fillStyle = 'rgba(255,255,255,.07)';
      for (let i = 0; i < 40; i++) g.fillRect((i * 53) % VIEW_W, 200 + ((i * 29) % 60), 12, 2);
    }

    g.translate(camX, 0);

    const enemies = view.enemies;
    const enemySlots = enemyPositions(enemies.length);
    const heroSlots = heroPositions();
    const attackPhase = view.phase === 'enemy' || view.phase === 'defend';
    const actingIndex = attackPhase ? view.enemyActing : -1;
    const pulse = 0.5 + 0.5 * Math.sin(time * 4);

    const enemyScreen = enemies.map((e, i) => {
      const slot = enemySlots[Math.min(i, enemySlots.length - 1)];
      return { x: slot.x, y: slot.y, scale: slot.scale * (e.boss ? 1.06 : 1) };
    });

    enemies.forEach((e, i) => {
      const slot = enemyScreen[i];
      const acting = actingIndex === i;
      const bob = Math.sin(time * 2 + i * 1.3) * 1.4;
      const flash = this.enemyFlash.get(i) ?? 0;
      const kickX = flash > 0 ? Math.sin(time * 64) * 1.6 : 0;
      const x = slot.x + kickX + (acting && view.phase === 'defend' ? Math.sin(time * 34) * 0.9 : 0);
      const y = slot.y + bob - (acting && view.phase === 'enemy' ? 2 : 0);
      const scale = slot.scale;
      if (e.alive) {
        const aura = e.enraged ? '#ff5a4a' : e.colors.accent;
        if (/^#[0-9a-f]{6}$/i.test(aura)) {
          const ar = parseInt(aura.slice(1, 3), 16);
          const ag = parseInt(aura.slice(3, 5), 16);
          const ab = parseInt(aura.slice(5, 7), 16);
          const gr = Math.round(scale * (e.enraged ? 25 : 21));
          const glow = g.createRadialGradient(x, y, 4, x, y, gr);
          glow.addColorStop(0, `rgba(${ar},${ag},${ab},${e.enraged ? 0.34 : 0.2})`);
          glow.addColorStop(0.55, `rgba(${ar},${ag},${ab},.08)`);
          glow.addColorStop(1, `rgba(${ar},${ag},${ab},0)`);
          g.fillStyle = glow;
          g.fillRect(x - gr, y - gr, gr * 2, gr * 2);
          if (e.enraged) {
            g.fillStyle = withAlphaHex('#ff8a6a', 0.75);
            for (let k = 0; k < 4; k++) {
              const t = (time * 1.3 + k * 0.27) % 1;
              g.fillRect(Math.round(x + Math.sin(k * 2.1 + time) * (scale * 11)), Math.round(y - scale * 8 - t * scale * 18), 2, 2);
            }
          }
        }
      }
      const def: EnemyDef = { ...(ENEMY_BY_ID[e.id] ?? { id: e.id, colors: e.colors }), colors: e.colors } as EnemyDef;
      const sprite = enemySprite(def, Math.floor(time * 4 + i));
      g.fillStyle = 'rgba(10,12,22,.3)';
      g.beginPath(); g.ellipse(x, y + scale * 13.5, scale * 10, scale * 1.8, 0, 0, Math.PI * 2); g.fill();
      const poof = view.phase === 'victory' && !e.alive ? Math.min(1, this.victoryTime / 0.55) : 0;
      g.save();
      g.globalAlpha = e.alive ? 1 : (poof > 0 ? Math.max(0, 1 - poof) : 0.22);
      if (poof > 0) {
        g.translate(x, y - poof * 12);
        g.rotate(poof * 2.6);
      } else {
        g.translate(x, y);
      }
      const drawScale = (e.target ? scale * 1.08 : scale) * (flash > 0 ? 1.04 : 1) * (poof > 0 ? 1 + poof * 0.3 : 1);
      g.scale(drawScale, drawScale);
      g.drawImage(sprite, -16, -14, 32, 28);
      if (flash > 0) {
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha *= 0.7;
        g.drawImage(sprite, -16, -14, 32, 28);
        g.globalCompositeOperation = 'source-over';
      }
      g.restore();
      if (e.target && e.alive) {
        const markerY = y - scale * 14 - 3 + Math.sin(time * 5) * 1.5;
        g.fillStyle = '#f4c542';
        g.beginPath();
        g.moveTo(x - 4, markerY - 5);
        g.lineTo(x + 4, markerY - 5);
        g.lineTo(x, markerY);
        g.closePath();
        g.fill();
      }
      if (e.mark && e.alive) {
        // Twin Link mark: orange spring = STAGGERED (by Nib), cyan bolt = CHARGED (by Tock).
        const my = y - scale * 14 - 12 + Math.sin(time * 5 + i) * 1.5;
        const mx = x + scale * 12;
        const col = e.mark === 'staggered' ? '#ff9a3a' : '#5fe0f0';
        g.save();
        g.fillStyle = 'rgba(10,14,26,.85)';
        g.beginPath(); g.arc(mx, my, 6.5, 0, Math.PI * 2); g.fill();
        g.strokeStyle = col; g.lineWidth = 1.5;
        g.beginPath(); g.arc(mx, my, 6.5, 0, Math.PI * 2); g.stroke();
        g.beginPath();
        if (e.mark === 'staggered') {
          for (let k = 0; k <= 6; k++) { const px = mx - 3.5 + k * 1.2, py = my + (k % 2 ? -2.5 : 2.5); if (k) g.lineTo(px, py); else g.moveTo(px, py); }
        } else {
          g.moveTo(mx + 1, my - 4); g.lineTo(mx - 2, my + 0.5); g.lineTo(mx + 1, my + 0.5); g.lineTo(mx - 1, my + 4);
        }
        g.stroke();
        g.restore();
      }
      if (e.enraged && e.alive) {
        const ey = y - scale * 14 - 22;
        g.font = 'bold 7px monospace';
        g.textAlign = 'center';
        g.fillStyle = 'rgba(64,10,14,.88)';
        const ew = g.measureText(L('ENRAGED')).width + 6;
        g.fillRect(x - ew / 2, ey, ew, 9);
        g.fillStyle = '#ff9a8a';
        g.fillText(L('ENRAGED'), x, ey + 7);
      }
      let pillY = y + scale * 14 + 2;
      if (e.shield > 0 && e.alive) {
        g.font = 'bold 7px monospace';
        g.textAlign = 'center';
        const shieldText = L(`SHIELD ${e.shield}`);
        const sw = g.measureText(shieldText).width + 6;
        g.fillStyle = 'rgba(8,20,38,.85)';
        g.fillRect(x - sw / 2, pillY, sw, 9);
        g.fillStyle = '#8fe6ef';
        g.fillText(shieldText, x, pillY + 7);
        pillY += 11;
      }
      if (e.status && e.alive) {
        g.font = 'bold 7px monospace';
        g.textAlign = 'center';
        g.fillStyle = 'rgba(8,13,26,.78)';
        const tw = g.measureText(L(e.status)).width + 6;
        g.fillRect(x - tw / 2, pillY, tw, 9);
        g.fillStyle = e.status.startsWith('BURN') ? '#ff9a4a' : e.status.startsWith('SHOCK') ? '#8fd8ff' : e.status.startsWith('STUN') ? '#ffe08a' : '#c8f0a0';
        g.fillText(L(e.status), x, pillY + 7);
      }
    });

    const timing = view.phase === 'timing' || view.phase === 'defend';
    const heroMoveActive = (view.phase === 'timing' || view.phase === 'resolve') && !!view.moveId;
    const heroCtx: HeroAttackCtx | null = heroMoveActive ? {
      moveId: view.moveId,
      phase: view.phase === 'resolve' ? 'resolve' : 'timing',
      progress: view.moveProgress,
      resolveProgress: view.resolveProgress,
      time,
      activeId: view.activeBro,
      heroes: { nib: heroSlots[0], tock: heroSlots[1] },
      nibColors: BRO_BY_ID.nib.colors,
      tockColors: BRO_BY_ID.tock.colors,
      targets: enemies.map((e, i) => ({
        x: enemyScreen[i].x,
        y: enemyScreen[i].y,
        scale: enemyScreen[i].scale,
        alive: e.alive,
        colors: e.colors
      })),
      targetIndex: view.targetIndex
    } : null;
    const activeIdx = view.activeBro === 'nib' ? 0 : 1;
    const partnerId = view.activeBro === 'nib' ? 'tock' : 'nib';
    const partnerIdx = view.activeBro === 'nib' ? 1 : 0;
    const partnerBroView = view.bros.find((b) => b.id === partnerId);
    const partnerCanDefend = !!partnerBroView && !partnerBroView.fainted;
    const partnerUsesDefence = partnerCanDefend && (
      view.attackPartnerButton !== ''
      || view.defendPartnerResult !== 'none'
      || (view.phase === 'defend' && view.cue?.target === 'partner')
    );
    let defendCtx: HeroDefendCtx | null = null;
    let partnerDefendCtx: HeroDefendCtx | null = null;
    if (!heroCtx) {
      if (view.phase === 'enemy' || (view.phase === 'defend' && view.cue)) {
        const cueTargetsPartner = view.phase === 'defend' && view.cue?.target === 'partner';
        defendCtx = {
          result: 'none',
          button: (cueTargetsPartner ? view.attackButton || 'a' : view.phase === 'defend' ? view.cue!.button : view.attackButton || 'a') as CueButton,
          perfect: false,
          phase: 'ready',
          resolveProgress: 0,
          time,
          activeId: view.activeBro,
          hero: heroSlots[activeIdx],
          colors: BRO_BY_ID[view.activeBro].colors
        };
        if (partnerUsesDefence) {
          partnerDefendCtx = {
            result: 'none',
            button: (cueTargetsPartner ? view.cue!.button : view.attackPartnerButton || 'a') as CueButton,
            perfect: false,
            phase: 'ready',
            resolveProgress: 0,
            time,
            activeId: partnerId,
            hero: heroSlots[partnerIdx],
            colors: BRO_BY_ID[partnerId].colors
          };
        }
      } else if (view.phase === 'resolve' && (view.defendResult !== 'none' || view.defendPartnerResult !== 'none')) {
        defendCtx = {
          result: view.defendResult,
          button: view.defendButton,
          perfect: view.defendPerfect,
          phase: 'resolve',
          resolveProgress: view.resolveProgress,
          time,
          activeId: view.activeBro,
          hero: heroSlots[activeIdx],
          colors: BRO_BY_ID[view.activeBro].colors
        };
        if (view.defendPartnerResult !== 'none') {
          partnerDefendCtx = {
            result: view.defendPartnerResult,
            button: view.defendPartnerButton,
            perfect: view.defendPartnerPerfect,
            phase: 'resolve',
            resolveProgress: view.resolveProgress,
            time,
            activeId: partnerId,
            hero: heroSlots[partnerIdx],
            colors: BRO_BY_ID[partnerId].colors
          };
        }
      }
    }
    let heroPoses: { nib: HeroPose; tock: HeroPose };
    if (heroCtx) heroPoses = heroAttackPoses(heroCtx);
    else if (defendCtx || partnerDefendCtx) {
      const idlePose = (idx: number): HeroPose => ({ x: heroSlots[idx].x, y: heroSlots[idx].y, action: false });
      const poses: { nib: HeroPose; tock: HeroPose } = { nib: idlePose(0), tock: idlePose(1) };
      if (defendCtx) poses[view.activeBro] = heroDefendPose(defendCtx);
      if (partnerDefendCtx) poses[partnerId] = heroDefendPose(partnerDefendCtx);
      heroPoses = poses;
    } else if (view.phase === 'victory') {
      const vt = this.victoryTime;
      const hop = (phase: number) => Math.abs(Math.sin(vt * 6.5 + phase)) * (vt < 3 ? 13 : 7);
      const cheer = vt > 0.3;
      heroPoses = {
        nib: { x: heroSlots[0].x, y: heroSlots[0].y - hop(0), action: cheer },
        tock: { x: heroSlots[1].x, y: heroSlots[1].y - hop(1.35), action: cheer }
      };
    } else if (view.phase === 'defeat') {
      heroPoses = {
        nib: { x: heroSlots[0].x, y: heroSlots[0].y + 2, action: false },
        tock: { x: heroSlots[1].x, y: heroSlots[1].y + 2, action: false }
      };
    } else {
      heroPoses = {
        nib: { x: heroSlots[0].x, y: heroSlots[0].y, action: false },
        tock: { x: heroSlots[1].x, y: heroSlots[1].y, action: false }
      };
    }

    view.bros.forEach((b) => {
      const def = BRO_BY_ID[b.id];
      const active = b.id === view.activeBro;
      const pose = heroPoses[b.id];
      const x = pose.x;
      const y = pose.y;
      const action = pose.action || (timing && active);
      g.save();
      g.globalAlpha = b.fainted ? 0.35 : 1;
      const heroPose = view.phase === 'victory' && pose.action ? 'cheer'
        : (view.phase === 'defeat' || b.fainted) ? 'hurt' : undefined;
      this.drawBro(g, def, x, y, time, action && !heroPose, false, false, heroPose, heroSlots[0]?.scale ?? 1);
      if (active && view.phase !== 'victory' && view.phase !== 'defeat') {
        g.fillStyle = '#f4c542';
        g.beginPath();
        g.moveTo(x - 4, y - 24);
        g.lineTo(x + 4, y - 24);
        g.lineTo(x, y - 19);
        g.closePath();
        g.fill();
      }
      g.restore();
    });

    if (timing && view.cue) {
      const cueTargetId = view.cue.target === 'partner' ? partnerId : view.activeBro;
      const activePose = heroPoses[cueTargetId];
      const bx = activePose.x;
      const by = activePose.y - 42;
      const color = view.cue.button === 'a' ? '#f4c542' : '#7fd8f0';
      const r = 13 + pulse * 2;
      g.save();
      g.globalAlpha = 0.9;
      g.fillStyle = 'rgba(8,13,26,.82)';
      g.beginPath();
      g.arc(bx, by, r, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = color;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(bx, by, r + pulse * 2, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = color;
      g.font = 'bold 13px monospace';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(view.cue.button.toUpperCase(), bx, by + 1);
      g.font = 'bold 8px monospace';
      g.textBaseline = 'alphabetic';
      let cueLabel = view.cue.target === 'partner' ? `${BRO_BY_ID[partnerId].name}: ${view.cue.label}` : view.cue.label;
      const label = cueLabel.length > 18 ? cueLabel.slice(0, 17) + '…' : cueLabel;
      const tw = g.measureText(L(label)).width + 8;
      g.fillStyle = 'rgba(8,13,26,.78)';
      g.fillRect(bx - tw / 2, by - r - 15, tw, 11);
      g.fillStyle = color;
      g.fillText(L(label), bx, by - r - 6);
      g.restore();
    }

    if (actingIndex >= 0 && view.attackKind) {
      const eSlot = enemyScreen[Math.min(actingIndex, enemyScreen.length - 1)];
      const enemy = enemies[Math.min(actingIndex, enemies.length - 1)];
      const bob = Math.sin(time * 2 + actingIndex * 1.3) * 1.4;
      let attackTargetIdx = activeIdx;
      if (view.phase === 'defend' && view.cue?.target === 'partner') attackTargetIdx = partnerIdx;
      else if (view.phase === 'resolve') {
        if (view.defendResult === 'hit') attackTargetIdx = activeIdx;
        else if (view.defendPartnerResult === 'hit') attackTargetIdx = partnerIdx;
        else if (view.defendPartnerResult !== 'none') attackTargetIdx = partnerIdx;
      }
      const hSlot = heroSlots[Math.min(attackTargetIdx, heroSlots.length - 1)];
      drawEnemyAttack(g, {
        kind: view.attackKind,
        name: view.attackName,
        button: view.attackButton,
        progress: view.attackProgress,
        windup: view.phase === 'enemy',
        enraged: enemy.enraged,
        time,
        from: { x: eSlot.x, y: eSlot.y + bob },
        to: { x: hSlot.x, y: hSlot.y - 2 },
        colors: enemy.colors
      });
    }

    if (heroCtx) drawHeroAttack(g, heroCtx, heroPoses);
    else {
      if (defendCtx) drawHeroDefend(g, defendCtx, heroPoses[view.activeBro]);
      if (partnerDefendCtx) drawHeroDefend(g, partnerDefendCtx, heroPoses[partnerId]);
    }

    // Comic emote bubbles over the cogmice and enemies.
    for (const b of view.bros) {
      const em = this.broEmotes[b.id];
      if (em) this.drawEmoteBubble(g, heroPoses[b.id].x, heroPoses[b.id].y - 26, em);
    }
    for (const [idx, em] of this.enemyEmotes) {
      if (!enemies.length) break;
      const slot = enemyScreen[Math.max(0, Math.min(enemyScreen.length - 1, idx))];
      const enemy = enemies[Math.max(0, Math.min(enemies.length - 1, idx))];
      const top = slot.y - slot.scale * 14;
      this.drawEmoteBubble(g, slot.x, top - (enemy?.enraged ? 27 : 8), em);
    }

    this.drawLinkArcs(g, time, dt);
    this.drawEffects(g);
    if (!this.reducedMotion) this.drawForegroundMotes(g, view.areaId, time, camX * 0.6);
    if (view.phase === 'victory') this.drawVictoryOverlay(g, view, heroSlots, time);
    else if (view.phase === 'defeat') this.drawDefeatOverlay(g, time);
    g.restore();
  }

  /** Nearest parallax layer: a few drifting motes in the area's accent colour (no allocation). */
  private drawForegroundMotes(g: CanvasRenderingContext2D, areaId: string, time: number, offset: number) {
    g.fillStyle = AREA_BY_ID[areaId]?.accent ?? '#ffffff';
    g.globalAlpha = 0.32;
    for (let i = 0; i < 12; i++) {
      const sp = 6 + (i % 4) * 3;
      const x = ((i * 89 + time * sp) % (VIEW_W + 40)) - 20 + offset;
      const y = 150 + ((i * 37) % 110) + Math.sin(time * 0.9 + i) * 4;
      const r = 1 + (i % 3) * 0.6;
      g.fillRect(x, y, r * 2, r * 2);
    }
    g.globalAlpha = 1;
  }

  /** Burst of sparkles, rings, confetti and a flash when a battle is won. */
  private startVictoryFx(view: BattleView) {
    const slots = enemyPositions(view.enemies.length);
    view.enemies.forEach((_, i) => {
      const s = slots[Math.min(i, slots.length - 1)];
      this.sparkBurst(s.x, s.y, '#fff2b0', 8);
      this.ring(s.x, s.y, '#f4c542', 34, 0.55, 3);
    });
    for (let k = 0; k < 4; k++) this.confetti(80 + k * 100, 10, 9);
    this.flash('#fff2b0', 0.28, 0.3);
    this.kick(5);
  }

  private drawStarShape(g: CanvasRenderingContext2D, x: number, y: number, r: number, points: number, inner: number) {
    g.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const rad = i % 2 === 0 ? r : r * inner;
      const a = -Math.PI / 2 + (i * Math.PI) / points;
      const px = x + Math.cos(a) * rad;
      const py = y + Math.sin(a) * rad;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath();
    g.fill();
  }

  /** VICTORY! banner with twinkling stars around the celebrating cogmice. */
  private drawVictoryOverlay(g: CanvasRenderingContext2D, view: BattleView, heroSlots: { x: number; y: number }[], time: number) {
    const vt = this.victoryTime;
    const pop = Math.min(1, vt / 0.26);
    const scale = pop < 1 ? 0.4 + pop * 0.72 : 1 + Math.sin(Math.min(1, (vt - 0.26) / 0.22) * Math.PI) * 0.1;
    const bob = Math.sin(time * 2.4) * 2;
    g.save();
    g.translate(VIEW_W / 2, 64 + bob);
    g.scale(scale, scale);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'bold 26px monospace';
    g.lineJoin = 'round';
    g.lineWidth = 6;
    g.strokeStyle = '#10182b';
    g.strokeText(L('VICTORY!'), 0, 0);
    g.fillStyle = '#f4c542';
    g.fillText(L('VICTORY!'), 0, 0);
    g.fillStyle = '#fff2b0';
    g.fillText(L('VICTORY!'), -1, -1);
    const tw = 0.5 + 0.5 * Math.sin(time * 9);
    for (const sx of [-102, 102]) {
      g.save();
      g.translate(sx, Math.sin(time * 5 + sx) * 2);
      g.rotate(time * 1.5);
      g.fillStyle = tw > 0.45 ? '#fff2b0' : '#f4c542';
      this.drawStarShape(g, 0, 0, 8 + tw * 2, 4, 0.42);
      g.restore();
    }
    g.restore();
    view.bros.forEach((_, i) => {
      const s = heroSlots[Math.min(i, heroSlots.length - 1)];
      for (let k = 0; k < 3; k++) {
        const a = time * 3 + k * ((Math.PI * 2) / 3) + i;
        const rr = 16 + Math.sin(time * 4 + k) * 3;
        const px = s.x + Math.cos(a) * rr;
        const py = s.y - 16 + Math.sin(a) * rr * 0.55;
        g.save();
        g.globalAlpha = 0.55 + 0.45 * Math.sin(time * 8 + k * 2 + i);
        g.fillStyle = k === 0 ? '#fff2b0' : '#7fd8f0';
        this.drawStarShape(g, px, py, 3.2, 4, 0.4);
        g.restore();
      }
    });
  }

  /** DEFEATED... banner with dizzy stars over both fallen heroes. */
  private drawDefeatOverlay(g: CanvasRenderingContext2D, time: number) {
    const pop = Math.min(1, this.defeatTime / 0.3);
    const scale = 0.5 + pop * 0.5;
    g.save();
    g.translate(VIEW_W / 2, 64);
    g.scale(scale, scale);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'bold 24px monospace';
    g.lineJoin = 'round';
    g.lineWidth = 6;
    g.strokeStyle = '#10182b';
    g.strokeText(L('DEFEATED...'), 0, 0);
    g.fillStyle = '#ff7a7a';
    g.fillText(L('DEFEATED...'), 0, 0);
    g.restore();
    const heroSlots = heroPositions();
    heroSlots.forEach((h, i) => {
      for (let k = 0; k < 3; k++) {
        const a = time * 4 + k * ((Math.PI * 2) / 3) + i * 1.4;
        g.save();
        g.translate(h.x + Math.cos(a) * 13, h.y - 27 + Math.sin(a) * 4);
        g.rotate(a);
        g.fillStyle = '#f4c542';
        this.drawStarShape(g, 0, 0, 3.6, 4, 0.42);
        g.restore();
      }
    });
  }

  renderMinigame(view: import('../game/types').MinigameView, time: number) {
    const g = this.ctx;
    g.save();
    g.fillStyle = '#182544';
    g.fillRect(0, 0, VIEW_W, VIEW_H);
    for (let i = 0; i < 30; i++) {
      g.fillStyle = i % 2 ? 'rgba(244,197,66,.14)' : 'rgba(127,216,240,.14)';
      g.fillRect((i * 97) % VIEW_W, (i * 53) % 120, 18, 10);
    }
    g.fillStyle = '#2a3c66';
    g.fillRect(0, 180, VIEW_W, 90);
    const x = 70, y = 130, w = 340;
    g.fillStyle = '#101827'; g.fillRect(x, y, w, 18);
    g.fillStyle = '#f4c542';
    const zw = view.id === 'hammertoss' ? 24 : 34;
    g.fillRect(x + view.cursor * w - zw / 2, y, zw, 18);
    g.strokeStyle = '#dfe8f8'; g.lineWidth = 2; g.strokeRect(x, y, w, 18);
    g.fillStyle = '#7fd8f0'; g.fillRect(x + 0.5 * w - 2, y - 6, 4, 30);
    const rng = (i: number) => ((i * 73) % 100) / 100;
    if (view.id === 'coinrush') {
      for (let i = 0; i < 8; i++) {
        const cx = 50 + rng(i) * 380, cy = 46 + rng(i + 9) * 62;
        g.fillStyle = i % 2 ? '#f4c542' : '#e8a828';
        g.fillRect(cx, cy, 13, 13);
        g.fillStyle = '#fff2b0'; g.fillRect(cx + 4, cy + 3, 3, 5);
      }
    } else if (view.id === 'hammertoss') {
      for (const tx of [110, 240, 370]) {
        g.fillStyle = '#7fd8f0'; g.fillRect(tx, 56 + Math.sin(time * 3 + tx) * 20, 22, 22);
        g.fillStyle = '#dff6ff'; g.fillRect(tx + 4, 60 + Math.sin(time * 3 + tx) * 20, 6, 6);
      }
    } else if (view.id === 'jumprope') {
      const ry = 158 + Math.sin(time * 6) * 24;
      g.strokeStyle = '#f6e3c0'; g.lineWidth = 3;
      g.beginPath(); g.arc(240, ry, 72, Math.PI, 0); g.stroke();
      g.fillStyle = '#f28a3a'; g.fillRect(210, 178, 18, 20);
      g.fillStyle = '#8fe6ef'; g.fillRect(252, 178, 18, 20);
    } else if (view.id === 'recipedash') {
      const cols = ['#e05a52', '#f4c542', '#59c46b'];
      for (let i = 0; i < 3; i++) { g.fillStyle = cols[i]; g.fillRect(150 + i * 70, 62, 42, 34); g.fillStyle = '#ffffff'; g.globalAlpha = 0.25; g.fillRect(154 + i * 70, 66, 34, 6); g.globalAlpha = 1; }
    } else {
      for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#8f7ad8' : '#5a4a8a'; g.fillRect(120 + (i % 3) * 80, 46 + Math.floor(i / 3) * 50, 54, 38); g.fillStyle = '#f4c542'; g.fillRect(142 + (i % 3) * 80, 58 + Math.floor(i / 3) * 50, 10, 10); }
    }
    this.drawEffects(g);
    g.restore();
  }

  private shade(hex: string, amount: number) {
    const n = parseInt(hex.slice(1), 16);
    const c = (v: number) => Math.max(0, Math.min(255, v));
    return `rgb(${c((n >> 16) + amount)},${c(((n >> 8) & 255) + amount)},${c((n & 255) + amount)})`;
  }
}
