import { BUILDING_DEFS } from '../data/constants';
import type { BuildingKind, Command } from '../data/types';
import type { Sim } from '../engine/sim';
import { canPlaceBuilding } from '../engine/world';
import type { GameRenderer } from '../render/scene';
import type { Modes } from './hud';

export interface InputCallbacks {
  onSelectionChange(): void;
  onModesChange(): void;
  onCommand(cmd: Command): void;
  onPlace(kind: BuildingKind, tx: number, tz: number): void;
  onRally(buildingId: number, x: number, z: number): void;
}

interface Pick { type: 'unit' | 'building' | 'node'; id: number; d: number; }

/**
 * Pointer Events controller: one finger pans, two pinch, tap selects or
 * commands, optional marquee box, optional building placement ghost.
 */
export class TouchInput {
  readonly selection = new Set<number>();
  readonly modes: Modes = { attackMove: false, marquee: false, placement: null, rally: false };
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: GameRenderer;
  private readonly getSim: () => Sim;
  private readonly cb: InputCallbacks;
  private readonly pointers = new Map<number, { x: number; y: number }>();
  private down: { x: number; y: number; moved: boolean; multi: boolean } | null = null;
  private pinch = 0;
  private lastTap = { id: -1, time: 0 };
  private marqueeStart: { x: number; y: number } | null = null;
  private readonly marqueeEl: HTMLElement;
  private panVel = { x: 0, z: 0 };
  private lastPan = { x: 0, z: 0, t: 0 };

