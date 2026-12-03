import * as THREE from 'three';
import { BUILDINGS, UNITS } from '../data/factions';
import { BattleRenderer } from '../render/BattleRenderer';
import { SimWorld } from '../sim/SimWorld';

export interface InputCallbacks {
  onSelectionChange: () => void;
  onTogglePause: () => void;
  onToggleSlowMo: () => void;
  onOpenRadial: (screenX: number, screenY: number, worldX: number, worldZ: number) => void;
}

export class BattleInput {
  readonly selectedSquadIds = new Set<number>();
  lassoMode = false;
  attackMoveArmed = false;
  dropPodArmed = false;
  heroAbilityArmed = false;
  buildPendingTemplateId: string | null = null;

  private readonly keys = new Set<string>();
  private readonly controlGroups = new Map<number, number[]>();
  private readonly canvas: HTMLCanvasElement;
  private readonly playerId: number;
  private readonly world: SimWorld;
  private readonly renderer: BattleRenderer;
  private readonly cb: InputCallbacks;

  private pointers = new Map<number, { x: number; y: number }>();
  private dragStart: { x: number; y: number } | null = null;
  private isDraggingCamera = false;
  private isBoxSelecting = false;
  private lastPinchDist = 0;
  private longPressTimer: number | null = null;
  private marqueeEl: HTMLDivElement;

  constructor(
    canvas: HTMLCanvasElement,
    playerId: number,
    world: SimWorld,
    renderer: BattleRenderer,
    cb: InputCallbacks,
  ) {
    this.canvas = canvas;
    this.playerId = playerId;
    this.world = world;
    this.renderer = renderer;
    this.cb = cb;

    this.marqueeEl = document.createElement('div');
    this.marqueeEl.style.cssText =
      'position:fixed;border:1.5px solid #38bdf8;background:rgba(56,189,248,0.16);pointer-events:none;display:none;z-index:20;';
    document.body.appendChild(this.marqueeEl);

    this.bindEvents();
  }

  private bindEvents(): void {
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    this.canvas.addEventListener('wheel', this.onWheel, { passive: false });
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
  }

  private clearLongPress(): void {
    if (this.longPressTimer !== null) {
      window.clearTimeout(this.longPressTimer);
      this.longPressTimer = null;
    }
  }

