import type { FighterDef, SpecialKind } from '../data/fighters';
import type { AttackKind, FighterState } from '../game/types';
import { VIEW_H, VIEW_W } from '../game/constants';
import { assetLoader } from './AssetLoader';

export interface DamagePopup {
  x: number; y: number; vx: number; vy: number;
  text: string; color: string; scale: number; life: number; max: number;
}

export interface SlashArc {
  x: number; y: number; facing: number;
  kind: AttackKind; special: SpecialKind; color: string; accent: string;
  life: number; max: number;
}

export interface Afterimage {
  fighterId: string; x: number; y: number; facing: number;
  state: FighterState; frame: number; attackKind?: AttackKind; onGround: boolean;
  tint: string; life: number; max: number;
}

export interface BlastEffect {
  kind: 'pillar' | 'star_ko';
  x: number; y: number; angle: number; color: string;
  fighterId?: string;
  life: number; max: number;
}

export interface FinalSmashFX {
  special: SpecialKind;
  x: number; y: number; facing: number;
  color: string; accent: string;
  life: number; max: number;
}

export interface PortalFlash {
  x: number; y: number; color: string; life: number; max: number;
}

export const FINAL_SMASH_NAMES: Record<string, string> = {
  rubber: 'GOMU METEOR BARRAGE!',
  blade: 'THREE-BLADE TEMPEST!',
  storm: 'ZEUS THUNDERCLAP!',
  iron: 'DIABLE INFERNO KICK!',
  tiny: 'MONSTER GUARDIAN PULSE!',
  cyborg: 'RADICAL ORBITAL BEAM!',
  bone: 'SOUL SYMPHONY FINALE!',
  hunter: 'APEX PREDATOR RUSH!',
  specter: 'PHANTOM ECLIPSE SLASH!',
  desert: 'SOVEREIGN SANDSTORM!',
  guns: 'SIX-SHOT STARFALL!',
  giant: 'FORTRESS BREAKER METEOR!',
  moon: 'CELESTIAL LUNAR TIDE!',
  venom: 'VIPER ECLIPSE NOVA!',
  berserker: 'MAELSTROM TIDAL RAGE!',
  gold: 'GOLDEN FLEET ANNIHILATION!'
};

export class VFXSystem {
  popups: DamagePopup[] = [];
  slashes: SlashArc[] = [];
  afterimages: Afterimage[] = [];
  blasts: BlastEffect[] = [];
  finalSmashes: FinalSmashFX[] = [];
  portals: PortalFlash[] = [];
  criticalTimer = 0;
  criticalX = VIEW_W / 2;
  criticalY = VIEW_H / 2;
  criticalColor = '#ff3b5c';

  reset() {
    this.popups = [];
    this.slashes = [];
    this.afterimages = [];
    this.blasts = [];
    this.finalSmashes = [];
    this.portals = [];
    this.criticalTimer = 0;
  }

  addDamagePopup(x: number, y: number, amount: number, heavy: boolean, blocked = false) {
    this.popups.push({
      x: x + (Math.random() - 0.5) * 12,
      y: y - 14,
      vx: (Math.random() - 0.5) * 35,
      vy: heavy ? -95 : -65,
      text: blocked ? `${amount} GUARD` : `${amount}`,
      color: blocked ? '#7fe4ff' : heavy ? '#ffe066' : '#ffffff',
      scale: blocked ? 0.8 : heavy ? 1.45 : 1.0,
      life: 0.72,
      max: 0.72
    });
  }

  addTextPopup(x: number, y: number, text: string, color = '#ffe066') {
    this.popups.push({
      x, y: y - 18, vx: 0, vy: -52, text, color, scale: 1.25, life: 1.05, max: 1.05
    });
  }

  addSlash(x: number, y: number, facing: number, kind: AttackKind, def: FighterDef) {
    this.slashes.push({
      x, y, facing, kind, special: def.special,
      color: def.colors.accent, accent: def.colors.trim,
      life: kind === 'heavy' || kind === 'special' ? 0.24 : 0.15,
      max: kind === 'heavy' || kind === 'special' ? 0.24 : 0.15
    });
  }

  addAfterimage(fighterId: string, x: number, y: number, facing: number, state: FighterState, frame: number, tint: string, attackKind?: AttackKind, onGround = true) {
    this.afterimages.push({
      fighterId, x, y, facing, state, frame, attackKind, onGround, tint, life: 0.22, max: 0.22
    });
    if (this.afterimages.length > 28) this.afterimages.shift();
  }

