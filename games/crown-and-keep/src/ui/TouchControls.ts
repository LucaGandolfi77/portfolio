import { slotFromKeyCode } from '../core/controlGroups';
import type { GameState } from '../core/uiTypes';
import type { CameraRig } from '../render/CameraRig';

export interface TouchGame {
  readonly state: GameState;
  readonly marqueeMode: boolean;
  readonly cameraRig: CameraRig;
  tapAt(screenX: number, screenY: number): void;
  marqueeSelect(left: number, top: number, right: number, bottom: number): void;
  cancelModes(): void;
  togglePause(): void;
  cycleIdleVillager(): void;
  selectAllMilitary(): void;
  assignGroup(slot: number, add?: boolean): void;
  recallGroup(slot: number): void;
  toggleAttackMove(): void;
  toggleMarquee(): void;
  stopSelected(): void;
  focusOnTownCenter(): void;
  visibleUnitPositions(): Array<{ id: number; x: number; y: number }>;
}

interface PointerState {
  x: number;
  y: number;
}

type Gesture = 'none' | 'tap' | 'pan' | 'marquee' | 'pinch' | 'wait';

/** Pointer Events camera / selection controller. Multi-touch safe, no page scrolling or zoom. */
export class TouchControls {
  private readonly element: HTMLElement;
  private readonly game: TouchGame;
  private readonly pointers = new Map<number, PointerState>();
  private readonly selectionBox: HTMLDivElement;
  private gesture: Gesture = 'none';
  private primaryId = -1;
  private startX = 0;
  private startY = 0;
  private lastX = 0;
  private lastY = 0;
  private lastTime = 0;
  private startTime = 0;
  private moved = false;
  private pinchDistance = 0;
  private velocityX = 0;
  private velocityY = 0;
  private suppressUntil = 0;
  private keys = new Set<string>();
  private disposed = false;

  constructor(element: HTMLElement, game: TouchGame) {
    this.element = element;
    this.game = game;
    this.selectionBox = document.createElement('div');
    this.selectionBox.className = 'marquee-box';
    this.selectionBox.hidden = true;
    document.body.appendChild(this.selectionBox);
    this.bind();
  }

  private get inputAllowed(): boolean {
    if (this.game.state !== 'playing') return false;
    if (window.innerHeight > window.innerWidth * 1.02) return false;
    return true;
  }

