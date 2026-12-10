import { MAP_SIZE } from '../data/gameData';
import { SimulationEngine } from '../engine/SimulationEngine';
import { SceneRenderer } from '../render/SceneRenderer';

interface AttackPing {
  x: number;
  z: number;
  life: number;
}

/**
 * Interactive 2D Canvas Minimap:
 * - Renders terrain biomes, resources, 3-state Fog of War, player/AI units & buildings
 * - Draws isometric camera viewport trapezoid
 * - Displays flashing red attack pings
 * - Supports tap or drag to jump the camera instantly
 */
export class MinimapCanvas {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly size: number;
  private readonly terrainOffscreen: HTMLCanvasElement;
  private readonly pings: AttackPing[] = [];
  private isDragging = false;
  private readonly onJumpCamera: (wx: number, wz: number) => void;

  constructor(canvas: HTMLCanvasElement, onJumpCamera: (wx: number, wz: number) => void) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.size = canvas.width;
    this.onJumpCamera = onJumpCamera;

    this.terrainOffscreen = document.createElement('canvas');
    this.terrainOffscreen.width = MAP_SIZE;
    this.terrainOffscreen.height = MAP_SIZE;

    this.bindPointerEvents();
  }

  private bindPointerEvents(): void {
    const handlePointer = (e: PointerEvent) => {
      const rect = this.canvas.getBoundingClientRect();
      const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const nz = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      this.onJumpCamera(nx * MAP_SIZE, nz * MAP_SIZE);
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this.isDragging = true;
      this.canvas.setPointerCapture(e.pointerId);
      handlePointer(e);
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.isDragging) return;
      e.stopPropagation();
      handlePointer(e);
    });
    const endDrag = (e: PointerEvent) => {
      this.isDragging = false;
      if (this.canvas.hasPointerCapture(e.pointerId)) {
        this.canvas.releasePointerCapture(e.pointerId);
      }
    };
    this.canvas.addEventListener('pointerup', endDrag);
    this.canvas.addEventListener('pointercancel', endDrag);
  }

  public bakeTerrain(sim: SimulationEngine): void {
    const ctx = this.terrainOffscreen.getContext('2d')!;
    const img = ctx.createImageData(MAP_SIZE, MAP_SIZE);
    const data = img.data;

    for (let z = 0; z < MAP_SIZE; z++) {
      for (let x = 0; x < MAP_SIZE; x++) {
        const idx = z * MAP_SIZE + x;
        const b = sim.map.biomes[idx];
        let r = 88;
        let g = 128;
        let bl = 56;
        if (b === 1) {
          r = 76;
          g = 140;
          bl = 60;
        } else if (b === 2) {
          r = 138;
          g = 114;
          bl = 78;
        } else if (b === 3) {
          r = 126;
          g = 122;
          bl = 98;
        }
        const p = idx * 4;
        data[p] = r;
        data[p + 1] = g;
        data[p + 2] = bl;
        data[p + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  public addAttackPing(x: number, z: number): void {
    this.pings.push({ x, z, life: 4.0 });
  }

  public render(sim: SimulationEngine, renderer: SceneRenderer, dt: number): void {
    const ctx = this.ctx;
    const s = this.size;
    const scale = s / MAP_SIZE;

    // 1. Base terrain
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.terrainOffscreen, 0, 0, s, s);

    // 2. Resource nodes (only explored)
    for (let i = 0; i < sim.resources.length; i++) {
      const r = sim.resources[i];
      if (r.depleted || !sim.fog.isExplored(r.x, r.z)) continue;
      if (r.resourceType === 'wood') ctx.fillStyle = '#1b4d24';
      else if (r.resourceType === 'gold') ctx.fillStyle = '#fbbf24';
      else if (r.resourceType === 'stone') ctx.fillStyle = '#cbd5e1';
      else ctx.fillStyle = '#f43f5e';
      ctx.fillRect(r.tileX * scale, r.tileZ * scale, Math.max(2, scale), Math.max(2, scale));
    }

    // 3. Fog of War overlay
    const fogGrid = sim.fog.grid;
    for (let z = 0; z < MAP_SIZE; z++) {
      const row = z * MAP_SIZE;
      for (let x = 0; x < MAP_SIZE; x++) {
        const st = fogGrid[row + x];
        if (st === 0) {
          ctx.fillStyle = '#080a0e';
          ctx.fillRect(x * scale, z * scale, scale + 0.4, scale + 0.4);
        } else if (st === 1) {
          ctx.fillStyle = 'rgba(8, 12, 20, 0.52)';
          ctx.fillRect(x * scale, z * scale, scale + 0.4, scale + 0.4);
        }
      }
    }

    // 4. Buildings
    for (let i = 0; i < sim.buildings.length; i++) {
      const b = sim.buildings[i];
      if (b.hp <= 0) continue;
      if (b.team === 1 && !b.lastSeenByPlayer && !sim.fog.isVisible(b.x, b.z)) continue;
      ctx.fillStyle = b.team === 0 ? '#3b82f6' : '#ef4444';
      const bw = Math.max(3, b.footprint * scale);
      ctx.fillRect(b.tileX * scale, b.tileZ * scale, bw, bw);
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(b.tileX * scale, b.tileZ * scale, bw, bw);
    }

    // 5. Units
    for (let i = 0; i < sim.units.length; i++) {
      const u = sim.units[i];
      if (u.state === 'dead' || u.state === 'garrisoned') continue;
      if (u.team === 1 && !sim.fog.isVisible(u.x, u.z)) continue;
      ctx.fillStyle = u.team === 0 ? '#60a5fa' : '#f87171';
      ctx.fillRect(u.x * scale - 1.3, u.z * scale - 1.3, 2.8, 2.8);
    }

    // 6. Attack Pings
    for (let i = this.pings.length - 1; i >= 0; i--) {
      const p = this.pings[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.pings.splice(i, 1);
        continue;
      }
      const pulse = (4.0 - p.life) % 0.8;
      const radius = 3 + pulse * 14;
      ctx.strokeStyle = `rgba(239, 68, 68, ${Math.max(0, 1 - pulse * 1.15)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x * scale, p.z * scale, radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 7. Camera Viewport Trapezoid
    const corners = renderer.getViewportWorldCorners();
    if (corners.length === 4) {
      ctx.strokeStyle = 'rgba(250, 232, 165, 0.92)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(corners[0].x * scale, corners[0].z * scale);
      for (let i = 1; i < 4; i++) {
        ctx.lineTo(corners[i].x * scale, corners[i].z * scale);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }
}