  private onPointerDown = (e: PointerEvent): void => {
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (this.pointers.size === 2) {
      this.clearLongPress();
      const pts = [...this.pointers.values()];
      this.lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      return;
    }

    if (e.button === 2) {
      if (this.buildPendingTemplateId) {
        this.buildPendingTemplateId = null;
        this.renderer.setGhostPreview(false);
        this.cb.onSelectionChange();
        return;
      }
      const hit = this.renderer.raycastGround(e.clientX, e.clientY);
      if (hit) this.issueSmartOrder(hit.x, hit.z);
      return;
    }

    this.dragStart = { x: e.clientX, y: e.clientY };
    this.isDraggingCamera = false;
    this.isBoxSelecting = false;

    if (e.pointerType === 'touch' && !this.buildPendingTemplateId) {
      this.longPressTimer = window.setTimeout(() => {
        if (!this.isDraggingCamera && this.dragStart) {
          const hit = this.renderer.raycastGround(this.dragStart.x, this.dragStart.y);
          if (hit) this.cb.onOpenRadial(this.dragStart.x, this.dragStart.y, hit.x, hit.z);
        }
      }, 320);
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.buildPendingTemplateId && e.pointerType === 'mouse') {
      const hit = this.renderer.raycastGround(e.clientX, e.clientY);
      if (hit) {
        this.renderer.setGhostPreview(true, hit.x, hit.z, true);
      }
    }

    if (!this.pointers.has(e.pointerId)) return;
    const prev = this.pointers.get(e.pointerId)!;
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (this.pointers.size === 2) {
      const pts = [...this.pointers.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const delta = this.lastPinchDist - dist;
      this.lastPinchDist = dist;
      this.renderer.camDist = Math.max(16, Math.min(58, this.renderer.camDist + delta * 0.08));
      return;
    }

    if (!this.dragStart) return;
    const moved = Math.hypot(e.clientX - this.dragStart.x, e.clientY - this.dragStart.y);
    if (moved < 8) return;
    this.clearLongPress();

    if (e.pointerType === 'mouse' && !this.lassoMode && !e.shiftKey && !this.buildPendingTemplateId) {
      this.isBoxSelecting = true;
      const left = Math.min(this.dragStart.x, e.clientX);
      const top = Math.min(this.dragStart.y, e.clientY);
      const w = Math.abs(e.clientX - this.dragStart.x);
      const h = Math.abs(e.clientY - this.dragStart.y);
      this.marqueeEl.style.display = 'block';
      this.marqueeEl.style.left = `${left}px`;
      this.marqueeEl.style.top = `${top}px`;
      this.marqueeEl.style.width = `${w}px`;
      this.marqueeEl.style.height = `${h}px`;
    } else {
      this.isDraggingCamera = true;
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      const panScale = this.renderer.camDist * 0.0022;
      this.renderer.camTarget.x -= dx * panScale;
      this.renderer.camTarget.z -= dy * panScale;
      this.clampCamera();
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    this.clearLongPress();
    this.pointers.delete(e.pointerId);

    if (this.isBoxSelecting && this.dragStart) {
      this.marqueeEl.style.display = 'none';
      this.selectInScreenBox(this.dragStart.x, this.dragStart.y, e.clientX, e.clientY);
      this.isBoxSelecting = false;
      this.dragStart = null;
      return;
    }

    if (!this.isDraggingCamera && this.dragStart && e.button === 0) {
      const hit = this.renderer.raycastGround(e.clientX, e.clientY);
      if (hit) this.handleTapOrClick(hit.x, hit.z, e.pointerType === 'touch', e.shiftKey);
    }

    this.isDraggingCamera = false;
    this.dragStart = null;
  };

  private handleTapOrClick(wx: number, wz: number, isTouch: boolean, shiftKey: boolean): void {
    if (this.buildPendingTemplateId) {
      this.world.buildStructure(this.playerId, this.buildPendingTemplateId, wx, wz);
      this.buildPendingTemplateId = null;
      this.renderer.setGhostPreview(false);
      this.cb.onSelectionChange();
      return;
    }

    if (this.heroAbilityArmed) {
      this.world.triggerHeroAbility(this.playerId, wx, wz);
      this.heroAbilityArmed = false;
      this.cb.onSelectionChange();
      return;
    }

    if (this.dropPodArmed) {
      this.world.triggerDropAbility(this.playerId, wx, wz);
      this.dropPodArmed = false;
      this.cb.onSelectionChange();
      return;
    }

    if (this.attackMoveArmed && this.selectedSquadIds.size > 0) {
      this.world.moveSquads(this.playerId, [...this.selectedSquadIds], wx, wz, true);
      this.renderer.showOrderMarker(wx, wz, 'attack');
      this.attackMoveArmed = false;
      this.cb.onSelectionChange();
      return;
    }

    const friendly = this.world.squads.find(
      (s) => s.playerId === this.playerId && Math.hypot(s.x - wx, s.z - wz) <= 2.4,
    );
    if (friendly) {
      if (!shiftKey && !this.lassoMode) this.selectedSquadIds.clear();
      this.selectedSquadIds.add(friendly.id);
      this.cb.onSelectionChange();
      return;
    }

    if (isTouch && this.selectedSquadIds.size > 0) {
      this.issueSmartOrder(wx, wz);
    } else if (!isTouch && !shiftKey) {
      this.selectedSquadIds.clear();
      this.cb.onSelectionChange();
    }
  }

  issueSmartOrder(wx: number, wz: number): void {
    const ids = [...this.selectedSquadIds];
    if (ids.length === 0) return;

    const enemySq = this.world.squads.find(
      (s) => !this.world.areAllies(this.playerId, s.playerId) && Math.hypot(s.x - wx, s.z - wz) <= 2.8,
    );
    if (enemySq) {
      this.world.attackTarget(this.playerId, ids, enemySq.id);
      this.renderer.showOrderMarker(enemySq.x, enemySq.z, 'attack');
      return;
    }

    const enemyB = this.world.buildings.find(
      (b) => !this.world.areAllies(this.playerId, b.playerId) && Math.hypot(b.x - wx, b.z - wz) <= BUILDINGS[b.templateId].radius + 1.5,
    );
    if (enemyB) {
      this.world.attackTarget(this.playerId, ids, enemyB.id);
      this.renderer.showOrderMarker(enemyB.x, enemyB.z, 'attack');
      return;
    }

    const pt = this.world.points.find(
      (sp) => (sp.ownerId === null || !this.world.areAllies(this.playerId, sp.ownerId)) && Math.hypot(sp.x - wx, sp.z - wz) <= 3.6,
    );
    if (pt) {
      this.world.capturePoint(this.playerId, ids, pt.id);
      this.renderer.showOrderMarker(pt.x, pt.z, 'capture');
      return;
    }

    this.world.moveSquads(this.playerId, ids, wx, wz, false);
    this.renderer.showOrderMarker(wx, wz, 'move');
  }

  private selectInScreenBox(x1: number, y1: number, x2: number, y2: number): void {
    const minX = Math.min(x1, x2);
    const maxX = Math.max(x1, x2);
    const minY = Math.min(y1, y2);
    const maxY = Math.max(y1, y2);
    this.selectedSquadIds.clear();

    const v = new THREE.Vector3();
    for (const sq of this.world.squads) {
      if (sq.playerId !== this.playerId) continue;
      v.set(sq.x, UNITS[sq.templateId].domain === 'air' ? 6.4 : 0.8, sq.z).project(this.renderer.camera);
      const sx = (v.x * 0.5 + 0.5) * window.innerWidth;
      const sy = (-v.y * 0.5 + 0.5) * window.innerHeight;
      if (sx >= minX && sx <= maxX && sy >= minY && sy <= maxY) {
        this.selectedSquadIds.add(sq.id);
      }
    }
    this.cb.onSelectionChange();
  }

  private onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    this.renderer.camDist = Math.max(16, Math.min(58, this.renderer.camDist + e.deltaY * 0.03));
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    this.keys.add(e.code);
    if (e.code === 'Escape') {
      if (this.buildPendingTemplateId) {
        this.buildPendingTemplateId = null;
        this.renderer.setGhostPreview(false);
        this.cb.onSelectionChange();
      } else {
        this.cb.onTogglePause();
      }
    } else if (e.code === 'Space') {
      e.preventDefault();
      this.cb.onToggleSlowMo();
    } else if (e.code === 'KeyA') {
      this.attackMoveArmed = !this.attackMoveArmed;
      this.cb.onSelectionChange();
    } else if (e.code === 'KeyX' && this.selectedSquadIds.size > 0) {
      this.world.retreatSquads(this.playerId, [...this.selectedSquadIds]);
    } else if (e.code === 'KeyS' && this.selectedSquadIds.size > 0) {
      for (const sid of this.selectedSquadIds) {
        const sq = this.world.squads.find((s) => s.id === sid);
        if (sq) sq.order = { kind: 'idle' };
      }
    } else if (e.code === 'KeyF' && this.selectedSquadIds.size > 0) {
      const first = this.world.squads.find((s) => this.selectedSquadIds.has(s.id));
      const next = first?.stance === 'ranged' ? 'assault' : first?.stance === 'assault' ? 'hold' : 'ranged';
      this.world.setStance(this.playerId, [...this.selectedSquadIds], next);
      this.cb.onSelectionChange();
    } else if (e.code.startsWith('Digit')) {
      const n = Number(e.code.replace('Digit', ''));
      if (n >= 1 && n <= 4) {
        if (e.ctrlKey || e.metaKey) {
          this.controlGroups.set(n, [...this.selectedSquadIds]);
        } else {
          const grp = this.controlGroups.get(n);
          if (grp) {
            this.selectedSquadIds.clear();
            for (const id of grp) {
              if (this.world.squads.some((s) => s.id === id)) this.selectedSquadIds.add(id);
            }
            this.cb.onSelectionChange();
          }
        }
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  updateCameraKeyboard(dt: number): void {
    const speed = 28 * dt;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) this.renderer.camTarget.z -= speed;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) this.renderer.camTarget.z += speed;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) this.renderer.camTarget.x -= speed;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) this.renderer.camTarget.x += speed;
    this.clampCamera();
  }

  private clampCamera(): void {
    const hw = this.world.map.width * 0.48;
    const hh = this.world.map.height * 0.48;
    this.renderer.camTarget.x = Math.max(-hw, Math.min(hw, this.renderer.camTarget.x));
    this.renderer.camTarget.z = Math.max(-hh, Math.min(hh, this.renderer.camTarget.z));
  }

  dispose(): void {
    this.marqueeEl.remove();
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    this.canvas.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
  }
}
