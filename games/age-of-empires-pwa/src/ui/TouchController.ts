import { BUILDING_DEFS } from '../data/gameData';
import { SimulationEngine } from '../engine/SimulationEngine';
import { SceneRenderer } from '../render/SceneRenderer';
import { BuildingType, UnitType } from '../types/rts';

export interface SelectionState {
  unitIds: Set<number>;
  buildingId: number | null;
  marqueeMode: boolean;
  attackMoveMode: boolean;
  buildModeType: BuildingType | null;
  buildTileX: number;
  buildTileZ: number;
}

export interface TouchControllerCallbacks {
  onSelectionChanged: () => void;
  onUserInteract: () => void;
}

/**
 * Multi-touch safe Pointer Events controller for mobile RTS + desktop mouse/keyboard:
 * - Single-finger drag: smooth inertial camera pan
 * - Two-finger pinch: clamped zoom + simultaneous pan
 * - Marquee Select Mode (or Shift+drag on desktop): drag box to select multiple player units
 * - Double-tap unit: selects all visible friendly units of same type on screen
 * - Context-sensitive Single-Tap Command: Move / Gather / Build / Repair / Attack / Rally Point
 */
export class TouchController {
  private readonly targetEl: HTMLElement;
  private readonly marqueeEl: HTMLElement;
  private readonly sim: SimulationEngine;
  private readonly renderer: SceneRenderer;
  public readonly state: SelectionState;
  private readonly cb: TouchControllerCallbacks;

  private activePointers = new Map<number, { x: number; y: number }>();
  private dragStartX = 0;
  private dragStartY = 0;
  private lastPanX = 0;
  private lastPanY = 0;
  private isDragging = false;
  private isMarqueeDragging = false;
  private prevPinchDist = 0;

  // Double-tap detection for selecting all visible units of same type
  private lastTapTime = 0;
  private lastTapUnitType: UnitType | null = null;

  // Keyboard panning support (desktop convenience)
  private keysDown = new Set<string>();

  constructor(
    targetEl: HTMLElement,
    marqueeEl: HTMLElement,
    sim: SimulationEngine,
    renderer: SceneRenderer,
    cb: TouchControllerCallbacks
  ) {
    this.targetEl = targetEl;
    this.marqueeEl = marqueeEl;
    this.sim = sim;
    this.renderer = renderer;
    this.cb = cb;
    this.state = {
      unitIds: new Set<number>(),
      buildingId: null,
      marqueeMode: false,
      attackMoveMode: false,
      buildModeType: null,
      buildTileX: 0,
      buildTileZ: 0
    };

    this.bindEvents();
  }

