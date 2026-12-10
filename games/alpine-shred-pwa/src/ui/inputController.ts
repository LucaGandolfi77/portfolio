import { GrabType, InputState } from '../types';

/**
 * Low-Latency Dual-Thumb Multi-Touch Input Controller (Pointer Events) + Desktop Keyboard.
 * Guarantees independent pointerId tracking for left thumb steering/air-rotation/balance
 * and right thumb Ollie Charge, Grabs, and Adrenaline Boost.
 */
export class InputController {
  private readonly leftZone: HTMLElement;
  private readonly joyBase: HTMLElement;
  private readonly joyKnob: HTMLElement;
  private readonly jumpBtn: HTMLElement;
  private readonly boostBtn: HTMLElement;
  private readonly grabBtns: HTMLElement[];

  private joyPointerId: number | null = null;
  private joyOriginX = 0;
  private joyOriginY = 0;
  private readonly joyMaxRadius = 46;

  private touchSteerX = 0;
  private touchSteerY = 0;
  private touchJumpHeld = false;
  private touchBoostHeld = false;
  private touchGrab: GrabType = 'none';

  private jumpPointerId: number | null = null;
  private boostPointerId: number | null = null;
  private grabPointerId: number | null = null;

  private keys = new Set<string>();
  private prevJumpHeld = false;

  public onFirstGesture?: () => void;
  public onPauseKey?: () => void;

  constructor() {
    this.leftZone = document.getElementById('left-zone')!;
    this.joyBase = document.getElementById('joystick-base')!;
    this.joyKnob = document.getElementById('joystick-knob')!;
    this.jumpBtn = document.getElementById('btn-jump')!;
    this.boostBtn = document.getElementById('btn-boost')!;
    this.grabBtns = Array.from(document.querySelectorAll<HTMLElement>('.trick-btn'));

    this.bindTouchEvents();
    this.bindKeyboardEvents();
  }

  private bindTouchEvents(): void {
    // Left Thumb Floating Virtual Joystick
    this.leftZone.addEventListener('pointerdown', (e) => {
      if (this.joyPointerId !== null) return;
      this.onFirstGesture?.();
      this.joyPointerId = e.pointerId;
      this.leftZone.setPointerCapture(e.pointerId);

      const rect = this.leftZone.getBoundingClientRect();
      this.joyOriginX = e.clientX;
      this.joyOriginY = e.clientY;

      // Float joystick base ergonomically right where the thumb lands
      const relX = Math.max(66, Math.min(rect.width - 70, e.clientX - rect.left));
      const relY = Math.max(66, Math.min(rect.height - 70, e.clientY - rect.top));
      this.joyBase.style.left = `${relX - 64}px`;
      this.joyBase.style.bottom = 'auto';
      this.joyBase.style.top = `${relY - 64}px`;
      this.joyKnob.style.transform = 'translate(0px, 0px)';
      this.touchSteerX = 0;
      this.touchSteerY = 0;
    });

    this.leftZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.joyPointerId) return;
      const dx = e.clientX - this.joyOriginX;
      const dy = e.clientY - this.joyOriginY;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(this.joyMaxRadius, dist);
      const ang = Math.atan2(dy, dx);
      const nx = dist > 1 ? (Math.cos(ang) * clamped) / this.joyMaxRadius : 0;
      const ny = dist > 1 ? (Math.sin(ang) * clamped) / this.joyMaxRadius : 0;