  triggerCritical(x: number, y: number, color = '#ff3b5c', duration = 0.28) {
    this.criticalTimer = Math.max(this.criticalTimer, duration);
    this.criticalX = x;
    this.criticalY = y;
    this.criticalColor = color;
  }

  triggerKO(x: number, y: number, color: string, fighterId: string, starKO: boolean) {
    if (starKO) {
      this.blasts.push({ kind: 'star_ko', x, y, angle: 0, color, fighterId, life: 1.25, max: 1.25 });
    } else {
      const angle = (Math.random() - 0.5) * 0.45;
      this.blasts.push({ kind: 'pillar', x, y, angle, color, life: 0.85, max: 0.85 });
    }
    this.triggerCritical(x, y, color, 0.34);
  }

  triggerFinalSmash(def: FighterDef, x: number, y: number, facing: number) {
    this.finalSmashes.push({
      special: def.special, x, y, facing,
      color: def.colors.body, accent: def.colors.accent,
      life: 0.95, max: 0.95
    });
    this.triggerCritical(x + facing * 30, y, def.colors.accent, 0.30);
  }

  addPortal(x: number, y: number, color: string) {
    this.portals.push({ x, y, color, life: 0.42, max: 0.42 });
  }

  update(dt: number) {
    this.criticalTimer = Math.max(0, this.criticalTimer - dt);
    for (const p of this.popups) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 170 * dt;
      p.life -= dt;
    }
    this.popups = this.popups.filter((p) => p.life > 0);

    for (const s of this.slashes) s.life -= dt;
    this.slashes = this.slashes.filter((s) => s.life > 0);

    for (const a of this.afterimages) a.life -= dt;
    this.afterimages = this.afterimages.filter((a) => a.life > 0);

    for (const b of this.blasts) b.life -= dt;
    this.blasts = this.blasts.filter((b) => b.life > 0);

    for (const f of this.finalSmashes) f.life -= dt;
    this.finalSmashes = this.finalSmashes.filter((f) => f.life > 0);

