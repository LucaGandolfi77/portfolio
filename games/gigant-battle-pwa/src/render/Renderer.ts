import type { StageDef } from '../data/stages';
import type { Assist } from '../entities/Assist';
import type { Fighter } from '../entities/Fighter';
import type { Projectile } from '../entities/Projectile';
import type { StageItem } from '../entities/StageItem';
import { FIGHTER_H, VIEW_H, VIEW_W } from '../game/constants';
import { assetLoader } from './AssetLoader';
import { spriteFactory } from './SpriteFactory';
import { StageRenderer } from './StageRenderer';

export interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number }
export interface RenderScene {
  stage: StageDef;
  fighters: Fighter[];
  assists: Assist[];
  projectiles: Projectile[];
  items?: StageItem[];
  time: number;
}

export class Renderer {
  readonly ctx: CanvasRenderingContext2D;
  readonly stageRenderer = new StageRenderer();
  particles: Particle[] = [];
  private shake = 0;
  private shakeX = 0;
  private shakeY = 0;
  private camZoom = 1.0;
  private camX = VIEW_W / 2;
  private camY = VIEW_H / 2;

  constructor(readonly canvas: HTMLCanvasElement) {
    // 2x HD backing resolution (960x540) for crisp Blender 3D sprites & stages
    canvas.width = VIEW_W * 2;
    canvas.height = VIEW_H * 2;
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.ctx.imageSmoothingEnabled = true;
    this.ctx.imageSmoothingQuality = 'high';
  }

  addShake(amount: number) { this.shake = Math.max(this.shake, amount); }

