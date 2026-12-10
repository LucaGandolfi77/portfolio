import type { ISimulation } from '../core/api';
import type { GameRenderer } from '../render/GameRenderer';
import { PLAYER } from '../core/types';
import type { Command, Vec2 } from '../core/types';
import { panCamera, pickEntity, screenToWorld, worldToScreen, zoomCamera } from './Minimap';
import { setHudActionHandler } from './HUD';
import type { HudActionHandler } from './HUD';

export interface TouchCallbacks {
  onSelection(ids: number[]): void;
  onCommand(command: Command): void;
  onToggleMarquee(active: boolean): void;
  onAttackMoveToggle(active: boolean): void;
  onMinimapJump(x: number, z: number): void;
  onIdleVillager(): void;
  onSelectMilitary(): void;
  onPause(): void;
  onToggleBuild(tab: string): void;
}

interface TouchPoint {
  x: number;
  y: number;
  startX: number;
  startY: number;
  time: number;
  moved: boolean;
}

interface PinchState {
  dist: number;
  midX: number;
  midY: number;
}

const TAP_SLOP = 9;
const TAP_MS = 450;
const DOUBLE_TAP_MS = 360;
const DOUBLE_TAP_SLOP = 32;

export class TouchManager {
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: GameRenderer;
  private readonly sim: ISimulation;
  private readonly callbacks: TouchCallbacks;
  private readonly pointers = new Map<number, TouchPoint>();
  private readonly overlay: HTMLDivElement;
  private marqueeActive = false;
  private attackMoveActive = false;
  private multiTouch = false;
  private lastPinch: PinchState | null = null;
  private lastTap: { id: number; time: number; x: number; y: number } | null = null;
  private selectedIds: number[] = [];
  private disposed = false;

  constructor(canvas: HTMLCanvasElement, renderer: GameRenderer, sim: ISimulation, callbacks: TouchCallbacks) {
    this.canvas = canvas;
    this.renderer = renderer;
    this.sim = sim;
    this.callbacks = callbacks;
    this.canvas.style.touchAction = 'none';

    this.overlay = document.createElement('div');
    this.overlay.className = 'marquee-selection';
    this.overlay.style.display = 'none';
    document.body.appendChild(this.overlay);

    canvas.addEventListener('pointerdown', this.onDown, { passive: false });
    canvas.addEventListener('pointermove', this.onMove, { passive: false });
    canvas.addEventListener('pointerup', this.onUp, { passive: false });
    canvas.addEventListener('pointercancel', this.onUp, { passive: false });
    canvas.addEventListener('contextmenu', this.preventDefault);
    canvas.addEventListener('dblclick', this.preventDefault);

    setHudActionHandler(this.onHudAction);
  }

  setMarquee(active: boolean): void {
    this.marqueeActive = !!active;
    if (!this.marqueeActive) this.hideOverlay();
  }

  get marquee(): boolean {
    return this.marqueeActive;
  }

  setAttackMove(active: boolean): void {
    this.attackMoveActive = !!active;
  }

  get attackMove(): boolean {
    return this.attackMoveActive;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.canvas.removeEventListener('pointerdown', this.onDown);
    this.canvas.removeEventListener('pointermove', this.onMove);
    this.canvas.removeEventListener('pointerup', this.onUp);
    this.canvas.removeEventListener('pointercancel', this.onUp);
    this.canvas.removeEventListener('contextmenu', this.preventDefault);
    this.canvas.removeEventListener('dblclick', this.preventDefault);
    this.overlay.remove();
    setHudActionHandler(null);
    this.pointers.clear();
    this.lastPinch = null;
    this.lastTap = null;
  }

  private readonly onHudAction: HudActionHandler = (action, value): void => {
    if (this.disposed) return;
    switch (action) {
      case 'marquee': {
        const on = !!value;
        this.setMarquee(on);
        this.callbacks.onToggleMarquee(on);
        break;
      }
      case 'attackMove': {
        const on = !!value;
        this.setAttackMove(on);
        this.callbacks.onAttackMoveToggle(on);
        break;
      }
      case 'minimapJump': {
        const p = value as Vec2 | undefined;
        if (p && Number.isFinite(p.x) && Number.isFinite(p.z)) {
          this.callbacks.onMinimapJump(p.x, p.z);
        }
        break;
      }
      case 'idleVillager':
        this.callbacks.onIdleVillager();
        break;
      case 'selectMilitary':
        this.callbacks.onSelectMilitary();
        break;
      case 'pause':
        this.callbacks.onPause();
        break;
      case 'buildTab':
        this.callbacks.onToggleBuild(String(value ?? 'economy'));
        break;
      case 'selection': {
        // HUD selected on the host's behalf: keep the shared selection in sync.
        const ids = Array.isArray(value) ? value.filter((id): id is number => typeof id === 'number') : [];
        this.select(ids);
        break;
      }
      case 'command':
        // HUD executes its own production/research commands directly.
        break;
    }
  };

