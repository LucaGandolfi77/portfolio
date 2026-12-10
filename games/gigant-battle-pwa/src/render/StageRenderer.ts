import type { StageDef } from '../data/stages';
import { GROUND_Y, VIEW_H, VIEW_W } from '../game/constants';
import { assetLoader } from './AssetLoader';

function rand(seed: number) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export class StageRenderer {
  draw(g: CanvasRenderingContext2D, stage: StageDef, time: number, camOffsetX = 0) {
    const sky = assetLoader.getStageSky(stage.id);
    const mid = assetLoader.getStageMid(stage.id);
    const fallback = assetLoader.getStageBackdrop(stage.id);

    if (sky) {
      // Layer 0: Sky + Celestial Orb (slow parallax)
      const px0 = -camOffsetX * 0.12;
      g.drawImage(sky, px0 - 20, 0, VIEW_W + 40, VIEW_H);

      // Layer 1: 3D Midground islands/buildings/volcanoes (deeper parallax!)
      if (mid) {
        const px1 = -camOffsetX * 0.36;
        g.drawImage(mid, px1 - 36, 0, VIEW_W + 72, VIEW_H);
      }
    } else if (fallback) {
      g.drawImage(fallback, 0, 0, VIEW_W, VIEW_H);
    } else {
      const grad = g.createLinearGradient(0, 0, 0, VIEW_H);
      grad.addColorStop(0, stage.skyTop);
      grad.addColorStop(1, stage.skyBottom);
      g.fillStyle = grad;
      g.fillRect(0, 0, VIEW_W, VIEW_H);
      this.silhouettes(g, time * 5, stage.far, 0.55, 0.22);
      this.silhouettes(g, time * 12, stage.near, 0.85, 0.34);
    }

    // Biome atmospheric background effects (behind deck & fighters)
    this.drawBiomeAtmosphere(g, stage, time);

    // 3D-styled arena floor deck
    const floorGrad = g.createLinearGradient(0, GROUND_Y, 0, VIEW_H);
    floorGrad.addColorStop(0, stage.groundTop);
    floorGrad.addColorStop(0.18, stage.ground);
    floorGrad.addColorStop(1, '#0c101a');
    g.fillStyle = floorGrad;
    g.fillRect(0, GROUND_Y, VIEW_W, VIEW_H - GROUND_Y);

    // Glowing deck rim
    g.fillStyle = stage.accent;
    g.globalAlpha = 0.78;
    g.fillRect(0, GROUND_Y, VIEW_W, 2.5);
    g.globalAlpha = 1;

    // Deck panel seams
    g.fillStyle = 'rgba(0,0,0,0.24)';
    for (let x = 24; x < VIEW_W; x += 48) {
      g.fillRect(x, GROUND_Y + 3, 2, VIEW_H - GROUND_Y - 3);
    }

    // 3D Blender-rendered themed floating platforms!
    const platImg = assetLoader.getStagePlatform(stage.id);
    for (const p of stage.platforms) {
      g.fillStyle = 'rgba(0,0,0,0.32)';
      g.fillRect(p.x + 3, p.y + 4, p.w, p.h + 3);
      if (platImg) {
        g.drawImage(platImg, p.x - 4, p.y - 4, p.w + 8, p.h + 12);
      } else {
        const pGrad = g.createLinearGradient(p.x, p.y, p.x, p.y + p.h + 2);
        pGrad.addColorStop(0, stage.accent);
        pGrad.addColorStop(0.35, stage.platform);
        pGrad.addColorStop(1, '#1a2030');
        g.fillStyle = pGrad;
        g.fillRect(p.x, p.y, p.w, p.h + 1);
      }
    }
  }

  /** Foreground weather particles drawn in front of fighters for depth. */
  drawForegroundWeather(g: CanvasRenderingContext2D, stage: StageDef, time: number) {
    g.save();
    if (stage.kind === 'forge') {
      // Rising glowing lava embers
      for (let i = 0; i < 18; i++) {
        const x = (rand(i * 7.1) * VIEW_W + Math.sin(time * 2 + i) * 14 + VIEW_W) % VIEW_W;
        const y = VIEW_H - ((time * (26 + (i % 4) * 12) + i * 31) % (VIEW_H + 20));
        g.fillStyle = i % 2 === 0 ? '#ff9a3a' : '#ffe066';
        g.globalAlpha = 0.72;
        g.beginPath();
        g.arc(x, y, 1.3 + (i % 3) * 0.5, 0, Math.PI * 2);
        g.fill();
      }
    } else if (stage.kind === 'frozen') {
      // Diagonal snowfall
      g.fillStyle = '#e8f8ff';
      for (let i = 0; i < 24; i++) {
        const x = (rand(i * 11.3) * VIEW_W - time * (22 + (i % 3) * 8) + VIEW_W * 10) % VIEW_W;
        const y = (time * (34 + (i % 4) * 10) + i * 27) % VIEW_H;
        g.globalAlpha = 0.55 + (i % 3) * 0.14;
        g.beginPath();
        g.arc(x, y, 1.2 + (i % 2) * 0.8, 0, Math.PI * 2);
        g.fill();
      }
    } else if (stage.kind === 'ruins') {
      // Floating glowing arcane runes
      g.strokeStyle = stage.accent;
      g.lineWidth = 1;
      for (let i = 0; i < 8; i++) {
        const x = 40 + i * 58 + Math.sin(time + i) * 10;
        const y = 70 + ((i * 39) % 130) + Math.cos(time * 1.4 + i) * 8;
        g.globalAlpha = 0.35 + Math.sin(time * 3 + i) * 0.2;
        g.strokeRect(x - 3, y - 3, 6, 6);
      }
    } else if (stage.kind === 'market') {
      // Warm drifting paper lanterns
      for (let i = 0; i < 8; i++) {
        const x = (i * 68 + Math.sin(time * 0.9 + i) * 12 + VIEW_W) % VIEW_W;
        const y = VIEW_H - ((time * 12 + i * 42) % (VIEW_H + 10));
        g.fillStyle = '#ffd97d';
        g.globalAlpha = 0.55;
        g.fillRect(x - 2, y - 3, 4, 6);
      }
    } else if (stage.kind === 'sky') {
      // Fast wispy clouds crossing foreground
      g.fillStyle = 'rgba(255,255,255,0.10)';
      for (let i = 0; i < 4; i++) {
        const x = ((i * 145 + time * (16 + i * 4)) % (VIEW_W + 160)) - 80;
        const y = 26 + i * 28;
        g.beginPath();
        g.ellipse(x, y, 48, 7, 0, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.restore();
  }

  private drawBiomeAtmosphere(g: CanvasRenderingContext2D, stage: StageDef, time: number) {
    g.save();
    if (stage.kind === 'prison') {
      // Sweeping green-tinted prison searchlights!
      const angle = Math.sin(time * 0.7) * 0.45;
      g.translate(VIEW_W * 0.5, 0);
      g.rotate(angle);
      const grad = g.createLinearGradient(0, 0, 0, VIEW_H);
      grad.addColorStop(0, 'rgba(107, 242, 168, 0.22)');
      grad.addColorStop(1, 'rgba(107, 242, 168, 0)');
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(-10, 0);
      g.lineTo(10, 0);
      g.lineTo(75, VIEW_H);
      g.lineTo(-75, VIEW_H);
      g.closePath();
      g.fill();
    } else if (stage.kind === 'shore') {
      // Soaring distant seagulls + water glints
      g.strokeStyle = 'rgba(255, 245, 220, 0.55)';
      g.lineWidth = 1.2;
      for (let i = 0; i < 4; i++) {
        const gx = ((time * (14 + i * 3) + i * 115) % (VIEW_W + 60)) - 30;
        const gy = 38 + i * 16 + Math.sin(time * 3 + i) * 4;
        const flap = Math.sin(time * 7 + i * 2) * 3;
        g.beginPath();
        g.moveTo(gx - 5, gy + flap);
        g.lineTo(gx, gy);
        g.lineTo(gx + 5, gy + flap);
        g.stroke();
      }
    } else if (stage.kind === 'forge') {
      // Pulsing lava glow from below
      const glow = 0.16 + Math.sin(time * 3.5) * 0.06;
      const grad = g.createLinearGradient(0, GROUND_Y - 70, 0, GROUND_Y);
      grad.addColorStop(0, 'rgba(255, 90, 20, 0)');
      grad.addColorStop(1, `rgba(255, 90, 20, ${glow})`);
      g.fillStyle = grad;
      g.fillRect(0, GROUND_Y - 70, VIEW_W, 70);
    } else if (stage.kind === 'sky') {
      // Occasional distant lightning flash
      const pulse = Math.sin(time * 1.9);
      if (pulse > 0.985) {
        g.fillStyle = 'rgba(220, 240, 255, 0.22)';
        g.fillRect(0, 0, VIEW_W, VIEW_H);
      }
    }
    g.restore();
  }

  private silhouettes(g: CanvasRenderingContext2D, offset: number, color: string, baseY: number, alpha: number) {
    g.save();
    g.globalAlpha = alpha;
    g.fillStyle = color;
    const shift = -offset % 80;
    for (let i = -1; i < 8; i++) {
      const x = i * 80 + shift;
      const h = 24 + rand(i + baseY * 10) * 52;
      g.fillRect(x, GROUND_Y - h, 40, h);
    }
    g.restore();
  }
}
