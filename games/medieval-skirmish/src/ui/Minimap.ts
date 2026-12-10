import type { ISimulation } from '../core/api';
import type { GameRenderer } from '../render/GameRenderer';
import { AI, PLAYER } from '../core/types';
import type { Quality, Vec2 } from '../core/types';
import { MAP_SIZE } from '../core/constants';

/* -------------------------------------------------------------------------- */
/* Small structural adapters. The renderer is owned by another module, so we   */
/* talk to it through a deliberately forgiving surface instead of hardcoding    */
/* exact method signatures.                                                     */
/* -------------------------------------------------------------------------- */

export interface CameraRigView {
  viewCorners?: (...args: number[]) => unknown;
  pan?: (...args: number[]) => void;
  panBy?: (...args: number[]) => void;
  panScreen?: (...args: number[]) => void;
  panPixels?: (...args: number[]) => void;
  zoom?: (...args: number[]) => void;
  zoomAt?: (...args: number[]) => void;
  screenToWorld?: (...args: number[]) => unknown;
  screenToGround?: (...args: number[]) => unknown;
  unproject?: (...args: number[]) => unknown;
  worldToScreen?: (...args: number[]) => unknown;
  project?: (...args: number[]) => unknown;
  projectToScreen?: (...args: number[]) => unknown;
  jumpTo?: (...args: number[]) => void;
  focus?: (...args: number[]) => void;
  centerOn?: (...args: number[]) => void;
  moveTo?: (...args: number[]) => void;
  target?: { x: number; z: number };
}

export interface RendererView {
  cameraRig?: CameraRigView;
  pick?: (...args: number[]) => unknown;
  setQuality?: (q: Quality) => void;
}

export function rendererView(renderer: GameRenderer): RendererView {
  return renderer as unknown as RendererView;
}