  private bindEvents(): void {
    const el = this.targetEl;

    el.addEventListener('contextmenu', (e) => e.preventDefault());

    el.addEventListener('pointerdown', (e) => {
      this.cb.onUserInteract();
      el.setPointerCapture(e.pointerId);
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      // Desktop right-click issues immediate context command
      if (e.pointerType === 'mouse' && e.button === 2) {
        this.handleContextCommandAt(e.clientX, e.clientY);
        return;
      }

      if (this.activePointers.size === 2) {
        // Begin pinch-zoom
        this.isDragging = true;
        this.isMarqueeDragging = false;
        this.marqueeEl.style.display = 'none';
        this.prevPinchDist = this.getPinchDistance();
        return;
      }

      this.dragStartX = e.clientX;
      this.dragStartY = e.clientY;
      this.lastPanX = e.clientX;
      this.lastPanY = e.clientY;
      this.isDragging = false;

      if (this.state.buildModeType) {
        this.updateBuildGhostAt(e.clientX, e.clientY);
        return;
      }

      if (this.state.marqueeMode || (e.pointerType === 'mouse' && e.shiftKey)) {
        this.isMarqueeDragging = true;
        this.updateMarqueeVisual(this.dragStartX, this.dragStartY, e.clientX, e.clientY);
      }
    });

    el.addEventListener('pointermove', (e) => {
      if (this.state.buildModeType && !this.activePointers.has(e.pointerId)) {
        // Hover preview on desktop/stylus
        this.updateBuildGhostAt(e.clientX, e.clientY);
        return;
      }

      if (!this.activePointers.has(e.pointerId)) return;
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      // Two-finger pinch zoom
      if (this.activePointers.size === 2) {
        const dist = this.getPinchDistance();
        if (this.prevPinchDist > 0) {
          const delta = (this.prevPinchDist - dist) * 0.045;
          this.renderer.zoomCamera(delta);
        }
        this.prevPinchDist = dist;
        return;
      }

      const movedDist = Math.hypot(e.clientX - this.dragStartX, e.clientY - this.dragStartY);

      if (this.state.buildModeType) {
        this.updateBuildGhostAt(e.clientX, e.clientY);
        if (movedDist > 12) this.isDragging = true;
        return;
      }

      if (this.isMarqueeDragging) {
        this.updateMarqueeVisual(this.dragStartX, this.dragStartY, e.clientX, e.clientY);
        if (movedDist > 8) this.isDragging = true;
        return;
      }

      if (movedDist > 10) {
        this.isDragging = true;
      }

      if (this.isDragging) {
        const dx = e.clientX - this.lastPanX;
        const dy = e.clientY - this.lastPanY;
        this.renderer.panCameraByScreenDelta(dx, dy);
      }
      this.lastPanX = e.clientX;
      this.lastPanY = e.clientY;
    });

    const handleEnd = (e: PointerEvent) => {
      if (!this.activePointers.has(e.pointerId)) return;
      this.activePointers.delete(e.pointerId);
      if (el.hasPointerCapture(e.pointerId)) {
        el.releasePointerCapture(e.pointerId);
      }

      if (e.pointerType === 'mouse' && e.button === 2) return;

      if (this.activePointers.size > 0) {
        this.prevPinchDist = 0;
        return;
      }

      if (this.isMarqueeDragging) {
        this.isMarqueeDragging = false;
        this.marqueeEl.style.display = 'none';
        if (this.isDragging) {
          this.finishMarqueeSelection(this.dragStartX, this.dragStartY, e.clientX, e.clientY);
          this.state.marqueeMode = false;
          this.cb.onSelectionChanged();
        } else {
          this.handleTap(e.clientX, e.clientY);
        }
        return;
      }

      if (this.state.buildModeType) {
        this.updateBuildGhostAt(e.clientX, e.clientY);
        if (!this.isDragging) {
          this.confirmBuildPlacement();
        }
        return;
      }

      if (!this.isDragging) {
        this.handleTap(e.clientX, e.clientY);
      }
    };

    el.addEventListener('pointerup', handleEnd);
    el.addEventListener('pointercancel', handleEnd);

    // Desktop scroll wheel zoom
    el.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.renderer.zoomCamera(e.deltaY * 0.015);
      },
      { passive: false }
    );

    // Keyboard shortcuts (desktop playability)
    window.addEventListener('keydown', (e) => {
      this.keysDown.add(e.code);
      if (e.code === 'Escape') {
        this.cancelBuildMode();
        this.state.attackMoveMode = false;
        this.state.marqueeMode = false;
        this.cb.onSelectionChanged();
      } else if (e.code === 'KeyA' && this.state.unitIds.size > 0) {
        this.state.attackMoveMode = !this.state.attackMoveMode;
        this.cb.onSelectionChanged();
      } else if (e.code === 'KeyH') {
        const tc = this.sim.buildings.find((b) => b.team === 0 && b.type === 'town_center' && b.hp > 0);
        if (tc) {
          this.selectBuilding(tc.id);
          this.renderer.focusCameraOn(tc.x, tc.z);
        }
      }
    });
    window.addEventListener('keyup', (e) => {
      this.keysDown.delete(e.code);
    });
  }

  public updateKeyboardPan(dt: number): void {
    const speed = 420 * dt;
    let dx = 0;
    let dy = 0;
    if (this.keysDown.has('KeyW') || this.keysDown.has('ArrowUp')) dy += speed;
    if (this.keysDown.has('KeyS') || this.keysDown.has('ArrowDown')) dy -= speed;
    if (this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft')) dx += speed;
    if (this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight')) dx -= speed;
    if (dx !== 0 || dy !== 0) {
      this.renderer.panCameraByScreenDelta(dx, dy);
    }
  }

  private getPinchDistance(): number {
    const pts = Array.from(this.activePointers.values());
    if (pts.length < 2) return 0;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  }

  private updateMarqueeVisual(x0: number, y0: number, x1: number, y1: number): void {
    const left = Math.min(x0, x1);
    const top = Math.min(y0, y1);
    const w = Math.abs(x1 - x0);
    const h = Math.abs(y1 - y0);
    this.marqueeEl.style.display = 'block';
    this.marqueeEl.style.left = `${left}px`;
    this.marqueeEl.style.top = `${top}px`;
    this.marqueeEl.style.width = `${w}px`;
    this.marqueeEl.style.height = `${h}px`;
  }

  private finishMarqueeSelection(x0: number, y0: number, x1: number, y1: number): void {
    const minX = Math.min(x0, x1);
    const maxX = Math.max(x0, x1);
    const minY = Math.min(y0, y1);
    const maxY = Math.max(y0, y1);

    const foundUnits: number[] = [];
    for (const u of this.sim.units) {
      if (u.team !== 0 || u.state === 'dead' || u.state === 'garrisoned') continue;
      const scr = this.renderer.worldToScreen(u.x, this.sim.getTerrainHeight(u.x, u.z) + 0.4, u.z);
      if (scr.inFront && scr.x >= minX && scr.x <= maxX && scr.y >= minY && scr.y <= maxY) {
        foundUnits.push(u.id);
      }
    }

    if (foundUnits.length > 0) {
      // Classic AoE preference: if both military & villagers are boxed, prefer military unless only villagers
      const military = foundUnits.filter((id) => this.sim.getUnitById(id)?.type !== 'villager');
      const finalSelection = military.length > 0 ? military : foundUnits;
      this.state.unitIds = new Set(finalSelection);
      this.state.buildingId = null;
    }
  }

  private handleTap(clientX: number, clientY: number): void {
    const world = this.renderer.screenToWorld(clientX, clientY);
    if (!world) return;

    // 1. Explicit Attack-Move armed
    if (this.state.attackMoveMode && this.state.unitIds.size > 0) {
      this.sim.commandMove(Array.from(this.state.unitIds), world.x, world.z, true, true);
      this.state.attackMoveMode = false;
      this.cb.onSelectionChanged();
      return;
    }

    const picked = this.renderer.pickEntityAtWorld(this.sim, world.x, world.z);

    // 2. Tapped Friendly Unit -> Select (or Double-Tap to select all visible of same type!)
    if (picked?.kind === 'unit' && picked.unit.team === 0) {
      const now = performance.now();
      const unitType = picked.unit.type;
      if (now - this.lastTapTime < 340 && this.lastTapUnitType === unitType) {
        // Double-tap: select all visible friendly units of this type on screen!
        this.state.unitIds.clear();
        this.state.buildingId = null;
        for (const u of this.sim.units) {
          if (u.team !== 0 || u.type !== unitType || u.state === 'dead' || u.state === 'garrisoned') continue;
          const scr = this.renderer.worldToScreen(u.x, 0.5, u.z);
          if (
            scr.inFront &&
            scr.x >= 0 &&
            scr.x <= this.renderer.viewportW &&
            scr.y >= 0 &&
            scr.y <= this.renderer.viewportH
          ) {
            this.state.unitIds.add(u.id);
          }
        }
        this.lastTapTime = 0;
      } else {
        this.state.unitIds.clear();
        this.state.unitIds.add(picked.unit.id);
        this.state.buildingId = null;
        this.lastTapTime = now;
        this.lastTapUnitType = unitType;
      }
      this.cb.onSelectionChanged();
      return;
    }

    // 3. Tapped Friendly Building
    if (picked?.kind === 'building' && picked.building.team === 0) {
      const b = picked.building;
      // Context command if villagers are selected & building needs construction/repair or is a farm
      if (this.hasSelectedVillagers()) {
        if (!b.complete || b.hp < b.maxHp) {
          for (const uid of this.state.unitIds) {
            const u = this.sim.getUnitById(uid);
            if (u && u.type === 'villager') this.sim.commandBuildOrRepair(u, b);
          }
          this.sim.events.push({ type: 'vfx_ring', kind: 'gather', x: b.x, z: b.z });
          this.sim.events.push({ type: 'sfx', sound: 'ack_villager', team: 0 });
          return;
        }
        if (b.type === 'farm' && b.complete && b.farmFoodRemaining > 0) {
          this.sim.commandGatherFarm(Array.from(this.state.unitIds), b.id, true);
          return;
        }
      }

      // Otherwise select the building
      this.selectBuilding(b.id);
      return;
    }

    // 4. Context-sensitive single-tap commands when Player Units are selected
    if (this.state.unitIds.size > 0) {
      this.handleContextCommandAt(clientX, clientY);
      return;
    }

    // 5. If a Friendly Production Building is selected, tap ground or resource sets Rally Point!
    if (this.state.buildingId !== null) {
      const b = this.sim.getBuildingById(this.state.buildingId);
      if (b && b.team === 0 && BUILDING_DEFS[b.type].trains.length > 0) {
        if (picked?.kind === 'resource') {
          const res = this.sim.getResourceById(picked.resourceId);
          if (res) {
            this.sim.setBuildingRallyPoint(b.id, res.x, res.z);
            return;
          }
        }
        this.sim.setBuildingRallyPoint(b.id, world.x, world.z);
        return;
      }
      // Deselect non-production building when tapping empty terrain
      this.state.buildingId = null;
      this.cb.onSelectionChanged();
    }
  }

  private handleContextCommandAt(clientX: number, clientY: number): void {
    const world = this.renderer.screenToWorld(clientX, clientY);
    if (!world) return;

    const unitIds = Array.from(this.state.unitIds);
    if (unitIds.length === 0) {
      // Rally point on right-click if building selected
      if (this.state.buildingId !== null) {
        this.sim.setBuildingRallyPoint(this.state.buildingId, world.x, world.z);
      }
      return;
    }

    const picked = this.renderer.pickEntityAtWorld(this.sim, world.x, world.z);

    if (picked?.kind === 'unit' && picked.unit.team === 1) {
      this.sim.commandAttack(unitIds, picked.unit.id, false, true);
      return;
    }
    if (picked?.kind === 'building' && picked.building.team === 1) {
      this.sim.commandAttack(unitIds, picked.building.id, true, true);
      return;
    }
    if (picked?.kind === 'building' && picked.building.team === 0 && this.hasSelectedVillagers()) {
      const b = picked.building;
      if (!b.complete || b.hp < b.maxHp) {
        for (const uid of unitIds) {
          const u = this.sim.getUnitById(uid);
          if (u && u.type === 'villager') this.sim.commandBuildOrRepair(u, b);
        }
        this.sim.events.push({ type: 'vfx_ring', kind: 'gather', x: b.x, z: b.z });
        return;
      }
      if (b.type === 'farm' && b.farmFoodRemaining > 0) {
        this.sim.commandGatherFarm(unitIds, b.id, true);
        return;
      }
      if (b.type === 'town_center') {
        this.sim.commandGarrison(unitIds, b.id);
        return;
      }
    }
    if (picked?.kind === 'resource' && this.hasSelectedVillagers()) {
      this.sim.commandGather(unitIds, picked.resourceId, true);
      return;
    }

    // Empty ground -> Move (animated green chevron)
    this.sim.commandMove(unitIds, world.x, world.z, false, true);
  }

  public hasSelectedVillagers(): boolean {
    for (const id of this.state.unitIds) {
      const u = this.sim.getUnitById(id);
      if (u && u.team === 0 && u.type === 'villager' && u.state !== 'dead') return true;
    }
    return false;
  }

  public selectBuilding(buildingId: number): void {
    this.state.unitIds.clear();
    this.state.buildingId = buildingId;
    this.state.attackMoveMode = false;
    this.cb.onSelectionChanged();
  }

  public selectUnits(ids: number[]): void {
    this.state.unitIds = new Set(ids);
    this.state.buildingId = null;
    this.state.attackMoveMode = false;
    this.cb.onSelectionChanged();
  }

  public startBuildMode(type: BuildingType): void {
    this.state.buildModeType = type;
    this.state.marqueeMode = false;
    this.state.attackMoveMode = false;
    // Preview near current camera target immediately
    const fp = BUILDING_DEFS[type].footprint;
    this.state.buildTileX = Math.floor(this.renderer.camTarget.x - fp / 2);
    this.state.buildTileZ = Math.floor(this.renderer.camTarget.z - fp / 2);
    const valid = this.sim.canPlaceBuilding(0, type, this.state.buildTileX, this.state.buildTileZ);
    this.renderer.updateBuildGhost(type, this.state.buildTileX, this.state.buildTileZ, valid, this.sim);
    this.cb.onSelectionChanged();
  }

  public cancelBuildMode(): void {
    if (!this.state.buildModeType) return;
    this.state.buildModeType = null;
    this.renderer.updateBuildGhost(null, 0, 0, false, this.sim);
    this.cb.onSelectionChanged();
  }

  private updateBuildGhostAt(clientX: number, clientY: number): void {
    if (!this.state.buildModeType) return;
    const world = this.renderer.screenToWorld(clientX, clientY);
    if (!world) return;
    const fp = BUILDING_DEFS[this.state.buildModeType].footprint;
    this.state.buildTileX = Math.floor(world.x - fp / 2 + 0.5);
    this.state.buildTileZ = Math.floor(world.z - fp / 2 + 0.5);
    const valid = this.sim.canPlaceBuilding(0, this.state.buildModeType, this.state.buildTileX, this.state.buildTileZ);
    this.renderer.updateBuildGhost(this.state.buildModeType, this.state.buildTileX, this.state.buildTileZ, valid, this.sim);
  }

  public confirmBuildPlacement(): boolean {
    const type = this.state.buildModeType;
    if (!type) return false;
    const b = this.sim.placeBuilding(0, type, this.state.buildTileX, this.state.buildTileZ, Array.from(this.state.unitIds));
    if (b) {
      this.cancelBuildMode();
      return true;
    }
    return false;
  }

  public pruneDeadSelections(): void {
    let changed = false;
    for (const id of Array.from(this.state.unitIds)) {
      const u = this.sim.getUnitById(id);
      if (!u || u.state === 'dead' || u.state === 'garrisoned') {
        this.state.unitIds.delete(id);
        changed = true;
      }
    }
    if (this.state.buildingId !== null) {
      const b = this.sim.getBuildingById(this.state.buildingId);
      if (!b || b.hp <= 0) {
        this.state.buildingId = null;
        changed = true;
      }
    }
    if (changed) this.cb.onSelectionChanged();
  }
}
