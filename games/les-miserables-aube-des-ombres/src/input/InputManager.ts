import * as THREE from 'three';
import type { AspectId } from '../data/types';

export interface PlayerInputState {
  moveX: number;
  moveZ: number;
  aimX: number;
  aimZ: number;
  hasAim: boolean;
  attackHeld: boolean;
  attackJustPressed: boolean;
  dashJustPressed: boolean;
  specialJustPressed: boolean;
  interactJustPressed: boolean;
  aspectSelect: AspectId | null;
  cycleAspectJustPressed: boolean;
}

function emptyInput(): PlayerInputState {
  return {
    moveX: 0,
    moveZ: 0,
    aimX: 0,
    aimZ: 1,
    hasAim: false,
    attackHeld: false,
    attackJustPressed: false,
    dashJustPressed: false,
    specialJustPressed: false,
    interactJustPressed: false,
    aspectSelect: null,
    cycleAspectJustPressed: false,
  };
}

/** Zona morta radiale per stick analogici: restituisce x,y normalizzati in [-1,1]. */
export function applyDeadzone(x: number, y: number, deadzone = 0.22): { x: number; y: number; active: boolean } {
  const len = Math.hypot(x, y);
  if (len <= deadzone || !Number.isFinite(len)) return { x: 0, y: 0, active: false };
  const scaled = Math.min(1, (len - deadzone) / (1 - deadzone)) / len;
  return { x: x * scaled, y: y * scaled, active: true };
}

/**
 * Input unificato per due giocatori locali + touch:
 * - P1: WASD + mouse (mira/clic) · Shift/clic destro scatto · E preghiera · F interagisci · 1/2/3/Q/Tab luce
 * - P2: frecce + Invio/Shift destro attacco · Comma/Ctrl destro scatto · Slash preghiera · Quote interagisci · Backslash luce
 * - Gamepad 0/1: stick sinistro movimento, stick destro mira, RT/A attacco, RB/B scatto, X preghiera, Y interagisci, LB/LT luce, Start pausa
 * - Touch: lo stato è scritto dall'interfaccia in `touchState` (doppio stick + pulsanti).
 */
export class InputManager {
  private readonly keys = new Set<string>();
  private readonly justPressed = new Set<string>();
  private mouseDown = false;
  private mouseJustPressed = false;
  private rightClickPulse = false;
  private wheelPulse = false;
  readonly mouseClient = { x: 0, y: 0, moved: false };
  private readonly prevPad: Array<Set<number>> = [new Set(), new Set()];
  private readonly target: HTMLElement;

  readonly touchState = {
    moveX: 0,
    moveZ: 0,
    aimX: 0,
    aimZ: 0,
    attackHeld: false,
    attackPulse: false,
    dashPulse: false,
    specialPulse: false,
    interactPulse: false,
    cycleAspectPulse: false,
  };