  private readonly preventDefault = (e: Event): void => {
    e.preventDefault();
  };

  private readonly onDown = (e: PointerEvent): void => {
    if (this.disposed) return;
    e.preventDefault();
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      // ignore capture failures (e.g. synthetic events)
    }
    this.pointers.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY,
      startX: e.clientX,
      startY: e.clientY,
      time: performance.now(),
      moved: false,
    });
    if (this.pointers.size >= 2) {
      this.multiTouch = true;
      this.lastPinch = null;
      this.hideOverlay();
      for (const point of this.pointers.values()) point.moved = true;
    }
  };

  private readonly onMove = (e: PointerEvent): void => {
    if (this.disposed) return;
    e.preventDefault();
    const point = this.pointers.get(e.pointerId);
    if (!point) return;
    const dx = e.clientX - point.x;
    const dy = e.clientY - point.y;
    point.x = e.clientX;
    point.y = e.clientY;
    if (Math.hypot(e.clientX - point.startX, e.clientY - point.startY) > TAP_SLOP) point.moved = true;

    if (this.pointers.size >= 2) {
      const points = [...this.pointers.values()];
      const a = points[0];
      const b = points[1];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const midX = (a.x + b.x) / 2;
      const midY = (a.y + b.y) / 2;
      if (this.lastPinch) {
        const raw = dist / Math.max(1, this.lastPinch.dist);
        const factor = Math.max(0.5, Math.min(2, raw));
        if (Number.isFinite(factor) && factor > 0) zoomCamera(this.renderer, factor, midX, midY);
        panCamera(this.renderer, midX - this.lastPinch.midX, midY - this.lastPinch.midY);
      }
      this.lastPinch = { dist, midX, midY };
      return;
    }

    if (!point.moved) return;
    if (this.marqueeActive) {
      this.showOverlay(point.startX, point.startY, e.clientX, e.clientY);
      return;
    }
    panCamera(this.renderer, dx, dy);
  };

  private readonly onUp = (e: PointerEvent): void => {
    if (this.disposed) return;
    e.preventDefault();
    const point = this.pointers.get(e.pointerId);
    this.pointers.delete(e.pointerId);
    if (this.pointers.size < 2) this.lastPinch = null;

    if (this.marqueeActive && !this.multiTouch && point && point.moved && this.pointers.size === 0) {
      this.finishMarquee(point.startX, point.startY, e.clientX, e.clientY);
      this.hideOverlay();
    } else if (!point || point.moved || this.multiTouch) {
      this.hideOverlay();
    } else if (performance.now() - point.time < TAP_MS) {
      this.handleTap(e.clientX, e.clientY);
    }

    if (this.pointers.size === 0) {
      this.multiTouch = false;
      this.lastPinch = null;
    }
  };

  private currentSelection(): number[] {
    // Prefer authoritative flags (HUD sets them via setSelection), then fall
    // back to the selection made by the most recent canvas tap.
    const ids: number[] = [];
    for (const entity of this.sim.entities()) {
      if (entity.selected && entity.team === PLAYER) ids.push(entity.id);
    }
    return ids.length ? ids : this.selectedIds;
  }

  private select(ids: number[]): void {
    this.selectedIds = ids.slice();
    this.callbacks.onSelection(this.selectedIds.slice());
  }

  private command(command: Command): void {
    this.callbacks.onCommand(command);
  }

  private handleTap(clientX: number, clientY: number): void {
    if (this.marqueeActive) return;
    const picked = pickEntity(this.renderer, this.canvas, clientX, clientY);
    const world = screenToWorld(this.renderer, this.canvas, clientX, clientY);
    let entity = picked !== null ? this.sim.entity(picked) : undefined;
    if (!entity) {
      // Fat-finger forgiveness only: never turn a tap on open ground into a
      // command on a distant object across the map.
      const within = (e: { x: number; z: number } | undefined, radius: number): boolean =>
        !!e && (e.x - world.x) ** 2 + (e.z - world.z) ** 2 <= radius * radius;
      const resource = this.sim.nearest(world.x, world.z, 'resource');
      const building = this.sim.nearest(world.x, world.z, 'building');
      const unit = this.sim.nearest(world.x, world.z, 'unit');
      if (within(resource, 1.1)) entity = resource;
      else if (within(building, 2.8)) entity = building;
      else if (within(unit, 1.1)) entity = unit;
    }
    const visible = entity ? this.sim.isVisible(entity.x, entity.z, PLAYER) : false;
    const selection = this.currentSelection();
    const hasUnits = selection.some((id) => this.sim.entity(id)?.kind === 'unit');
    const selectedBuilding = selection
      .map((id) => this.sim.entity(id))
      .find((e) => e?.kind === 'building' && e.team === PLAYER);
    const now = performance.now();

    // A single selected building: battlefield taps set its rally point. Tapping
    // another friendly unit/building still changes the selection.
    if (selectedBuilding && selection.length === 1 && !hasUnits) {
      const other =
        entity &&
        entity.team === PLAYER &&
        entity.kind !== 'resource' &&
        entity.id !== selectedBuilding.id
          ? entity
          : null;
      if (other) {
        this.select([other.id]);
      } else if (!entity || entity.id !== selectedBuilding.id) {
        this.command({ type: 'rally', buildingId: selectedBuilding.id, x: world.x, z: world.z });
      }
      this.lastTap = null;
      return;
    }

    if (entity && (entity.team === PLAYER || visible)) {
      if (entity.kind === 'unit' && entity.team === PLAYER) {
        if (
          this.lastTap &&
          this.lastTap.id === entity.id &&
          now - this.lastTap.time < DOUBLE_TAP_MS &&
          Math.hypot(clientX - this.lastTap.x, clientY - this.lastTap.y) < DOUBLE_TAP_SLOP
        ) {
          const ids: number[] = [];
          for (const unit of this.sim.units()) {
            if (
              unit.team === PLAYER &&
              unit.type === entity.type &&
              this.sim.isVisible(unit.x, unit.z, PLAYER)
            ) {
              ids.push(unit.id);
            }
          }
          this.lastTap = null;
          this.select(ids);
          return;
        }
        this.lastTap = { id: entity.id, time: now, x: clientX, y: clientY };
        this.select([entity.id]);
        return;
      }

      if (entity.kind === 'unit' || entity.kind === 'building') {
        if (entity.team !== PLAYER) {
          if (hasUnits) this.command({ type: 'attack', targetId: entity.id });
          else this.select([entity.id]);
          this.lastTap = null;
          return;
        }
        if (entity.kind === 'building') {
          if (hasUnits && (entity.progress < 1 || entity.hp < entity.maxHp)) {
            this.command({ type: entity.progress < 1 ? 'build' : 'repair', targetId: entity.id });
          } else {
            this.select([entity.id]);
          }
          this.lastTap = null;
          return;
        }
      }

      if (entity.kind === 'resource') {
        if (hasUnits) this.command({ type: 'gather', targetId: entity.id });
        this.lastTap = null;
        return;
      }
    }

    this.lastTap = null;
    if (hasUnits) {
      this.command(
        this.attackMoveActive
          ? { type: 'attackMove', x: world.x, z: world.z }
          : { type: 'move', x: world.x, z: world.z },
      );
    } else {
      // A tap on bare terrain with nothing selected simply clears selection;
      // dragging (handled in onMove) is what pans the camera.
      this.select([]);
    }
  }

  private showOverlay(x1: number, y1: number, x2: number, y2: number): void {
    const style = this.overlay.style;
    style.display = 'block';
    style.left = `${Math.min(x1, x2)}px`;
    style.top = `${Math.min(y1, y2)}px`;
    style.width = `${Math.abs(x2 - x1)}px`;
    style.height = `${Math.abs(y2 - y1)}px`;
  }

  private hideOverlay(): void {
    this.overlay.style.display = 'none';
    this.overlay.style.width = '0px';
    this.overlay.style.height = '0px';
  }

  private finishMarquee(x1: number, y1: number, x2: number, y2: number): void {
    const left = Math.min(x1, x2);
    const right = Math.max(x1, x2);
    const top = Math.min(y1, y2);
    const bottom = Math.max(y1, y2);
    if (right - left < 6 && bottom - top < 6) return;
    const ids: number[] = [];
    for (const unit of this.sim.units()) {
      if (unit.team !== PLAYER || !this.sim.isVisible(unit.x, unit.z, PLAYER)) continue;
      const p = worldToScreen(this.renderer, this.canvas, unit.x, unit.z);
      if (p.x >= left && p.x <= right && p.y >= top && p.y <= bottom) ids.push(unit.id);
    }
    this.select(ids);
  }
}