  constructor(canvas: HTMLCanvasElement, renderer: GameRenderer, getSim: () => Sim, cb: InputCallbacks) {
    this.canvas = canvas;
    this.renderer = renderer;
    this.getSim = getSim;
    this.cb = cb;
    this.marqueeEl = document.getElementById('marquee')!;
    canvas.addEventListener('pointerdown', (e) => this.onDown(e));
    canvas.addEventListener('pointermove', (e) => this.onMove(e));
    canvas.addEventListener('pointerup', (e) => this.onUp(e));
    canvas.addEventListener('pointercancel', (e) => this.onUp(e, true));
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.renderer.zoomBy(e.deltaY > 0 ? 0.9 : 1.1);
    }, { passive: false });
  }

  private onDown(e: PointerEvent): void {
    this.canvas.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 1) {
      this.down = { x: e.clientX, y: e.clientY, moved: false, multi: false };
      this.panVel = { x: 0, z: 0 };
      if (this.modes.marquee) {
        this.marqueeStart = { x: e.clientX, y: e.clientY };
        this.marqueeEl.classList.remove('hidden');
        this.marqueeEl.style.left = e.clientX + 'px';
        this.marqueeEl.style.top = e.clientY + 'px';
        this.marqueeEl.style.width = '0px';
        this.marqueeEl.style.height = '0px';
      }
    } else if (this.pointers.size === 2) {
      this.down && (this.down.multi = true);
      const [a, b] = [...this.pointers.values()];
      this.pinch = Math.hypot(a!.x - b!.x, a!.y - b!.y);
    }
  }

  private onMove(e: PointerEvent): void {
    if (!this.pointers.has(e.pointerId)) return;
    const prev = this.pointers.get(e.pointerId)!;
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      const dist = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      if (this.pinch > 0 && dist > 0) this.renderer.zoomBy(dist / this.pinch);
      this.pinch = dist;
      this.down && (this.down.moved = true);
      return;
    }

    if (!this.down) return;
    const dx = e.clientX - this.down.x;
    const dy = e.clientY - this.down.y;
    if (!this.down.moved && Math.hypot(dx, dy) < 7) return;
    this.down.moved = true;

    if (this.modes.marquee && this.marqueeStart) {
      const left = Math.min(this.marqueeStart.x, e.clientX);
      const top = Math.min(this.marqueeStart.y, e.clientY);
      this.marqueeEl.style.left = left + 'px';
      this.marqueeEl.style.top = top + 'px';
      this.marqueeEl.style.width = Math.abs(e.clientX - this.marqueeStart.x) + 'px';
      this.marqueeEl.style.height = Math.abs(e.clientY - this.marqueeStart.y) + 'px';
      return;
    }

    if (this.modes.placement) {
      const g = this.renderer.screenToGround(e.clientX, e.clientY);
      this.updateGhost(g.x, g.z);
      return;
    }

    const before = this.renderer.screenToGround(prev.x, prev.y);
    const after = this.renderer.screenToGround(e.clientX, e.clientY);
    const gdx = after.x - before.x;
    const gdz = after.z - before.z;
    this.renderer.panByGround(gdx, gdz);
    const now = performance.now();
    const dt = Math.max(0.016, (now - this.lastPan.t) / 1000);
    this.panVel = { x: (gdx / dt) * 0.012, z: (gdz / dt) * 0.012 };
    this.lastPan = { x: gdx, z: gdz, t: now };
  }

  private onUp(e: PointerEvent, cancelled = false): void {
    const had = this.pointers.delete(e.pointerId);
    if (!had) return;
    if (this.pointers.size === 0) {
      const wasTap = this.down && !this.down.moved && !this.down.multi && !cancelled;
      if (wasTap) this.tap(e.clientX, e.clientY);
      if (this.marqueeStart) {
        if (this.down?.moved) this.applyMarquee(e.clientX, e.clientY);
        this.marqueeEl.classList.add('hidden');
        this.marqueeStart = null;
      }
      this.down = null;
    }
  }

  tick(dt: number): void {
    if (this.down) return;
    if (Math.abs(this.panVel.x) > 0.02 || Math.abs(this.panVel.z) > 0.02) {
      this.renderer.panByGround(this.panVel.x * dt * 60, this.panVel.z * dt * 60);
      const decay = Math.exp(-4.5 * dt);
      this.panVel.x *= decay;
      this.panVel.z *= decay;
    }
  }

  setMode<K extends keyof Modes>(key: K, value: Modes[K]): void {
    this.modes[key] = value;
    if (key === 'placement' && value === null) this.renderer.hideGhost();
    this.cb.onModesChange();
  }

  clearModes(): void {
    this.modes.placement = null;
    this.modes.rally = false;
    this.renderer.hideGhost();
    this.cb.onModesChange();
  }

  private updateGhost(x: number, z: number): void {
    if (!this.modes.placement) return;
    const def = BUILDING_DEFS[this.modes.placement];
    const tx = Math.floor(x), tz = Math.floor(z);
    const sim = this.getSim();
    const valid = canPlaceBuilding(sim.world, tx, tz, def.w, def.h);
    this.renderer.showGhost(tx, tz, def.w, def.h, valid);
  }

  private tap(sx: number, sy: number): void {
    const sim = this.getSim();
    const ground = this.renderer.screenToGround(sx, sy);

    if (this.modes.placement) {
      const def = BUILDING_DEFS[this.modes.placement];
      const tx = Math.floor(ground.x), tz = Math.floor(ground.z);
      if (canPlaceBuilding(sim.world, tx, tz, def.w, def.h)) {
        this.cb.onPlace(this.modes.placement, tx, tz);
        this.modes.placement = null;
        this.renderer.hideGhost();
        this.cb.onModesChange();
      } else {
        this.updateGhost(ground.x, ground.z);
      }
      return;
    }
    if (this.modes.rally) {
      const b = [...this.selection].map((id) => sim.buildingById(id)).find(Boolean);
      if (b) this.cb.onRally(b.id, ground.x, ground.z);
      this.modes.rally = false;
      this.cb.onModesChange();
      return;
    }

    const hit = this.pick(ground.x, ground.z);
    const ownSelected = [...this.selection].filter((id) => sim.unitById(id)?.owner === 0);

    if (ownSelected.length) {
      if (hit && hit.type === 'node') { this.command('gather', hit.id, ground); return; }
      if (hit && hit.type === 'unit') {
        const u = sim.unitById(hit.id)!;
        if (u.owner !== 0) { this.command('attack', hit.id, ground); return; }
        this.select(hit);
        return;
      }
      if (hit && hit.type === 'building') {
        const b = sim.buildingById(hit.id)!;
        if (b.owner !== 0) { this.command('attack', hit.id, ground); return; }
        if (!b.built || b.hp < b.maxHp) { this.command('repair', hit.id, ground); return; }
        this.select(hit);
        return;
      }
      this.command('move', -1, ground);
      return;
    }

    if (hit && hit.type !== 'node') this.select(hit);
    else this.clearSelection();
  }

  private command(kind: 'move' | 'attack' | 'gather' | 'repair', id: number, ground: { x: number; z: number }): void {
    const sim = this.getSim();
    const unitIds = [...this.selection].filter((sid) => {
      const u = sim.unitById(sid);
      return u && u.owner === 0 && !u.garrisoned;
    });
    if (!unitIds.length) return;
    let cmd: Command;
    if (kind === 'attack') cmd = { type: 'attack', unitIds, targetId: id };
    else if (kind === 'gather') cmd = { type: 'gather', unitIds, nodeId: id };
    else if (kind === 'repair') cmd = { type: 'repair', unitIds, buildingId: id };
    else cmd = { type: 'move', unitIds, x: ground.x, z: ground.z, attackMove: this.modes.attackMove };
    this.cb.onCommand(cmd);
    this.renderer.ping(kind === 'attack' ? ground.x : ground.x, ground.z, kind === 'attack' ? 0xff5a5a : 0x8fe08a);
  }

  private pick(x: number, z: number): Pick | null {
    const sim = this.getSim();
    let best: Pick | null = null;
    for (const u of sim.units) {
      if (u.state === 'dead' || u.garrisoned) continue;
      if (u.owner !== 0 && !sim.isVisible(u.x, u.z)) continue;
      const d = Math.hypot(u.x - x, u.z - z);
      if (d < 1.0 && (!best || d < best.d)) best = { type: 'unit', id: u.id, d };
    }
    for (const b of sim.buildings) {
      if (b.hp <= 0) continue;
      if (b.owner !== 0 && !sim.isExplored(b.x, b.z)) continue;
      const inside = x >= b.tx - 0.2 && x <= b.tx + b.w + 0.2 && z >= b.tz - 0.2 && z <= b.tz + b.h + 0.2;
      if (!inside) continue;
      const d = Math.hypot(b.x - x, b.z - z);
      if (!best || d < best.d) best = { type: 'building', id: b.id, d };
    }
    for (const n of sim.world.nodes) {
      if (n.dead || !sim.isExplored(n.x, n.z)) continue;
      const d = Math.hypot(n.x - x, n.z - z);
      if (d < 0.9 && (!best || d < best.d)) best = { type: 'node', id: n.id, d };
    }
    return best;
  }

  private select(hit: Pick): void {
    if (hit.type === 'node') return;
    const now = performance.now();
    if (this.lastTap.id === hit.id && now - this.lastTap.time < 340) {
      this.selectSame(hit);
    } else {
      this.selection.clear();
      this.selection.add(hit.id);
      this.cb.onSelectionChange();
    }
    this.lastTap = { id: hit.id, time: now };
  }

  private selectSame(hit: Pick): void {
    const sim = this.getSim();
    this.selection.clear();
    const u = sim.unitById(hit.id);
    if (u) {
      for (const o of sim.units) {
        if (o.owner !== u.owner || o.kind !== u.kind || o.state === 'dead' || o.garrisoned) continue;
        if (u.owner !== 0 && !sim.isVisible(o.x, o.z)) continue;
        this.selection.add(o.id);
      }
    } else {
      const b = sim.buildingById(hit.id);
      if (b) for (const o of sim.buildings) if (o.owner === b.owner && o.kind === b.kind && o.hp > 0) this.selection.add(o.id);
    }
    this.cb.onSelectionChange();
  }

  private clearSelection(): void {
    if (!this.selection.size) return;
    this.selection.clear();
    this.cb.onSelectionChange();
  }

  private applyMarquee(ex: number, ey: number): void {
    if (!this.marqueeStart) return;
    const sim = this.getSim();
    const left = Math.min(this.marqueeStart.x, ex), right = Math.max(this.marqueeStart.x, ex);
    const top = Math.min(this.marqueeStart.y, ey), bottom = Math.max(this.marqueeStart.y, ey);
    this.selection.clear();
    for (const u of sim.units) {
      if (u.owner !== 0 || u.state === 'dead' || u.garrisoned) continue;
      const p = this.renderer.project(u.x, sim.heightAt(u.x, u.z), u.z);
      if (p.x >= left && p.x <= right && p.y >= top && p.y <= bottom) this.selection.add(u.id);
    }
    this.cb.onSelectionChange();
  }

  selectAll(ids: number[]): void {
    this.selection.clear();
    for (const id of ids) this.selection.add(id);
    this.cb.onSelectionChange();
  }
}
