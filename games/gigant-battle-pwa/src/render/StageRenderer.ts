import type { StageDef } from '../data/stages';
import { GROUND_Y, VIEW_H, VIEW_W } from '../game/constants';
import { assetLoader } from './AssetLoader';

function rand(seed: number) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export class StageRenderer {
  draw(g: CanvasRenderingContext2D, stage: StageDef, time: number) {
    const backdrop = assetLoader.getStageBackdrop(stage.id);
    if (backdrop) {
      g.drawImage(backdrop, 0, 0, VIEW_W, VIEW_H);
      // Subtle atmospheric vignette & drifting mist
      g.fillStyle = 'rgba(255,255,255,0.05)';
      for (let i = 0; i < 4; i++) {
        const x = ((i * 150 + time * (4 + i * 1.5)) % (VIEW_W + 140)) - 70;
        const y = 34 + i * 24;
        g.beginPath();
        g.ellipse(x, y, 36, 5, 0, 0, Math.PI * 2);
        g.fill();
      }
    } else {
      const sky = g.createLinearGradient(0, 0, 0, VIEW_H);
      sky.addColorStop(0, stage.skyTop);
      sky.addColorStop(1, stage.skyBottom);
      g.fillStyle = sky;
      g.fillRect(0, 0, VIEW_W, VIEW_H);
      this.silhouettes(g, time * 5, stage.far, 0.55, 0.22);
      this.silhouettes(g, time * 12, stage.near, 0.85, 0.34);
    }

    // 3D-styled arena floor deck
    const floorGrad = g.createLinearGradient(0, GROUND_Y, 0, VIEW_H);
    floorGrad.addColorStop(0, stage.groundTop);
    floorGrad.addColorStop(0.18, stage.ground);
    floorGrad.addColorStop(1, '#0c101a');
    g.fillStyle = floorGrad;
    g.fillRect(0, GROUND_Y, VIEW_W, VIEW_H - GROUND_Y);

    // Glowing deck rim
    g.fillStyle = stage.accent;
    g.globalAlpha = 0.72;
    g.fillRect(0, GROUND_Y, VIEW_W, 2);
    g.globalAlpha = 1;

    // Deck panel seams
    g.fillStyle = 'rgba(0,0,0,0.22)';
    for (let x = 24; x < VIEW_W; x += 48) {
      g.fillRect(x, GROUND_Y + 3, 2, VIEW_H - GROUND_Y - 3);
    }

    // Smash-style beveled floating platforms
    for (const p of stage.platforms) {
      g.fillStyle = 'rgba(0,0,0,0.34)';
      g.fillRect(p.x + 2, p.y + 3, p.w, p.h + 3);

      const pGrad = g.createLinearGradient(p.x, p.y, p.x, p.y + p.h + 2);
      pGrad.addColorStop(0, stage.accent);
      pGrad.addColorStop(0.35, stage.platform);
      pGrad.addColorStop(1, '#1a2030');
      g.fillStyle = pGrad;
      g.fillRect(p.x, p.y, p.w, p.h + 1);

      // End-cap lights
      g.fillStyle = stage.accent;
      g.fillRect(p.x, p.y, 4, p.h + 1);
      g.fillRect(p.x + p.w - 4, p.y, 4, p.h + 1);
    }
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
