import type { CameraRig } from '../render/CameraRig';
import { slotFromKeyCode } from '../core/controlGroups';

export interface TouchGame {
  readonly accepting: boolean;
  /** The next drag frames units instead of moving the view. */
  readonly framing: boolean;
  readonly cameraRig: CameraRig;
  tapAt(x: number, y: number, order: boolean): void;
  /** A finger lands on the building being placed: from now on it follows the finger. */
  grabPlacement(x: number, y: number): boolean;
  dragPlacement(x: number, y: number): void;
  marqueeSelect(left: number, top: number, right: number, bottom: number): void;
  hapticTick(): void;
  cancelModes(): void;
  togglePause(): void;
  cycleIdleVillager(): void;
  selectAllMilitary(): void;
  assignGroup(slot: number, add?: boolean): void;
  recallGroup(slot: number): void;
  toggleAttackMove(): void;
  callPower(): void;
  stopSelected(): void;
  focusOnTownCenter(): void;
  openCheats(): void;
}

type Gesture = 'none' | 'tap' | 'pan' | 'frame' | 'place' | 'pinch' | 'spent';
const SLOP = 10;
const HOLD_MS = 280;

/**
 * One finger: tap, drag to pan, hold then drag to frame. Two fingers: pinch and pan together.
 * Mouse: left drag frames, right click orders, right or middle drag pans, wheel zooms at the pointer.
 */
export class TouchControls {
  private readonly pointers = new Map<number, { x: number; y: number }>();
  private readonly box = document.createElement('div');
  private gesture: Gesture = 'none';
  private primary = -1;
  private button = 0;
  private mouse = false;
  private startX = 0;
  private startY = 0;
  private lastTime = 0;
  private vx = 0;
  private vy = 0;
  private spread = 0;
  private midX = 0;
  private midY = 0;
  private hold = 0;
  private readonly keys = new Set<string>();

  constructor(
    private readonly element: HTMLElement,
    private readonly game: TouchGame,
  ) {
    this.box.className = 'frame-box';
    this.box.hidden = true;
    document.body.append(this.box);
    const active = { passive: false };
    element.addEventListener('pointerdown', this.down, active);
    element.addEventListener('pointermove', this.move, active);
    element.addEventListener('pointerup', this.up, active);
    element.addEventListener('pointercancel', this.cancel, active);
    element.addEventListener('wheel', this.wheel, active);
    element.addEventListener('contextmenu', (event) => event.preventDefault());
    window.addEventListener('keydown', this.keyDown);
    window.addEventListener('keyup', (event) => this.keys.delete(event.code));
    window.addEventListener('blur', () => this.reset());
  }