    for (const pt of this.portals) pt.life -= dt;
    this.portals = this.portals.filter((pt) => pt.life > 0);
  }

  drawBack(g: CanvasRenderingContext2D) {
    // 1. Afterimages (Ghost Trails)
    for (const a of this.afterimages) {
      const sheet = assetLoader.getFighterSheet(a.fighterId);
      if (!sheet) continue;
      const alpha = (a.life / a.max) * 0.48;
      const { sx, sy, sw, sh } = assetLoader.poseCoords(a.state, a.frame, a.attackKind, a.onGround);
      g.save();
      g.globalAlpha = alpha;
      g.translate(a.x, a.y);
      if (a.facing < 0) g.scale(-1, 1);
      g.drawImage(sheet, sx, sy, sw, sh, -22, -22, 44, 44);
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = a.tint;
      g.fillRect(-22, -22, 44, 44);
      g.restore();
    }

    // 2. Assist Portal Beams
    for (const pt of this.portals) {
      const t = pt.life / pt.max;
      g.save();
      g.globalAlpha = t * 0.7;
      const w = 8 + (1 - t) * 26;
      const grad = g.createLinearGradient(pt.x - w / 2, 0, pt.x + w / 2, 0);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.5, pt.color);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grad;
      g.fillRect(pt.x - w / 2, 0, w, VIEW_H);
      g.restore();
    }
  }

  drawFront(g: CanvasRenderingContext2D, time: number) {
    // 1. Dynamic Slash Arcs & Attack Smears
    for (const s of this.slashes) {
      const t = s.life / s.max;
      const inv = 1 - t;
      g.save();
      g.translate(s.x, s.y);
      g.scale(s.facing, 1);
      g.globalAlpha = Math.min(1, t * 1.4);

      if (s.special === 'stretch') {
        // Elastic punch smear streak!
        const len = (s.kind === 'heavy' ? 42 : 28) * (0.6 + inv * 0.6);
        const grad = g.createLinearGradient(0, 0, len, 0);
        grad.addColorStop(0, 'rgba(232,71,63,0)');
        grad.addColorStop(0.7, '#ff6b5c');
        grad.addColorStop(1, '#fff2b0');
        g.strokeStyle = grad;
        g.lineWidth = s.kind === 'heavy' ? 9 : 5;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(4, 0);
        g.lineTo(len, s.kind === 'heavy' ? -8 : 0);
        g.stroke();
      } else if (s.special === 'bolt') {
        // Jagged lightning arc!
        g.strokeStyle = '#8fd8ff';
        g.lineWidth = 2.5;
        g.beginPath();
        g.moveTo(4, -8);
        g.lineTo(16, -2);
        g.lineTo(12, 4);
        g.lineTo(30, -4);
        g.lineTo(38, 6);
        g.stroke();
      } else {
        // Classic anime / Brawl crescent sword/fist slash!
        const rad = s.kind === 'heavy' ? 28 : s.kind === 'light3' ? 24 : 18;
        const startA = -1.2 + inv * 0.4;
        const endA = 1.0 + inv * 0.5;
        g.strokeStyle = s.color;
        g.lineWidth = (s.kind === 'heavy' ? 7 : 4.5) * t;
        g.lineCap = 'round';
        g.beginPath();
        g.arc(6, -2, rad, startA, endA);
        g.stroke();

        g.strokeStyle = '#ffffff';
        g.lineWidth = 2 * t;
        g.beginPath();
        g.arc(6, -2, rad - 2, startA + 0.1, endA - 0.1);
        g.stroke();

        if (s.special === 'slash') {
          // Triple-blade parallel arcs!
          g.strokeStyle = '#9fe8bd';
          g.lineWidth = 2.2 * t;
          g.beginPath();
          g.arc(9, -6, rad + 4, startA, endA);
          g.stroke();
        }
      }
      g.restore();
    }

    // 2. Archetype-Unique Final Smash Cinematic VFX
    for (const f of this.finalSmashes) {
      const t = f.life / f.max;
      const inv = 1 - t;
      g.save();
      if (f.special === 'laser') {
        // Full-screen orbital plasma beam!
        const beamH = (26 + Math.sin(time * 50) * 6) * Math.min(1, t * 2);
        const startX = f.facing > 0 ? f.x + 12 : 0;
        const beamW = f.facing > 0 ? VIEW_W - startX : f.x - 12;
        g.fillStyle = f.accent;
        g.globalAlpha = 0.55 * t;
        g.fillRect(startX, f.y - beamH * 0.8, beamW, beamH * 1.6);
        g.fillStyle = '#ffffff';
        g.globalAlpha = 0.9 * t;
        g.fillRect(startX, f.y - beamH * 0.35, beamW, beamH * 0.7);
      } else if (f.special === 'slash' || f.special === 'void') {
        // Screen-wide X-slash anime cuts!
        g.strokeStyle = '#ffffff';
        g.shadowColor = f.accent;
        g.shadowBlur = 12;
        g.lineWidth = 5 * t;
        for (let i = 0; i < 5; i++) {
          const y1 = 20 + i * 50;
          g.beginPath();
          g.moveTo(0, y1);
          g.lineTo(VIEW_W, VIEW_H - y1);
          g.stroke();
        }
      } else if (f.special === 'bolt') {
        // Sky thunderbolts striking down!
        g.strokeStyle = '#a8ecff';
        g.shadowColor = '#38e8ff';
        g.shadowBlur = 14;
        g.lineWidth = 6 * t;
        for (let i = 0; i < 3; i++) {
          const bx = 90 + i * 150;
          g.beginPath();
          g.moveTo(bx, 0);
          g.lineTo(bx - 16, 80);
          g.lineTo(bx + 18, 155);
          g.lineTo(bx - 8, 232);
          g.stroke();
        }
      } else if (f.special === 'meteor' || f.special === 'quake') {
        // Fiery meteor shower!
        for (let i = 0; i < 6; i++) {
          const mx = 60 + i * 74 + inv * 40;
          const my = -20 + inv * 270 - (i % 3) * 35;
          g.fillStyle = '#ff7b29';
          g.beginPath();
          g.arc(mx, my, 12 * t + 4, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = '#fff5b8';
          g.beginPath();
          g.arc(mx, my, 6 * t + 2, 0, Math.PI * 2);
          g.fill();
        }
      } else {
        // Expanding radial Smash shockwave nova!
        const rad = 20 + inv * 210;
        g.strokeStyle = f.accent;
        g.lineWidth = 10 * t;
        g.globalAlpha = t * 0.85;
        g.beginPath();
        g.arc(f.x, f.y, rad, 0, Math.PI * 2);
        g.stroke();
        g.strokeStyle = '#ffffff';
        g.lineWidth = 4 * t;
        g.beginPath();
        g.arc(f.x, f.y, rad * 0.75, 0, Math.PI * 2);
        g.stroke();
      }
      g.restore();
    }

    // 3. Blast Pillars & Star K.O.
    for (const b of this.blasts) {
      const t = b.life / b.max;
      const inv = 1 - t;
      g.save();
      if (b.kind === 'pillar') {
        g.translate(b.x, b.y);
        g.rotate(b.angle);
        const w = 52 * t;
        const grad = g.createLinearGradient(-w, 0, w, 0);
        grad.addColorStop(0, 'rgba(255,255,255,0)');
        grad.addColorStop(0.35, b.color);
        grad.addColorStop(0.5, '#ffffff');
        grad.addColorStop(0.65, b.color);
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        g.globalAlpha = Math.min(1, t * 1.4);
        g.fillStyle = grad;
        g.fillRect(-w, -VIEW_H, w * 2, VIEW_H * 2);
      } else if (b.kind === 'star_ko') {
        // Spinning fighter flying into the distant sky and popping in a twinkle star!
        if (inv < 0.72) {
          const p = inv / 0.72;
          const sx = b.x + (VIEW_W / 2 - b.x) * p * 0.4;
          const sy = b.y - p * 165;
          const scale = Math.max(0.08, 1 - p * 0.92);
          const sheet = b.fighterId ? assetLoader.getFighterSheet(b.fighterId) : null;
          g.translate(sx, sy);
          g.rotate(p * Math.PI * 6);
          g.scale(scale, scale);
          if (sheet) {
            const { sx: fx, sy: fy, sw, sh } = assetLoader.poseCoords('ko', 0);
            g.drawImage(sheet, fx, fy, sw, sh, -22, -22, 44, 44);
          }
        } else {
          // Classic Smash Brawl Star K.O. twinkle burst!
          const p = (inv - 0.72) / 0.28;
          const sx = b.x + (VIEW_W / 2 - b.x) * 0.4;
          const sy = b.y - 165;
          const r = Math.sin(p * Math.PI) * 26;
          g.translate(sx, sy);
          g.fillStyle = '#fff9c4';
          g.shadowColor = '#ffe066';
          g.shadowBlur = 14;
          g.beginPath();
          for (let i = 0; i < 8; i++) {
            const rad = i % 2 === 0 ? r : r * 0.28;
            const a = (i / 8) * Math.PI * 2;
            if (i === 0) g.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
            else g.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
          }
          g.closePath();
          g.fill();
        }
      }
      g.restore();
    }

    // 4. Critical Impact Manga Flash & Radial Speedlines
    if (this.criticalTimer > 0) {
      const t = Math.min(1, this.criticalTimer / 0.28);
      g.save();
      g.globalAlpha = t * 0.28;
      g.fillStyle = this.criticalColor;
      g.fillRect(0, 0, VIEW_W, VIEW_H);

      g.globalAlpha = t * 0.75;
      g.strokeStyle = '#ffffff';
      g.lineWidth = 2;
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2 + time * 2;
        g.beginPath();
        g.moveTo(this.criticalX + Math.cos(a) * 24, this.criticalY + Math.sin(a) * 24);
        g.lineTo(this.criticalX + Math.cos(a) * 190, this.criticalY + Math.sin(a) * 190);
        g.stroke();
      }
      g.restore();
    }

    // 5. Floating Damage Numbers & Status Callouts
    for (const p of this.popups) {
      const alpha = Math.min(1, (p.life / p.max) * 1.5);
      g.save();
      g.globalAlpha = alpha;
      g.font = `900 ${Math.round(11 * p.scale)}px -apple-system, BlinkMacSystemFont, sans-serif`;
      g.textAlign = 'center';
      g.lineWidth = 3;
      g.strokeStyle = '#090c18';
      g.strokeText(p.text, p.x, p.y);
      g.fillStyle = p.color;
      g.fillText(p.text, p.x, p.y);
      g.restore();
    }
  }
}