  private bind(): void {
    const options: AddEventListenerOptions = { passive: false };
    this.element.addEventListener('pointerdown', this.onPointerDown, options);
    this.element.addEventListener('pointermove', this.onPointerMove, options);
    this.element.addEventListener('pointerup', this.onPointerUp, options);
    this.element.addEventListener('pointercancel', this.onPointerUp, options);
    this.element.addEventListener('wheel', this.onWheel, options);
    this.element.addEventListener('contextmenu', (event) => event.preventDefault());
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.clearKeys);
  }

  private onPointerDown = (event: PointerEvent): void => {
    if (!this.inputAllowed) return;
    event.preventDefault();
    try {
      this.element.setPointerCapture(event.pointerId);
    } catch {
      // Ignore.
    }
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    this.keys.clear();
    if (this.pointers.size === 1) {
      this.primaryId = event.pointerId;
      this.startX = event.clientX;
      this.startY = event.clientY;
      this.lastX = event.clientX;
      this.lastY = event.clientY;
      this.lastTime = performance.now();
      this.startTime = performance.now();
      this.moved = false;
      this.velocityX = 0;
      this.velocityY = 0;
      this.gesture = this.game.marqueeMode ? 'marquee' : 'tap';
      this.game.cameraRig.startPan();
    } else if (this.pointers.size === 2) {
      this.gesture = 'pinch';
      this.suppressUntil = performance.now() + 320;
      this.hideSelectionBox();
      const [a, b] = [...this.pointers.values()];
      if (a && b) this.pinchDistance = Math.hypot(a.x - b.x, a.y - b.y);
    }
  };

  private onPointerMove = (event: PointerEvent): void => {
    if (!this.pointers.has(event.pointerId)) return;
    event.preventDefault();
    const previous = this.pointers.get(event.pointerId)!;
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (this.gesture === 'pinch' && this.pointers.size >= 2) {
      if (!this.inputAllowed) return;
      const [a, b] = [...this.pointers.values()];
      if (!a || !b) return;
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      if (this.pinchDistance > 0 && distance > 0) {
        this.game.cameraRig.zoomBy(distance / this.pinchDistance);
      }
      this.pinchDistance = distance;
      return;
    }

    if (event.pointerId !== this.primaryId) return;
    const totalMove = Math.hypot(event.clientX - this.startX, event.clientY - this.startY);
    if (totalMove > 9) this.moved = true;

    if (this.gesture === 'marquee') {
      if (this.moved) this.updateSelectionBox(this.startX, this.startY, event.clientX, event.clientY);
      this.lastX = event.clientX;
      this.lastY = event.clientY;
      return;
    }

    if (this.gesture === 'tap' && totalMove > 11) this.gesture = 'pan';

    if (this.gesture === 'pan') {
      const dx = event.clientX - previous.x;
      const dy = event.clientY - previous.y;
      this.game.cameraRig.panByScreen(dx, dy);
      const now = performance.now();
      const elapsed = Math.max(1, now - this.lastTime) / 1000;
      const blend = 0.55;
      this.velocityX = this.velocityX * (1 - blend) + (dx / elapsed) * blend;
      this.velocityY = this.velocityY * (1 - blend) + (dy / elapsed) * blend;
      this.lastX = event.clientX;
      this.lastY = event.clientY;
      this.lastTime = now;
    }
  };

  private onPointerUp = (event: PointerEvent): void => {
    if (!this.pointers.has(event.pointerId)) return;
    event.preventDefault();
    const pointer = this.pointers.get(event.pointerId)!;
    this.pointers.delete(event.pointerId);
    try {
      this.element.releasePointerCapture(event.pointerId);
    } catch {
      // Ignore.
    }
    const now = performance.now();

    if (this.gesture === 'pinch') {
      if (this.pointers.size < 2) {
        this.gesture = this.pointers.size === 0 ? 'none' : 'wait';
        this.suppressUntil = now + 260;
      }
      if (this.pointers.size === 0) this.gesture = 'none';
      this.hideSelectionBox();
      return;
    }

    if (event.pointerId !== this.primaryId) {
      if (this.pointers.size === 0) this.gesture = 'none';
      return;
    }

    if (this.gesture === 'marquee' && this.moved) {
      this.hideSelectionBox();
      this.game.marqueeSelect(
        Math.min(this.startX, pointer.x),
        Math.min(this.startY, pointer.y),
        Math.max(this.startX, pointer.x),
        Math.max(this.startY, pointer.y),
      );
    } else if (this.gesture === 'pan') {
      if (now - this.lastTime < 110) {
        this.game.cameraRig.fling(this.velocityX * 0.9, this.velocityY * 0.9);
      }
    } else if (this.gesture === 'tap' && now - this.startTime < 520 && !this.moved && now > this.suppressUntil) {
      const rect = this.element.getBoundingClientRect();
      this.game.tapAt(pointer.x - rect.left, pointer.y - rect.top);
    }
    this.hideSelectionBox();
    this.primaryId = -1;
    if (this.pointers.size === 0) this.gesture = 'none';
  };

  private onWheel = (event: WheelEvent): void => {
    if (!this.inputAllowed) return;
    event.preventDefault();
    const factor = event.deltaY < 0 ? 1.12 : 1 / 1.12;
    this.game.cameraRig.zoomBy(factor);
  };

  private updateSelectionBox(ax: number, ay: number, bx: number, by: number): void {
    const left = Math.min(ax, bx);
    const top = Math.min(ay, by);
    this.selectionBox.hidden = false;
    this.selectionBox.style.left = `${left}px`;
    this.selectionBox.style.top = `${top}px`;
    this.selectionBox.style.width = `${Math.abs(bx - ax)}px`;
    this.selectionBox.style.height = `${Math.abs(by - ay)}px`;
  }

  private hideSelectionBox(): void {
    this.selectionBox.hidden = true;
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    const target = event.target as HTMLElement | null;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
    if (event.repeat) return;
    const slot = slotFromKeyCode(event.code);
    if (slot > 0 && this.inputAllowed) {
      // Digits recall a group. Shift/Ctrl/Cmd+digit assigns it, Alt+digit adds to it.
      event.preventDefault();
      if (event.ctrlKey || event.metaKey || event.shiftKey) this.game.assignGroup(slot, false);
      else if (event.altKey) this.game.assignGroup(slot, true);
      else this.game.recallGroup(slot);
      return;
    }
    if (event.ctrlKey || event.metaKey) {
      if (event.code === 'KeyA' && this.inputAllowed) {
        event.preventDefault();
        this.game.selectAllMilitary();
      }
      return;
    }
    this.keys.add(event.code);
    switch (event.code) {
      case 'KeyE':
        if (this.inputAllowed) this.game.selectAllMilitary();
        break;
      case 'Space':
        event.preventDefault();
        this.game.togglePause();
        break;
      case 'Escape':
        this.game.cancelModes();
        break;
      case 'KeyQ':
        this.game.cycleIdleVillager();
        break;
      case 'KeyV':
        this.game.toggleMarquee();
        break;
      case 'KeyM':
        this.game.toggleAttackMove();
        break;
      case 'KeyX':
        this.game.stopSelected();
        break;
      case 'KeyH':
        this.game.focusOnTownCenter();
        break;
      case 'Delete':
        this.game.stopSelected();
        break;
      case 'Equal':
      case 'NumpadAdd':
        this.game.cameraRig.zoomBy(1.12);
        break;
      case 'Minus':
      case 'NumpadSubtract':
        this.game.cameraRig.zoomBy(1 / 1.12);
        break;
      default:
        break;
    }
  };

  private onKeyUp = (event: KeyboardEvent): void => {
    this.keys.delete(event.code);
  };

  private clearKeys = (): void => {
    this.keys.clear();
  };

  update(dt: number): void {
    if (!this.inputAllowed || this.keys.size === 0) return;
    let dx = 0;
    let dy = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) dx -= 640 * dt;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) dx += 640 * dt;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) dy -= 640 * dt;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) dy += 640 * dt;
    if (dx !== 0 || dy !== 0) this.game.cameraRig.panByScreen(dx, dy);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.element.removeEventListener('pointerdown', this.onPointerDown);
    this.element.removeEventListener('pointermove', this.onPointerMove);
    this.element.removeEventListener('pointerup', this.onPointerUp);
    this.element.removeEventListener('pointercancel', this.onPointerUp);
    this.element.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.selectionBox.remove();
  }
}
