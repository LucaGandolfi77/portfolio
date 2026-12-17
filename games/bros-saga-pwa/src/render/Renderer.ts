import { AREA_BY_ID } from '../data/areas';
import { BRO_BY_ID } from '../data/bros';
import { ENEMY_BY_ID } from '../data/enemies';
import { TILE, VIEW_H, VIEW_W } from '../game/constants';
import type { EnemyDef } from '../game/types';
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
  private particles: Particle[] = [];
  private popups: Popup[] = [];
  private rings: Ring[] = [];
  private screenFlash: ScreenFlash | null = null;
  private enemyFlash = new Map<number, number>();
  private lastBattlePhase = '';
  private lastBattleTime = 0;
  private victoryTime = 0;
  private defeatTime = 0;
  private confettiClock = 0;
  private shake = 0;
  private shakeX = 0;
  private shakeY = 0;
  private reducedMotion = typeof window !== 'undefined'
    && !!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.ctx.imageSmoothingEnabled = false;
  }

  burst(x: number, y: number, color: string, count = 10) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 30 + Math.random() * 90;
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30, life: 0.3 + Math.random() * 0.35, max: 0.65, color, size: 1 + Math.random() * 2 });
    }
    if (this.particles.length > 240) this.particles.splice(0, this.particles.length - 240);
  }

  /** Burst of 4-point sparkle particles (critical hits, victory). */
  sparkBurst(x: number, y: number, color: string, count = 8) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const s = 40 + Math.random() * 75;
      this.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 20,
        life: 0.45 + Math.random() * 0.3, max: 0.75, color, size: 3 + Math.random() * 2,
        shape: 'spark', rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 8, grav: 90
      });
    }
    if (this.particles.length > 240) this.particles.splice(0, this.particles.length - 240);
  }

  /** Colourful confetti fountain used for the victory celebration. */
  confetti(x: number, y: number, count = 14) {
    const palette = ['#f4c542', '#7fd8f0', '#f28a3a', '#5cc46b', '#ff7aa2', '#fff2b0'];
    for (let i = 0; i < count; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.1;
      const s = 60 + Math.random() * 110;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 24, y,
        vx: Math.cos(a) * s * 0.6 + (Math.random() - 0.5) * 40,
        vy: Math.sin(a) * s * 0.55,
        life: 1.2 + Math.random() * 0.8, max: 2,
        color: palette[Math.floor(Math.random() * palette.length)],
        size: 1.5 + Math.random() * 2, shape: 'confetti',
        rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 10, grav: 110
      });
    }
    if (this.particles.length > 260) this.particles.splice(0, this.particles.length - 260);
  }

  /** Expanding shockwave ring. */
  ring(x: number, y: number, color: string, maxR = 30, duration = 0.4, width = 2.5) {
    this.rings.push({ x, y, color, maxR, life: duration, max: duration, width });
  }

  /** Brief full-screen flash for PERFECT hits and battle transitions. */
  flash(color = '#ffffff', duration = 0.18, strength = 0.3) {
    this.screenFlash = { color, life: duration, max: duration, strength };
  }

  popup(text: string, x: number, y: number, color = '#f4c542', big = false) {
    this.popups.push({ x, y, text, life: big ? 1.35 : 1.15, max: big ? 1.35 : 1.15, color, size: big ? 19 : 13 });
  }

  kick(amount = 4) { this.shake = Math.max(this.shake, amount); }

  /** Briefly flashes and nudges the enemy at the given formation slot when hit. */
  flashEnemy(index: number, duration = 0.24) { this.enemyFlash.set(index, Math.max(this.enemyFlash.get(index) ?? 0, duration)); }

  update(dt: number) {
    this.shake = Math.max(0, this.shake - dt * 24);
    this.shakeX = (Math.random() - 0.5) * this.shake;
    this.shakeY = (Math.random() - 0.5) * this.shake * 0.6;
    for (const [k, v] of [...this.enemyFlash]) {
      const next = v - dt;
      if (next <= 0) this.enemyFlash.delete(k); else this.enemyFlash.set(k, next);
    }
    for (const p of this.particles) {
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vy += (p.grav ?? 180) * dt;
      p.life -= dt;
      if (p.vr) p.rot = (p.rot ?? 0) + p.vr * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const p of this.popups) { p.y -= (p.size > 15 ? 15 : 24) * dt; p.life -= dt; }
    this.popups = this.popups.filter((p) => p.life > 0);
    for (const r of this.rings) r.life -= dt;
    this.rings = this.rings.filter((r) => r.life > 0);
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

  renderWorld(world: Overworld, time: number) {
    const g = this.ctx;
    const def = AREA_BY_ID[world.areaId];
    const cam = world.camera;
    g.save();
    g.translate(this.shakeX, this.shakeY);
    g.fillStyle = def.sky;
    g.fillRect(-8, -8, VIEW_W + 16, VIEW_H + 16);

    // parallax layers: far hills, mid structures
    this.parallax(g, cam, def.sky, def.wall, def.accent, 0.12, 58, 0.35);
    this.parallax(g, cam, def.ground, def.wall, def.accent, 0.3, 32, 0.45);

    const startX = Math.floor(cam.x / TILE);
    const startY = Math.floor(cam.y / TILE);
    const cols = Math.ceil(VIEW_W / TILE) + 1;
    const rows = Math.ceil(VIEW_H / TILE) + 1;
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
              g.globalAlpha = 0.3 + 0.25 * Math.sin(time * 3 + tx);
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
            const exit = world.data.exits.find((ex) => ex.x === tx && ex.y === ty);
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
    const fDef = BRO_BY_ID[world.leader === 'nib' ? 'tock' : 'nib'];
    this.drawBro(g, fDef, f.x - cam.x, f.y - cam.y, time, false, world.moving);
    const lDef = BRO_BY_ID[world.leader];
    this.drawBro(g, lDef, world.x - cam.x, world.y - cam.y, time, world.actionFlash > 0, world.moving);

    this.drawEffects(g);
    g.restore();
  }

  private drawBro(g: CanvasRenderingContext2D, def: (typeof BRO_BY_ID)[string], x: number, y: number, time: number, action: boolean, moving = false) {
    g.fillStyle = 'rgba(10,12,22,.32)';
    g.beginPath(); g.ellipse(Math.round(x), Math.round(y + 10), 9, 3, 0, 0, Math.PI * 2); g.fill();
    const frame = moving ? Math.floor(time * 6) : 0;
    g.drawImage(broSprite(def, frame, action), Math.round(x - 10), Math.round(y - 13), 20, 28);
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

  private parallax(g: CanvasRenderingContext2D, cam: { x: number; y: number }, sky: string, wall: string, accent: string, factor: number, height: number, alpha: number) {
    g.save();
    g.globalAlpha = alpha;
    const off = (cam.x * factor) % 96;
    for (let i = -1; i < VIEW_W / 96 + 2; i++) {
      const x = i * 96 - off;
      const h = height + ((i * 37) % 22);
      g.fillStyle = i % 2 ? wall : this.shade(wall, 16);
      g.fillRect(x, VIEW_H - h - 30, 86, h);
      g.fillStyle = accent;
      g.globalAlpha = alpha * 0.4;
      g.fillRect(x + 18, VIEW_H - h - 34, 8, 8);
      g.globalAlpha = alpha;
    }
    g.restore();
    void sky;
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
    const backdrop = areaBackdrop(view.areaId);
    if (backdrop) {
      g.drawImage(backdrop, 0, 0, VIEW_W, VIEW_H);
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
      g.drawImage(sprite, -16, -14);
      if (flash > 0) {
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha *= 0.7;
        g.drawImage(sprite, -16, -14);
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
      if (e.enraged && e.alive) {
        const ey = y - scale * 14 - 22;
        g.font = 'bold 7px monospace';
        g.textAlign = 'center';
        g.fillStyle = 'rgba(64,10,14,.88)';
        const ew = g.measureText('ENRAGED').width + 6;
        g.fillRect(x - ew / 2, ey, ew, 9);
        g.fillStyle = '#ff9a8a';
        g.fillText('ENRAGED', x, ey + 7);
      }
      if (e.status && e.alive) {
        g.font = 'bold 7px monospace';
        g.textAlign = 'center';
        g.fillStyle = 'rgba(8,13,26,.78)';
        const tw = g.measureText(e.status).width + 6;
        const pillY = y + scale * 14 + 2;
        g.fillRect(x - tw / 2, pillY, tw, 9);
        g.fillStyle = e.status.startsWith('BURN') ? '#ff9a4a' : e.status.startsWith('SHOCK') ? '#8fd8ff' : e.status.startsWith('STUN') ? '#ffe08a' : '#c8f0a0';
        g.fillText(e.status, x, pillY + 7);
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
    let defendCtx: HeroDefendCtx | null = null;
    if (!heroCtx) {
      if (view.phase === 'enemy' || (view.phase === 'defend' && view.cue)) {
        defendCtx = {
          result: 'none',
          button: view.phase === 'defend' ? view.cue!.button : view.attackButton,
          perfect: false,
          phase: 'ready',
          resolveProgress: 0,
          time,
          activeId: view.activeBro,
          hero: heroSlots[activeIdx],
          colors: BRO_BY_ID[view.activeBro].colors
        };
      } else if (view.phase === 'resolve' && view.defendResult !== 'none') {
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
      }
    }
    let heroPoses: { nib: HeroPose; tock: HeroPose };
    if (heroCtx) heroPoses = heroAttackPoses(heroCtx);
    else if (defendCtx) {
      const dp = heroDefendPose(defendCtx);
      heroPoses = view.activeBro === 'nib'
        ? { nib: dp, tock: { x: heroSlots[1].x, y: heroSlots[1].y, action: false } }
        : { nib: { x: heroSlots[0].x, y: heroSlots[0].y, action: false }, tock: dp };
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
      this.drawBro(g, def, x, y, time, action, false);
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
      const activePose = heroPoses[view.activeBro];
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
      const label = view.cue.label.length > 14 ? view.cue.label.slice(0, 13) + '…' : view.cue.label;
      const tw = g.measureText(label).width + 8;
      g.fillStyle = 'rgba(8,13,26,.78)';
      g.fillRect(bx - tw / 2, by - r - 15, tw, 11);
      g.fillStyle = color;
      g.fillText(label, bx, by - r - 6);
      g.restore();
    }

    if (actingIndex >= 0 && view.attackKind) {
      const eSlot = enemyScreen[Math.min(actingIndex, enemyScreen.length - 1)];
      const enemy = enemies[Math.min(actingIndex, enemies.length - 1)];
      const bob = Math.sin(time * 2 + actingIndex * 1.3) * 1.4;
      const hSlot = heroSlots[Math.min(activeIdx, heroSlots.length - 1)];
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
    else if (defendCtx) drawHeroDefend(g, defendCtx, heroPoses[view.activeBro]);

    this.drawEffects(g);
    if (view.phase === 'victory') this.drawVictoryOverlay(g, view, heroSlots, time);
    else if (view.phase === 'defeat') this.drawDefeatOverlay(g, time);
    g.restore();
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
    g.strokeText('VICTORY!', 0, 0);
    g.fillStyle = '#f4c542';
    g.fillText('VICTORY!', 0, 0);
    g.fillStyle = '#fff2b0';
    g.fillText('VICTORY!', -1, -1);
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
    g.strokeText('DEFEATED...', 0, 0);
    g.fillStyle = '#ff7a7a';
    g.fillText('DEFEATED...', 0, 0);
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
