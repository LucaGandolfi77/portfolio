import { clamp } from '../core/math';
import { OWNER_COLORS, type Vec2 } from '../core/types';
import type { CameraRig } from '../render/CameraRig';
import type { World } from '../sim/World';

export interface MinimapSources {
  readonly world: World;
  readonly cameraRig: CameraRig;
  readonly selection: { units: Set<number>; buildings: Set<number> };
}

interface Ping {
  x: number;
  z: number;
  start: number;
  hostile: boolean;
}

const TERRAIN_COLORS = [0x6d7c42, 0x4f7038, 0x8a6e4a, 0x35607c, 0x6f8c8c, 0x5e5a52, 0x8f7f5e];

function hash(x: number, z: number, seed: number): number {
  let h = seed ^ Math.imul(x, 0x27d4eb2d) ^ Math.imul(z, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

/** 2D tactical minimap: cached terrain, live fog, units, buildings, camera frustum and pings. */
export class Minimap {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly sources: MinimapSources;
  private readonly baseCanvas = document.createElement('canvas');
  private readonly fogCanvas = document.createElement('canvas');
  private fogImage = new ImageData(1, 1);
  private baseSeed = -1;
  private lastWorld: World | null = null;
  private readonly pings: Ping[] = [];
  private pointerDown = false;

  constructor(canvas: HTMLCanvasElement, sources: MinimapSources) {
    this.canvas = canvas;
    this.sources = sources;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('2D canvas unavailable');
    this.ctx = context;
    this.canvas.width = 288;
    this.canvas.height = 288;
    this.bindInput();
  }

  addPing(x: number, z: number, hostile = true): void {
    this.pings.push({ x, z, start: performance.now() / 1000, hostile });
    if (this.pings.length > 8) this.pings.shift();
  }

  private bindInput(): void {
    const jump = (event: PointerEvent) => {
      // The map is turned by an eighth so that its top is the top of the screen.
      const rect = this.canvas.getBoundingClientRect();
      const side = this.canvas.offsetWidth;
      const dx = (event.clientX - rect.left - rect.width / 2) / side;
      const dy = (event.clientY - rect.top - rect.height / 2) / side;
      const tx = clamp((0.5 + (dx - dy) * Math.SQRT1_2) * this.sources.world.size, 0, this.sources.world.size - 1);
      const tz = clamp((0.5 + (dx + dy) * Math.SQRT1_2) * this.sources.world.size, 0, this.sources.world.size - 1);
      this.sources.cameraRig.focusTile(tx, tz, true);
    };
    this.canvas.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.pointerDown = true;
      this.canvas.setPointerCapture(event.pointerId);
      jump(event);
    });
    this.canvas.addEventListener('pointermove', (event) => {
      if (!this.pointerDown) return;
      event.preventDefault();
      event.stopPropagation();
      jump(event);
    });
    const up = (event: PointerEvent) => {
      this.pointerDown = false;
      try {
        this.canvas.releasePointerCapture(event.pointerId);
      } catch {
        // Pointer may already be released.
      }
    };
    this.canvas.addEventListener('pointerup', up);
    this.canvas.addEventListener('pointercancel', up);
    this.canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  private rebuildBase(world: World): void {
    if (this.baseSeed === world.seed && this.lastWorld === world) return;
    this.baseSeed = world.seed;
    this.lastWorld = world;
    const { size } = world;
    if (this.fogImage.width !== size) {
      this.baseCanvas.width = this.baseCanvas.height = this.fogCanvas.width = this.fogCanvas.height = size;
      this.fogImage = new ImageData(size, size);
    }
    const context = this.baseCanvas.getContext('2d');
    if (!context) return;
    const image = context.createImageData(size, size);
    for (let z = 0; z < size; z++) {
      for (let x = 0; x < size; x++) {
        const index = z * size + x;
        const terrain = world.map.terrain[index] ?? 0;
        const height = world.map.heights[index] ?? 0;
        const noise = hash(x, z, world.seed) * 0.12;
        const base = TERRAIN_COLORS[terrain] ?? TERRAIN_COLORS[0]!;
        const r = ((base >> 16) & 255) * (0.9 + noise + clamp(height, -1, 3) * 0.08);
        const g = ((base >> 8) & 255) * (0.9 + noise + clamp(height, -1, 3) * 0.08);
        const b = (base & 255) * (0.9 + noise + clamp(height, -1, 3) * 0.08);
        const pixel = index * 4;
        image.data[pixel] = clamp(r, 0, 255);
        image.data[pixel + 1] = clamp(g, 0, 255);
        image.data[pixel + 2] = clamp(b, 0, 255);
        image.data[pixel + 3] = 255;
      }
    }
    context.putImageData(image, 0, 0);
  }

  private tileToPixel(x: number, z: number, size: number): { x: number; y: number } {
    return { x: (x / this.sources.world.size) * size, y: (z / this.sources.world.size) * size };
  }

  render(now: number): void {
    const world = this.sources.world;
    const camera = this.sources.cameraRig;
    const selection = this.sources.selection;
    this.rebuildBase(world);
    const size = this.canvas.width;
    const ctx = this.ctx;
    ctx.save();
    ctx.clearRect(0, 0, size, size);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.baseCanvas, 0, 0, size, size);

    const scale = size / this.sources.world.size;

    // Resources give the minimap its "strategic read".
    for (const node of world.nodes.values()) {
      if (node.depleted) continue;
      if (node.resource === 'wood') {
        if (!world.isTileExplored(node.x, node.z)) continue;
        ctx.fillStyle = 'rgba(28, 55, 30, 0.56)';
        ctx.fillRect((node.x / this.sources.world.size) * size - 0.35, (node.z / this.sources.world.size) * size - 0.35, 0.9, 0.9);
        continue;
      }
      if (!world.isTileExplored(node.x, node.z)) continue;
      const color =
        node.resource === 'gold' ? '#ecc552' : node.resource === 'stone' ? '#b6b7ad' : '#d94f4f';
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc((node.x / this.sources.world.size) * size, (node.z / this.sources.world.size) * size, node.resource === 'food' ? 1.5 : 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Buildings.
    for (const building of world.buildings) {
      if (building.owner !== 0 && !world.isTileExplored(building.x, building.z)) continue;
      const p = this.tileToPixel(building.x, building.z, size);
      const w = Math.max(3, building.size * scale * 0.94);
      ctx.fillStyle = OWNER_COLORS[building.owner];
      ctx.globalAlpha = building.complete ? 1 : 0.65;
      ctx.fillRect(p.x - w / 2, p.y - w / 2, w, w);
      ctx.strokeStyle = 'rgba(0,0,0,0.65)';
      ctx.lineWidth = 1;
      ctx.strokeRect(p.x - w / 2, p.y - w / 2, w, w);
      if (selection.buildings.has(building.id)) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(p.x - w / 2 - 1.5, p.y - w / 2 - 1.5, w + 3, w + 3);
      }
      ctx.globalAlpha = 1;
    }

    // Units. Enemies only appear while actually visible.
    for (const unit of world.units) {
      if (unit.phase === 'dead' || unit.garrisonedIn) continue;
      if (unit.owner !== 0 && !world.isTileVisible(unit.x, unit.z)) continue;
      const p = this.tileToPixel(unit.x, unit.z, size);
      const selected = selection.units.has(unit.id);
      const radius = unit.kind === 'scout' || unit.kind === 'ram' ? 4.2 : 3.4;
      ctx.fillStyle = OWNER_COLORS[unit.owner];
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.fill();
      if (selected) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius + 1.6, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Fog: an actual alpha mask, one pixel a tile, softly scaled.
    const data = this.fogImage.data;
    for (let i = 0; i < world.fogState.length; i++) {
      const state = world.fogState[i] ?? 0;
      const pixel = i * 4;
      data[pixel] = 3;
      data[pixel + 1] = 7;
      data[pixel + 2] = 7;
      data[pixel + 3] = state === 2 ? 0 : state === 1 ? 106 : 234;
    }
    const fogCtx = this.fogCanvas.getContext('2d');
    if (fogCtx) {
      fogCtx.putImageData(this.fogImage, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(this.fogCanvas, 0, 0, size, size);
    }

    // The places in the middle are known from the start.
    for (const site of world.sites) {
      const p = this.tileToPixel(site.x, site.z, size);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 8.5, 0, Math.PI * 2);
      ctx.fillStyle = site.holder === -1 ? '#d9d2bd' : OWNER_COLORS[site.holder];
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#14211c';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.fillStyle = '#14211c';
      ctx.fill();
    }

    // Camera viewport trapezoid.
    const corners = camera.getViewportCorners();
    ctx.beginPath();
    corners.forEach((corner: Vec2, index: number) => {
      const p = this.tileToPixel(clamp(corner.x, 0, this.sources.world.size), clamp(corner.z, 0, this.sources.world.size), size);
      if (index === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.closePath();
    ctx.fillStyle = 'rgba(228, 245, 231, 0.08)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(245, 255, 248, 0.75)';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // Attack pings.
    const seconds = now / 1000;
    for (let i = this.pings.length - 1; i >= 0; i--) {
      const ping = this.pings[i]!;
      const age = seconds - ping.start;
      if (age > 2.4) {
        this.pings.splice(i, 1);
        continue;
      }
      const p = this.tileToPixel(ping.x, ping.z, size);
      const radius = 3 + age * 14;
      ctx.strokeStyle = ping.hostile ? `rgba(255, 83, 67, ${0.95 - age / 2.4})` : `rgba(255, 215, 100, ${0.9 - age / 2.4})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.stroke();
      if (age < 1) {
        ctx.fillStyle = ctx.strokeStyle;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}