  burst(x: number, y: number, color: string, count = 8) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 35 + Math.random() * 105;
      this.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 45,
        life: 0.3 + Math.random() * 0.32, max: 0.62,
        color, size: 1.5 + Math.random() * 2.5
      });
    }
    if (this.particles.length > 220) this.particles.splice(0, this.particles.length - 220);
  }

  ringPuff(x: number, y: number, color = '#e6f7ff') {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      this.particles.push({
        x: x + Math.cos(a) * 6,
        y: y + Math.sin(a) * 2,
        vx: Math.cos(a) * 55,
        vy: Math.sin(a) * 14 - 10,
        life: 0.24, max: 0.24, color, size: 2.2
      });
    }
  }

  update(dt: number) {
    this.shake = Math.max(0, this.shake - dt * 22);
    this.shakeX = (Math.random() - 0.5) * this.shake;
    this.shakeY = (Math.random() - 0.5) * this.shake * 0.6;
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 220 * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  private updateCamera(fighters: Fighter[]) {
    if (fighters.length < 2) {
      this.camZoom += (1.0 - this.camZoom) * 0.1;
      this.camX += (VIEW_W / 2 - this.camX) * 0.1;
      this.camY += (VIEW_H / 2 - this.camY) * 0.1;
      return;
    }
    const [a, b] = fighters;
    const dist = Math.hypot(a.centerX - b.centerX, a.centerY - b.centerY);
    const targetZoom = Math.max(1.0, Math.min(1.14, 1.22 - dist / 650));
    const midX = (a.centerX + b.centerX) / 2;
    const midY = (a.centerY + b.centerY) / 2 - 10;
    const halfW = VIEW_W / (2 * targetZoom);
    const halfH = VIEW_H / (2 * targetZoom);
    const clampedX = Math.max(halfW, Math.min(VIEW_W - halfW, midX));
    const clampedY = Math.max(halfH, Math.min(VIEW_H - halfH, midY));
    this.camZoom += (targetZoom - this.camZoom) * 0.08;
    this.camX += (clampedX - this.camX) * 0.08;
    this.camY += (clampedY - this.camY) * 0.08;
  }

  render(scene: RenderScene) {
    const g = this.ctx;
    this.updateCamera(scene.fighters);

    g.save();
    g.scale(2, 2);
    g.clearRect(0, 0, VIEW_W, VIEW_H);

    // Dynamic Smash Camera transform
    g.translate(VIEW_W / 2 + this.shakeX, VIEW_H / 2 + this.shakeY);
    g.scale(this.camZoom, this.camZoom);
    g.translate(-this.camX, -this.camY);

    this.stageRenderer.draw(g, scene.stage, scene.time);

    // Final Smash dramatic backdrop dim
    const finalFighter = scene.fighters.find((f) => f.finalSmashTimer > 0);
    if (finalFighter) {
      g.fillStyle = 'rgba(8, 10, 22, 0.48)';
      g.fillRect(0, 0, VIEW_W, VIEW_H);
      g.strokeStyle = finalFighter.def.colors.accent;
      g.globalAlpha = 0.35;
      g.lineWidth = 2;
      for (let i = 0; i < 8; i++) {
        const y = ((i * 38 + scene.time * 420) % VIEW_H);
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(VIEW_W, y);
        g.stroke();
      }
      g.globalAlpha = 1;
    }

    if (scene.items) {
      for (const item of scene.items) this.drawItem(g, item, scene.time);
    }
    for (const a of scene.assists) this.drawAssist(g, a);
    for (const f of scene.fighters) this.drawFighter(g, f, scene.time);
    for (const p of scene.projectiles) this.drawProjectile(g, p);

    for (const p of this.particles) {
      g.globalAlpha = Math.max(0, p.life / p.max);
      g.fillStyle = p.color;
      g.beginPath();
      g.arc(p.x, p.y, p.size * 0.65, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    g.restore();
  }

  private drawItem(g: CanvasRenderingContext2D, item: StageItem, time: number) {
    const sprite = assetLoader.getItemSprite(item.kind);
    const bob = item.kind === 'smash_ball' ? 0 : Math.sin(time * 4 + item.x) * 2;
    const s = item.size + 8;

    // Smash Ball rainbow aura
    if (item.kind === 'smash_ball') {
      const pulse = 1 + Math.sin(time * 9) * 0.15;
      const grad = g.createRadialGradient(item.x, item.y, 2, item.x, item.y, s * 0.85 * pulse);
      grad.addColorStop(0, 'rgba(255, 240, 120, 0.85)');
      grad.addColorStop(0.5, 'rgba(95, 214, 232, 0.45)');
      grad.addColorStop(1, 'rgba(255, 90, 180, 0)');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(item.x, item.y, s * 0.85 * pulse, 0, Math.PI * 2);
      g.fill();
    } else if (item.kind === 'bomb' && item.age > 3.5) {
      // Bob-omb warning pulse
      g.fillStyle = `rgba(255, 60, 40, ${0.35 + Math.sin(time * 24) * 0.25})`;
      g.beginPath();
      g.arc(item.x, item.y, s * 0.7, 0, Math.PI * 2);
      g.fill();
    }

    if (sprite) {
      g.drawImage(sprite, item.x - s / 2, item.y - s / 2 + bob, s, s);
    } else {
      g.fillStyle = item.kind === 'smash_ball' ? '#ffd34a' : item.kind === 'bomb' ? '#222' : '#c78b4b';
      g.beginPath();
      g.arc(item.x, item.y + bob, item.size / 2, 0, Math.PI * 2);
      g.fill();
    }
  }

  private drawFighter(g: CanvasRenderingContext2D, f: Fighter, time: number) {
    g.fillStyle = 'rgba(0,0,0,.35)';
    g.beginPath();
    g.ellipse(f.centerX, Math.min(f.y + FIGHTER_H + 2, 240), 14, 3.5, 0, 0, Math.PI * 2);
    g.fill();

    // Final Smash Ready Aura
    if (f.hasFinalSmash && f.state !== 'ko') {
      const pulse = 1 + Math.sin(time * 12) * 0.14;
      const grad = g.createRadialGradient(f.centerX, f.centerY, 4, f.centerX, f.centerY, 26 * pulse);
      grad.addColorStop(0, 'rgba(255, 235, 110, 0.65)');
      grad.addColorStop(0.6, 'rgba(95, 214, 232, 0.35)');
      grad.addColorStop(1, 'rgba(255, 100, 200, 0)');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(f.centerX, f.centerY, 26 * pulse, 0, Math.PI * 2);
      g.fill();
    }

    let frame = 0;
    if (f.state === 'run') frame = Math.floor(f.walkPhase) % 4;
    else if (f.state === 'idle') frame = Math.floor(time * 3) % 2;
    else if (f.state === 'jump' || f.state === 'fall') frame = f.vy < 0 ? 0 : 1;
    else if (f.state === 'attack' && f.attack) frame = f.attackTime < f.attack.startup ? 0 : f.attackTime < f.attack.startup + f.attack.active ? 1 : 2;

    const sheet = assetLoader.getFighterSheet(f.def.id);
    g.save();
    g.globalAlpha = f.state === 'dodge' ? 0.45 : 1;

    if (sheet) {
      const { sx, sy, sw, sh } = assetLoader.poseCoords(f.state, frame);
      const drawW = 44;
      const drawH = 44;
      const cx = f.centerX;
      const cy = f.y + FIGHTER_H - 39;
      g.translate(cx, cy + drawH / 2);
      if (f.facing < 0) g.scale(-1, 1);
      g.drawImage(sheet, sx, sy, sw, sh, -drawW / 2, -drawH / 2, drawW, drawH);
      if (f.flash > 0) {
        g.globalCompositeOperation = 'source-atop';
        g.globalAlpha = Math.min(0.65, f.flash * 0.65);
        g.fillStyle = '#ffffff';
        g.fillRect(-drawW / 2, -drawH / 2, drawW, drawH);
      }
    } else {
      const sprite = spriteFactory.get(f.def, f.state, frame, f.facing);
      g.drawImage(sprite, Math.round(f.centerX - 15), Math.round(f.y + FIGHTER_H - 40), 30, 40);
      if (f.flash > 0) {
        g.globalAlpha = Math.min(0.65, f.flash * 0.6);
        g.fillStyle = '#ffffff';
        g.fillRect(Math.round(f.centerX - 15), Math.round(f.y + FIGHTER_H - 40), 30, 40);
      }
    }
    g.restore();

    // Brawl-style glowing Shield Bubble
    if (f.state === 'block' && f.shieldHp > 0) {
      const r = 13 + (f.shieldHp / 100) * 9;
      g.save();
      g.fillStyle = f.team === 'player' ? 'rgba(95, 214, 232, 0.25)' : 'rgba(239, 75, 93, 0.25)';
      g.strokeStyle = f.team === 'player' ? '#7fe4ff' : '#ff8a9b';
      g.lineWidth = 1.6;
      g.beginPath();
      g.arc(f.centerX, f.centerY - 2, r, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.restore();
    }

    if (f.assistCooldowns.some((c) => c > 0) && f.state !== 'ko') {
      g.fillStyle = f.team === 'player' ? '#5fd6e8' : '#ef4b5d';
      g.fillRect(Math.round(f.centerX - 10), Math.round(f.y - 8), 20, 2);
    }
  }

  private drawAssist(g: CanvasRenderingContext2D, a: Assist) {
    const sheet = assetLoader.getFighterSheet(a.def.id);
    g.save();
    g.globalAlpha = Math.min(1, (1.5 - a.timer) * 2);
    if (sheet) {
      const { sx, sy, sw, sh } = assetLoader.poseCoords('attack', a.timer > 0.24 ? 1 : 0);
      g.translate(a.x, a.y - 16);
      if (a.facing < 0) g.scale(-1, 1);
      g.drawImage(sheet, sx, sy, sw, sh, -20, -20, 40, 40);
    } else {
      const sprite = spriteFactory.get(a.def, 'attack', a.timer > 0.24 ? 1 : 0, a.facing);
      g.drawImage(sprite, Math.round(a.x - 12), Math.round(a.y - 32), 24, 32);
    }
    g.restore();
  }

  private drawProjectile(g: CanvasRenderingContext2D, p: Projectile) {
    const colors: Record<string, string> = {
      stretch: '#e8473f', slash: '#e8eef5', bolt: '#8fd8ff', fire: '#ff9a3a',
      pulse: '#ffb6e6', laser: '#7fe4ff', wave: '#c79fff', charge: '#ffe9a0',
      void: '#b8c8ff', quake: '#f6df9e', star: '#fff2a8', meteor: '#ffa63a', venom: '#8ce06a'
    };
    const c = colors[p.kind] ?? '#fff';
    g.save();
    g.fillStyle = c;
    g.shadowColor = c;
    g.shadowBlur = 8;
    g.beginPath();
    g.ellipse(p.x, p.y, p.rect.w * 0.7, p.rect.h * 0.65, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(p.x + p.vx * 0.008, p.y, Math.max(2, p.rect.h * 0.25), 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
}