  constructor(target: HTMLElement) {
    this.target = target;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    target.addEventListener('mousemove', this.onMouseMove);
    target.addEventListener('mousedown', this.onMouseDown);
    target.addEventListener('wheel', this.onWheel, { passive: true });
    target.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('blur', this.onBlur);
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(event.code)) {
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (tag !== 'INPUT' && tag !== 'TEXTAREA') event.preventDefault();
    }
    if (!this.keys.has(event.code)) this.justPressed.add(event.code);
    this.keys.add(event.code);
  };

  private onKeyUp = (event: KeyboardEvent): void => {
    this.keys.delete(event.code);
  };

  private onMouseMove = (event: MouseEvent): void => {
    const rect = this.target.getBoundingClientRect();
    this.mouseClient.x = event.clientX - rect.left;
    this.mouseClient.y = event.clientY - rect.top;
    this.mouseClient.moved = true;
  };

  private onMouseDown = (event: MouseEvent): void => {
    if (event.button === 0) {
      this.mouseDown = true;
      this.mouseJustPressed = true;
    } else if (event.button === 2) {
      this.rightClickPulse = true;
    }
  };

  private onMouseUp = (): void => {
    this.mouseDown = false;
  };

  private onWheel = (event: WheelEvent): void => {
    if (Math.abs(event.deltaY) > 10) this.wheelPulse = true;
  };

  private onContextMenu = (event: Event): void => {
    event.preventDefault();
  };

  private onBlur = (): void => {
    this.keys.clear();
    this.mouseDown = false;
    this.touchState.moveX = 0;
    this.touchState.moveZ = 0;
    this.touchState.aimX = 0;
    this.touchState.aimZ = 0;
    this.touchState.attackHeld = false;
  };

  wasJustPressed(code: string): boolean {
    return this.justPressed.has(code);
  }

  wasAnyJustPressed(codes: string[]): boolean {
    return codes.some((code) => this.justPressed.has(code));
  }

  pollPlayer(playerIndex: 0 | 1, heroPos: THREE.Vector3, mouseWorld: THREE.Vector3 | null): PlayerInputState {
    const out = emptyInput();
    if (playerIndex === 0) {
      if (this.keys.has('KeyA')) out.moveX -= 1;
      if (this.keys.has('KeyD')) out.moveX += 1;
      if (this.keys.has('KeyW')) out.moveZ -= 1;
      if (this.keys.has('KeyS')) out.moveZ += 1;
      if (Math.hypot(this.touchState.moveX, this.touchState.moveZ) > 0.1) {
        out.moveX = this.touchState.moveX;
        out.moveZ = this.touchState.moveZ;
      }
      if (this.mouseClient.moved && mouseWorld) {
        const dx = mouseWorld.x - heroPos.x;
        const dz = mouseWorld.z - heroPos.z;
        const len = Math.hypot(dx, dz);
        if (len > 0.3) {
          out.aimX = dx / len;
          out.aimZ = dz / len;
          out.hasAim = true;
        }
      }
      if (Math.hypot(this.touchState.aimX, this.touchState.aimZ) > 0.2) {
        const len = Math.hypot(this.touchState.aimX, this.touchState.aimZ);
        out.aimX = this.touchState.aimX / len;
        out.aimZ = this.touchState.aimZ / len;
        out.hasAim = true;
      }
      out.attackHeld = this.mouseDown || this.keys.has('KeyJ') || this.touchState.attackHeld;
      out.attackJustPressed = this.mouseJustPressed || this.justPressed.has('KeyJ') || this.touchState.attackPulse;
      out.dashJustPressed =
        this.justPressed.has('ShiftLeft') || this.rightClickPulse || this.touchState.dashPulse;
      out.specialJustPressed =
        this.justPressed.has('KeyE') || this.justPressed.has('KeyK') || this.touchState.specialPulse;
      out.interactJustPressed = this.justPressed.has('KeyF') || this.touchState.interactPulse;
      out.cycleAspectJustPressed =
        this.justPressed.has('Tab') ||
        this.justPressed.has('KeyQ') ||
        this.justPressed.has('KeyR') ||
        this.wheelPulse ||
        this.touchState.cycleAspectPulse;
      if (this.justPressed.has('Digit1')) out.aspectSelect = 'flamme';
      else if (this.justPressed.has('Digit2')) out.aspectSelect = 'verite';
      else if (this.justPressed.has('Digit3')) out.aspectSelect = 'misericorde';
    } else {
      if (this.keys.has('ArrowLeft')) out.moveX -= 1;
      if (this.keys.has('ArrowRight')) out.moveX += 1;
      if (this.keys.has('ArrowUp')) out.moveZ -= 1;
      if (this.keys.has('ArrowDown')) out.moveZ += 1;
      out.attackHeld = this.keys.has('Enter') || this.keys.has('ShiftRight') || this.keys.has('Numpad1');
      out.attackJustPressed =
        this.justPressed.has('Enter') || this.justPressed.has('ShiftRight') || this.justPressed.has('Numpad1');
      out.dashJustPressed =
        this.justPressed.has('ControlRight') || this.justPressed.has('Comma') || this.justPressed.has('Numpad3');
      out.specialJustPressed = this.justPressed.has('Slash') || this.justPressed.has('Numpad2');
      out.interactJustPressed = this.justPressed.has('Quote') || this.justPressed.has('Semicolon');
      out.cycleAspectJustPressed = this.justPressed.has('Backslash') || this.justPressed.has('Numpad4');
    }

    // Gamepad: P1 usa il pad 0, P2 il pad 1 (standard mapping).
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads[playerIndex];
    if (pad) {
      const move = applyDeadzone(pad.axes[0] ?? 0, pad.axes[1] ?? 0, 0.22);
      if (move.active) {
        out.moveX = move.x;
        out.moveZ = move.y;
      }
      const aim = applyDeadzone(pad.axes[2] ?? 0, pad.axes[3] ?? 0, 0.3);
      if (aim.active) {
        const len = Math.hypot(aim.x, aim.y);
        out.aimX = aim.x / len;
        out.aimZ = aim.y / len;
        out.hasAim = true;
      }
      const pressedNow = new Set<number>();
      pad.buttons.forEach((button, index) => {
        if (button.pressed) pressedNow.add(index);
      });
      const previous = this.prevPad[playerIndex];
      const edge = (index: number): boolean => pressedNow.has(index) && !previous.has(index);
      const held = (index: number): boolean => pressedNow.has(index);
      const attackHeld = held(7) || held(0);
      if (attackHeld) out.attackHeld = true;
      if (edge(7) || edge(0)) out.attackJustPressed = true;
      if (edge(5) || edge(1)) out.dashJustPressed = true;
      if (edge(2)) out.specialJustPressed = true;
      if (edge(3)) out.interactJustPressed = true;
      if (edge(4) || edge(6)) out.cycleAspectJustPressed = true;
      this.prevPad[playerIndex] = pressedNow;
    }
    return out;
  }

  /** Deve essere chiamato a fine frame per azzerare i "just pressed". */
  endFrame(): void {
    this.justPressed.clear();
    this.mouseJustPressed = false;
    this.rightClickPulse = false;
    this.wheelPulse = false;
    this.touchState.attackPulse = false;
    this.touchState.dashPulse = false;
    this.touchState.specialPulse = false;
    this.touchState.interactPulse = false;
    this.touchState.cycleAspectPulse = false;
  }

  resetTransient(): void {
    this.keys.clear();
    this.justPressed.clear();
    this.mouseDown = false;
    this.mouseJustPressed = false;
    this.rightClickPulse = false;
    this.wheelPulse = false;
    this.touchState.attackPulse = false;
    this.touchState.dashPulse = false;
    this.touchState.specialPulse = false;
    this.touchState.interactPulse = false;
    this.touchState.cycleAspectPulse = false;
    this.touchState.moveX = 0;
    this.touchState.moveZ = 0;
    this.touchState.aimX = 0;
    this.touchState.aimZ = 0;
    this.touchState.attackHeld = false;
    this.prevPad.forEach((set) => set.clear());
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.target.removeEventListener('mousemove', this.onMouseMove);
    this.target.removeEventListener('mousedown', this.onMouseDown);
    this.target.removeEventListener('wheel', this.onWheel);
    this.target.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('blur', this.onBlur);
  }
}