export function getRig(renderer: GameRenderer): CameraRigView {
  return rendererView(renderer).cameraRig ?? {};
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function finite(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

function toScreenPoint(value: unknown): { x: number; y: number } | null {
  if (Array.isArray(value)) {
    const x = finite(value[0]);
    const y = finite(value[1]);
    return x !== null && y !== null ? { x, y } : null;
  }
  if (value && typeof value === 'object') {
    const o = value as Record<string, unknown>;
    const x = finite(o.x);
    const y = finite(o.y);
    if (x !== null && y !== null) return { x, y };
  }
  return null;
}

function toPoint(value: unknown): Vec2 | null {
  if (Array.isArray(value)) {
    const x = finite(value[0]);
    const z = finite(value[1]);
    return x !== null && z !== null ? { x, z } : null;
  }
  if (value && typeof value === 'object') {
    const o = value as Record<string, unknown>;
    const x = finite(o.x) ?? finite(o.worldX);
    const z = finite(o.z) ?? finite(o.worldZ) ?? finite(o.y);
    if (x !== null && z !== null) return { x, z };
  }
  return null;
}

/** Four world-space corners in top-left, top-right, bottom-right, bottom-left order. */
export function viewCornersOf(renderer: GameRenderer): Vec2[] | null {
  const rig = getRig(renderer);
  let raw: unknown;
  try {
    raw = typeof rig.viewCorners === 'function' ? rig.viewCorners() : null;
  } catch {
    raw = null;
  }
  if (Array.isArray(raw)) {
    if (raw.length >= 8 && finite(raw[0]) !== null) {
      const out: Vec2[] = [];
      for (let i = 0; i + 1 < raw.length && out.length < 4; i += 2) {
        const p = toPoint([raw[i], raw[i + 1]]);
        if (p) out.push(p);
      }
      if (out.length === 4) return out;
    }
    const pts = raw.map(toPoint).filter((p): p is Vec2 => p !== null);
    if (pts.length >= 4) return pts.slice(0, 4);
  }
  if (raw && typeof raw === 'object') {
    const o = raw as Record<string, unknown>;
    const sets = [
      ['topLeft', 'topRight', 'bottomRight', 'bottomLeft'],
      ['tl', 'tr', 'br', 'bl'],
      ['nearLeft', 'nearRight', 'farRight', 'farLeft'],
      ['nw', 'ne', 'se', 'sw'],
    ];
    for (const keys of sets) {
      const pts = keys.map((k) => toPoint(o[k]));
      if (pts.every((p): p is Vec2 => p !== null)) return pts as Vec2[];
    }
  }
  return null;
}

function bilinear(corners: Vec2[], u: number, v: number): Vec2 {
  const c = corners;
  const topX = c[0].x + (c[1].x - c[0].x) * u;
  const topZ = c[0].z + (c[1].z - c[0].z) * u;
  const botX = c[3].x + (c[2].x - c[3].x) * u;
  const botZ = c[3].z + (c[2].z - c[3].z) * u;
  return { x: topX + (botX - topX) * v, z: topZ + (botZ - topZ) * v };
}

function inverseBilinear(corners: Vec2[], point: Vec2): { u: number; v: number } {
  let u = 0.5;
  let v = 0.5;
  const eps = 1e-3;
  for (let i = 0; i < 14; i++) {
    const p = bilinear(corners, u, v);
    const pu = bilinear(corners, Math.min(1, u + eps), v);
    const pv = bilinear(corners, u, Math.min(1, v + eps));
    const a = (pu.x - p.x) / eps;
    const b = (pv.x - p.x) / eps;
    const c = (pu.z - p.z) / eps;
    const d = (pv.z - p.z) / eps;
    const det = a * d - b * c;
    if (Math.abs(det) < 1e-9) break;
    const ex = point.x - p.x;
    const ez = point.z - p.z;
    u = clamp01(u - (ex * d - b * ez) / det);
    v = clamp01(v - (a * ez - ex * c) / det);
  }
  return { u, v };
}

/** Client-space pointer -> authoritative world tile coordinates. */
export function screenToWorld(
  renderer: GameRenderer,
  canvas: HTMLCanvasElement,
  clientX: number,
  clientY: number,
): Vec2 {
  const rect = canvas.getBoundingClientRect();
  const u = clamp01((clientX - rect.left) / Math.max(1, rect.width));
  const v = clamp01((clientY - rect.top) / Math.max(1, rect.height));
  const rig = getRig(renderer);
  const fns = [rig.screenToWorld, rig.screenToGround, rig.unproject];
  for (const fn of fns) {
    if (typeof fn !== 'function') continue;
    for (const args of [
      [clientX, clientY],
      [u * rect.width, v * rect.height],
    ]) {
      try {
        const p = toPoint(fn(...args));
        if (p) return p;
      } catch {
        // try the next convention
      }
    }
  }
  const corners = viewCornersOf(renderer);
  if (corners) return bilinear(corners, u, v);
  return { x: u * MAP_SIZE, z: v * MAP_SIZE };
}

/** World point -> client-space screen coordinates (for marquee hit testing). */
export function worldToScreen(
  renderer: GameRenderer,
  canvas: HTMLCanvasElement,
  x: number,
  z: number,
): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  const rig = getRig(renderer);
  const fns = [rig.worldToScreen, rig.project, rig.projectToScreen];
  for (const fn of fns) {
    if (typeof fn !== 'function') continue;
    for (const args of [
      [x, z],
      [x, 0, z],
    ]) {
      try {
        const p = toScreenPoint(fn(...args));
        if (p) {
          // A projected renderer may return NDC-ish numbers; treat small values
          // as client pixels only when they fall inside the canvas rect.
          if (p.x >= rect.left - 1 && p.x <= rect.right + 1 && p.y >= rect.top - 1 && p.y <= rect.bottom + 1) {
            return { x: p.x, y: p.y };
          }
          if (p.x >= -1.01 && p.x <= 1.01 && p.y >= -1.01 && p.y <= 1.01) {
            return {
              x: rect.left + ((p.x + 1) / 2) * rect.width,
              y: rect.top + ((1 - p.y) / 2) * rect.height,
            };
          }
          return { x: p.x, y: p.y };
        }
      } catch {
        // try the next convention
      }
    }
  }
  const corners = viewCornersOf(renderer);
  if (corners) {
    const uv = inverseBilinear(corners, { x, z });
    return { x: rect.left + uv.u * rect.width, y: rect.top + uv.v * rect.height };
  }
  return { x: rect.left + (x / MAP_SIZE) * rect.width, y: rect.top + (z / MAP_SIZE) * rect.height };
}

/** Drag delta in screen pixels. The rig owns inertia and clamping. */
export function panCamera(renderer: GameRenderer, dx: number, dy: number): void {
  const rig = getRig(renderer);
  for (const fn of [rig.pan, rig.panBy, rig.panScreen, rig.panPixels]) {
    if (typeof fn === 'function') {
      try {
        fn(dx, dy);
        return;
      } catch {
        // try the next convention
      }
    }
  }
}

export function zoomCamera(renderer: GameRenderer, factor: number, midX: number, midY: number): void {
  const rig = getRig(renderer);
  if (typeof rig.zoom === 'function') {
    try {
      rig.zoom(factor, midX, midY);
      return;
    } catch {
      // fall through
    }
  }
  if (typeof rig.zoomAt === 'function') {
    try {
      rig.zoomAt(factor, midX, midY);
    } catch {
      // nothing else to try
    }
  }
}

/** Teleport-ish focus used by idle-villager cycling and minimap jumps. */
export function focusCamera(renderer: GameRenderer, x: number, z: number): void {
  const rig = getRig(renderer);
  for (const fn of [rig.jumpTo, rig.focus, rig.centerOn, rig.moveTo]) {
    if (typeof fn === 'function') {
      try {
        fn(x, z);
        return;
      } catch {
        // try next
      }
    }
  }
  if (rig.target) {
    rig.target.x = x;
    rig.target.z = z;
    return;
  }
  const canvas = document.getElementById('game-canvas');
  if (!(canvas instanceof HTMLCanvasElement)) return;
  const rect = canvas.getBoundingClientRect();
  const here = worldToScreen(renderer, canvas, x, z);
  panCamera(
    renderer,
    rect.left + rect.width / 2 - here.x,
    rect.top + rect.height / 2 - here.y,
  );
}

/** Ask the renderer to pick an entity id under a client-space pointer. */
export function pickEntity(
  renderer: GameRenderer,
  canvas: HTMLCanvasElement,
  clientX: number,
  clientY: number,
): number | null {
  const pick = rendererView(renderer).pick;
  if (typeof pick !== 'function') return null;
  const rect = canvas.getBoundingClientRect();
  const candidates: Array<[number, number]> = [
    [clientX, clientY],
    [clientX - rect.left, clientY - rect.top],
    [((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1, 1 - ((clientY - rect.top) / Math.max(1, rect.height)) * 2],
  ];
  for (const args of candidates) {
    try {
      const raw = pick(...args);
      if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0) return Math.floor(raw);
      if (raw && typeof raw === 'object' && 'id' in raw) {
        const candidate = finite((raw as { id?: unknown }).id ?? null);
        if (candidate !== null && candidate >= 0) return Math.floor(candidate);
      }
    } catch {
      // try next convention
    }
  }
  return null;
}

/* -------------------------------------------------------------------------- */
/* Minimap                                                                     */
/* -------------------------------------------------------------------------- */

const TERRAIN_RGB: ReadonlyArray<readonly [number, number, number]> = [
  [88, 122, 64],
  [58, 90, 50],
  [126, 104, 70],
  [48, 88, 116],
];

interface Ping {
  x: number;
  z: number;
  t: number;
  team: number;
}

export class Minimap {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly sim: ISimulation;
  private readonly renderer: GameRenderer;
  private readonly onJump: (x: number, z: number) => void;
  private readonly dpr: number;
  private size = 192;
  private terrainCanvas: HTMLCanvasElement | null = null;
  private terrainCtx: CanvasRenderingContext2D | null = null;
  private pings: Ping[] = [];
  private dragging = false;
  private disposed = false;
  private readonly unsubPing: () => void;

  constructor(
    canvas: HTMLCanvasElement,
    sim: ISimulation,
    renderer: GameRenderer,
    onJump: (x: number, z: number) => void,
  ) {
    this.canvas = canvas;
    this.sim = sim;
    this.renderer = renderer;
    this.onJump = onJump;
    this.ctx = canvas.getContext('2d');
    this.dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    this.canvas.style.touchAction = 'none';
    this.ensureSize();

    this.unsubPing = sim.on('ping', (p) => {
      this.pings.push({ x: p.x, z: p.z, t: performance.now(), team: p.team });
      if (this.pings.length > 12) this.pings.shift();
    });

    canvas.addEventListener('pointerdown', this.handleDown);
    canvas.addEventListener('pointermove', this.handleMove);
    canvas.addEventListener('pointerup', this.handleUp);
    canvas.addEventListener('pointercancel', this.handleUp);
    canvas.addEventListener('contextmenu', this.preventDefault);
  }

  draw(): void {
    if (this.disposed || !this.ctx) return;
    this.ensureSize();
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const grid = this.sim.grid;
    const n = Math.max(1, grid.size);

    this.paintTerrain(n);
    if (this.terrainCanvas) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.terrainCanvas, 0, 0, n, n, 0, 0, w, h);
    }

    const sx = w / n;
    const sz = h / n;
    const tile = (x: number, z: number): number => {
      const tx = Math.max(0, Math.min(n - 1, Math.floor(x)));
      const tz = Math.max(0, Math.min(n - 1, Math.floor(z)));
      return tz * n + tx;
    };
    const isKnown = (x: number, z: number): boolean => {
      const i = tile(x, z);
      return this.sim.visible[i] === 2 || this.sim.explored[i] !== 0;
    };
    const dot = (x: number, z: number, r: number, color: string): void => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x * sx, z * sz, r, 0, Math.PI * 2);
      ctx.fill();
    };
    const box = (x: number, z: number, size: number, color: string): void => {
      ctx.fillStyle = color;
      ctx.fillRect((x - size / 2) * sx, (z - size / 2) * sz, size * sx, size * sz);
    };

    // Resource nodes (only once explored).
    for (const node of this.sim.nodes()) {
      if (!isKnown(node.x, node.z)) continue;
      const color =
        node.resource === 'gold'
          ? '#e8c558'
          : node.resource === 'stone'
            ? '#c9c5b5'
            : node.resource === 'food'
              ? '#d8685b'
              : '#3f7a3a';
      dot(node.x, node.z, 1.6 * this.dpr, color);
    }

    // Buildings.
    for (const b of this.sim.buildings()) {
      if (!isKnown(b.x, b.z)) continue;
      const friendly = b.team === PLAYER;
      box(b.x, b.z, 1.4, friendly ? '#4f9be8' : b.team === AI ? '#e05b4f' : '#a8a598');
    }

    // Units - blue dots for the player, red for the AI.
    for (const u of this.sim.units()) {
      if (!this.sim.isVisible(u.x, u.z, PLAYER) && u.team !== PLAYER) continue;
      dot(u.x, u.z, 2 * this.dpr, u.team === PLAYER ? '#69b6ff' : u.team === AI ? '#ff6b5e' : '#c4c0b2');
    }

    // Camera frustum.
    const corners = viewCornersOf(this.renderer);
    if (corners && corners.length === 4) {
      ctx.beginPath();
      ctx.moveTo(corners[0].x * sx, corners[0].z * sz);
      for (let i = 1; i < 4; i++) ctx.lineTo(corners[i].x * sx, corners[i].z * sz);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(235,244,255,0.82)';
      ctx.lineWidth = 1.4 * this.dpr;
      ctx.stroke();
    }

    // Expanding, flashing pings.
    const now = performance.now();
    this.pings = this.pings.filter((p) => now - p.t < 1200);
    for (const ping of this.pings) {
      const t = (now - ping.t) / 1200;
      const radius = (4 + t * 20) * this.dpr;
      ctx.beginPath();
      ctx.arc(ping.x * sx, ping.z * sz, radius, 0, Math.PI * 2);
      ctx.strokeStyle = ping.team === AI ? `rgba(255,90,78,${1 - t})` : `rgba(120,200,255,${1 - t})`;
      ctx.lineWidth = 2 * this.dpr;
      ctx.stroke();
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.canvas.removeEventListener('pointerdown', this.handleDown);
    this.canvas.removeEventListener('pointermove', this.handleMove);
    this.canvas.removeEventListener('pointerup', this.handleUp);
    this.canvas.removeEventListener('pointercancel', this.handleUp);
    this.canvas.removeEventListener('contextmenu', this.preventDefault);
    this.unsubPing();
    this.pings.length = 0;
  }

  private ensureSize(): void {
    const css = Math.max(64, this.canvas.clientWidth || 192);
    const target = Math.round(css * this.dpr);
    if (this.canvas.width === target && this.canvas.height === target) return;
    this.size = css;
    this.canvas.width = target;
    this.canvas.height = target;
  }

  private paintTerrain(n: number): void {
    if (!this.terrainCanvas || this.terrainCanvas.width !== n) {
      this.terrainCanvas = document.createElement('canvas');
      this.terrainCanvas.width = n;
      this.terrainCanvas.height = n;
      this.terrainCtx = this.terrainCanvas.getContext('2d');
    }
    const tctx = this.terrainCtx;
    if (!tctx) return;
    const img = tctx.createImageData(n, n);
    const pixels = img.data;
    const grid = this.sim.grid;
    for (let z = 0; z < n; z++) {
      for (let x = 0; x < n; x++) {
        const i = z * n + x;
        const level = this.sim.visible[i] === 2 ? 2 : this.sim.explored[i] !== 0 ? 1 : 0;
        const base = TERRAIN_RGB[grid.terrain[i] < TERRAIN_RGB.length ? grid.terrain[i] : 0];
        const o = i * 4;
        if (level === 0) {
          pixels[o] = 7;
          pixels[o + 1] = 10;
          pixels[o + 2] = 9;
        } else {
          const scale = level === 1 ? 0.45 : 1;
          pixels[o] = base[0] * scale;
          pixels[o + 1] = base[1] * scale;
          pixels[o + 2] = base[2] * scale;
        }
        pixels[o + 3] = 255;
      }
    }
    tctx.putImageData(img, 0, 0);
  }

  private jumpFromEvent(e: PointerEvent): void {
    const rect = this.canvas.getBoundingClientRect();
    const n = Math.max(1, this.sim.grid.size);
    const x = clamp01((e.clientX - rect.left) / Math.max(1, rect.width)) * n;
    const z = clamp01((e.clientY - rect.top) / Math.max(1, rect.height)) * n;
    this.onJump(x, z);
  }

  private readonly handleDown = (e: PointerEvent): void => {
    if (this.disposed) return;
    e.preventDefault();
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    this.dragging = true;
    this.jumpFromEvent(e);
  };

  private readonly handleMove = (e: PointerEvent): void => {
    if (!this.dragging || this.disposed) return;
    e.preventDefault();
    this.jumpFromEvent(e);
  };

  private readonly handleUp = (e: PointerEvent): void => {
    e.preventDefault();
    this.dragging = false;
  };

  private readonly preventDefault = (e: Event): void => {
    e.preventDefault();
  };
}