  private local(event: PointerEvent | WheelEvent): { x: number; y: number } {
    const rect = this.element.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  private reset(): void {
    this.keys.clear();
    this.pointers.clear();
    this.finish();
  }

  private finish(): void {
    window.clearTimeout(this.hold);
    this.box.hidden = true;
    this.gesture = 'none';
    this.primary = -1;
  }

  private down = (event: PointerEvent): void => {
    if (!this.game.accepting) return;
    event.preventDefault();
    try {
      this.element.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic pointers cannot be captured.
    }
    const p = this.local(event);
    this.pointers.set(event.pointerId, p);
    window.clearTimeout(this.hold);
    if (this.pointers.size === 2 && !this.mouse) {
      this.box.hidden = true;
      this.gesture = 'pinch';
      this.measure(true);
      return;
    }
    if (this.pointers.size > 1) return;
    this.primary = event.pointerId;
    this.mouse = event.pointerType === 'mouse';
    this.button = event.button;
    this.startX = p.x;
    this.startY = p.y;
    this.vx = this.vy = 0;
    this.lastTime = performance.now();
    this.game.cameraRig.startPan();
    if (this.button === 0 && this.game.grabPlacement(p.x, p.y)) {
      this.gesture = 'place';
      return;
    }
    this.gesture = this.game.framing && this.button === 0 ? 'frame' : 'tap';
    if (!this.mouse && this.gesture === 'tap')
      this.hold = window.setTimeout(() => {
        if (this.gesture !== 'tap') return;
        this.gesture = 'frame';
        this.game.hapticTick();
        this.drawBox(this.startX - 16, this.startY - 16, this.startX + 16, this.startY + 16);
      }, HOLD_MS);
  };

  private measure(first: boolean): void {
    const [a, b] = [...this.pointers.values()];
    if (!a || !b) return;
    const spread = Math.max(20, Math.hypot(a.x - b.x, a.y - b.y));
    const x = (a.x + b.x) / 2;
    const y = (a.y + b.y) / 2;
    if (!first) {
      const rig = this.game.cameraRig;
      rig.panByScreen(x - this.midX, y - this.midY);
      rig.zoomBy(spread / this.spread, x, y);
    }
    this.spread = spread;
    this.midX = x;
    this.midY = y;
  }

  private move = (event: PointerEvent): void => {
    const before = this.pointers.get(event.pointerId);
    if (!before) return;
    event.preventDefault();
    const p = this.local(event);
    this.pointers.set(event.pointerId, p);
    if (this.gesture === 'pinch') {
      this.measure(false);
      return;
    }
    if (event.pointerId !== this.primary) return;
    const far = Math.hypot(p.x - this.startX, p.y - this.startY) > (this.mouse ? 5 : SLOP);
    if (this.gesture === 'place') this.game.dragPlacement(p.x, p.y);
    else if (this.gesture === 'frame') {
      if (far) this.drawBox(this.startX, this.startY, p.x, p.y);
    } else if (this.gesture === 'tap' && far) {
      window.clearTimeout(this.hold);
      this.gesture = this.mouse && this.button === 0 ? 'frame' : 'pan';
    }
    if (this.gesture !== 'pan') return;
    const dx = p.x - before.x;
    const dy = p.y - before.y;
    this.game.cameraRig.panByScreen(dx, dy);
    const now = performance.now();
    const elapsed = Math.max(4, now - this.lastTime) / 1000;
    this.vx = this.vx * 0.5 + (dx / elapsed) * 0.5;
    this.vy = this.vy * 0.5 + (dy / elapsed) * 0.5;
    this.lastTime = now;
  };

  private up = (event: PointerEvent): void => {
    if (!this.pointers.delete(event.pointerId)) return;
    event.preventDefault();
    if (this.gesture === 'pinch') this.gesture = 'spent';
    if (event.pointerId === this.primary) {
      const p = this.local(event);
      if (this.gesture === 'tap') this.game.tapAt(p.x, p.y, this.button === 2);
      else if (this.gesture === 'pan' && performance.now() - this.lastTime < 90) this.game.cameraRig.fling(this.vx, this.vy);
      else if (this.gesture === 'frame') {
        if (Math.hypot(p.x - this.startX, p.y - this.startY) > SLOP) this.game.marqueeSelect(Math.min(this.startX, p.x), Math.min(this.startY, p.y), Math.max(this.startX, p.x), Math.max(this.startY, p.y));
        else this.game.tapAt(p.x, p.y, false);
      }
    }
    if (this.pointers.size === 0) this.finish();
  };

  /** The system took the finger (notification, home gesture): nothing is ordered. */
  private cancel = (event: PointerEvent): void => {
    this.pointers.delete(event.pointerId);
    if (this.pointers.size === 0) this.finish();
    else this.gesture = 'spent';
  };

  private wheel = (event: WheelEvent): void => {
    if (!this.game.accepting) return;
    event.preventDefault();
    const p = this.local(event);
    this.game.cameraRig.zoomBy(Math.exp(-Math.max(-120, Math.min(120, event.deltaY)) * 0.0016), p.x, p.y);
  };

  private drawBox(ax: number, ay: number, bx: number, by: number): void {
    const rect = this.element.getBoundingClientRect();
    this.box.hidden = false;
    this.box.style.cssText = `left:${rect.left + Math.min(ax, bx)}px;top:${rect.top + Math.min(ay, by)}px;width:${Math.abs(bx - ax)}px;height:${Math.abs(by - ay)}px`;
  }

  private keyDown = (event: KeyboardEvent): void => {
    if ((event.target as HTMLElement | null)?.closest?.('input,select,textarea')) return;
    if (event.code === 'Space' && !(event.target as HTMLElement | null)?.closest?.('button')) {
      event.preventDefault();
      if (!event.repeat) this.game.togglePause();
      return;
    }
    if (!this.game.accepting) return;
    if (event.code === 'Escape') {
      this.game.cancelModes();
      return;
    }
    const slot = slotFromKeyCode(event.code);
    if (slot > 0) {
      event.preventDefault();
      if (event.ctrlKey || event.metaKey || event.shiftKey) this.game.assignGroup(slot);
      else if (event.altKey) this.game.assignGroup(slot, true);
      else this.game.recallGroup(slot);
      return;
    }
    if (event.ctrlKey || event.metaKey) return;
    this.keys.add(event.code);
    if (event.repeat) return;
    if (event.code === 'KeyQ') this.game.cycleIdleVillager();
    else if (event.code === 'KeyE') this.game.selectAllMilitary();
    else if (event.code === 'KeyF') this.game.toggleAttackMove();
    else if (event.code === 'KeyR') this.game.callPower();
    else if (event.code === 'KeyX') this.game.stopSelected();
    else if (event.code === 'KeyH') this.game.focusOnTownCenter();
    else if (event.code === 'KeyC') this.game.openCheats();
    else if (event.code === 'Equal' || event.code === 'NumpadAdd') this.game.cameraRig.zoomBy(1.15);
    else if (event.code === 'Minus' || event.code === 'NumpadSubtract') this.game.cameraRig.zoomBy(1 / 1.15);
  };

  update(dt: number): void {
    if (!this.game.accepting || this.keys.size === 0) return;
    const held = (...codes: string[]) => codes.some((code) => this.keys.has(code));
    const step = 760 * dt;
    const dx = (held('KeyA', 'ArrowLeft') ? step : 0) - (held('KeyD', 'ArrowRight') ? step : 0);
    const dy = (held('KeyW', 'ArrowUp') ? step : 0) - (held('KeyS', 'ArrowDown') ? step : 0);
    if (dx || dy) this.game.cameraRig.panByScreen(dx, dy);
  }
}