      this.joyKnob.style.transform = `translate(${nx * this.joyMaxRadius}px, ${ny * this.joyMaxRadius}px)`;
      this.touchSteerX = nx;
      this.touchSteerY = -ny; // Up on screen = +1 (Tuck / Frontflip)
    });

    const releaseJoy = (e: PointerEvent) => {
      if (e.pointerId !== this.joyPointerId) return;
      this.joyPointerId = null;
      this.touchSteerX = 0;
      this.touchSteerY = 0;
      this.joyKnob.style.transform = 'translate(0px, 0px)';
    };
    this.leftZone.addEventListener('pointerup', releaseJoy);
    this.leftZone.addEventListener('pointercancel', releaseJoy);

    // Right Thumb: Ollie Charge Button (Hold -> Crouch, Release -> Pop)
    this.jumpBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.onFirstGesture?.();
      this.jumpPointerId = e.pointerId;
      this.jumpBtn.setPointerCapture(e.pointerId);
      this.touchJumpHeld = true;
      this.jumpBtn.classList.add('charging');
    });
    const releaseJump = (e: PointerEvent) => {
      if (e.pointerId !== this.jumpPointerId) return;
      this.jumpPointerId = null;
      this.touchJumpHeld = false;
      this.jumpBtn.classList.remove('charging');
    };
    this.jumpBtn.addEventListener('pointerup', releaseJump);
    this.jumpBtn.addEventListener('pointercancel', releaseJump);

    // Right Thumb: Adrenaline Boost Button
    this.boostBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.onFirstGesture?.();
      this.boostPointerId = e.pointerId;
      this.boostBtn.setPointerCapture(e.pointerId);
      this.touchBoostHeld = true;
    });
    const releaseBoost = (e: PointerEvent) => {
      if (e.pointerId !== this.boostPointerId) return;
      this.boostPointerId = null;
      this.touchBoostHeld = false;
    };
    this.boostBtn.addEventListener('pointerup', releaseBoost);
    this.boostBtn.addEventListener('pointercancel', releaseBoost);

    // Right Thumb: Dedicated Grab Buttons (Indy / Method / Tail)
    for (const btn of this.grabBtns) {
      const grab = (btn.dataset.grab as GrabType) || 'indy';
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.onFirstGesture?.();
        this.grabPointerId = e.pointerId;
        btn.setPointerCapture(e.pointerId);
        this.touchGrab = grab;
        btn.classList.add('active');
      });
      const releaseGrab = (e: PointerEvent) => {
        if (e.pointerId !== this.grabPointerId) return;
        this.grabPointerId = null;
        this.touchGrab = 'none';
        btn.classList.remove('active');
      };
      btn.addEventListener('pointerup', releaseGrab);
      btn.addEventListener('pointercancel', releaseGrab);
    }
  }

  private bindKeyboardEvents(): void {
    window.addEventListener('keydown', (e) => {
      this.onFirstGesture?.();
      if (e.code === 'Escape' || e.code === 'KeyP') {
        this.onPauseKey?.();
        return;
      }
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      this.keys.add(e.code);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.touchSteerX = 0;
      this.touchSteerY = 0;
      this.touchJumpHeld = false;
      this.touchBoostHeld = false;
      this.touchGrab = 'none';
    });
  }

  public sample(): InputState {
    let kbX = 0;
    let kbY = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) kbX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) kbX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) kbY += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) kbY -= 1;

    const steerX = Math.max(-1, Math.min(1, kbX !== 0 ? kbX : this.touchSteerX));
    const steerY = Math.max(-1, Math.min(1, kbY !== 0 ? kbY : this.touchSteerY));

    const jumpHeld = this.touchJumpHeld || this.keys.has('Space');
    const jumpPressed = jumpHeld && !this.prevJumpHeld;
    const jumpReleased = !jumpHeld && this.prevJumpHeld;
    this.prevJumpHeld = jumpHeld;

    let grab: GrabType = this.touchGrab;
    if (grab === 'none') {
      if (this.keys.has('KeyJ')) grab = 'indy';
      else if (this.keys.has('KeyK')) grab = 'method';
      else if (this.keys.has('KeyL')) grab = 'tail';
    }

    const boostHeld = this.touchBoostHeld || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');

    return {
      steerX,
      steerY,
      jumpHeld,
      jumpPressed,
      jumpReleased,
      grab,
      boostHeld
    };
  }
}
