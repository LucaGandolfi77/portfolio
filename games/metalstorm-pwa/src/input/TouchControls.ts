import { FlightInput } from '../types/game';

export interface ControlCallbacks {
  onFirstInteraction: () => void;
  onCycleTarget: () => void;
  onAfterburnerStart: () => void;
}

/**
 * Dual-Thumb Multi-Touch Pointer Events Controller + Seamless Desktop Keyboard Fallback
 * - Left zone: floating virtual joystick (independent pointerId) + Afterburner & Airbrake buttons
 * - Right zone: Cannon, Missile, Flare, and Target Cycle / Target-Track Camera button
 */
export class TouchControls {
  private readonly joyZone: HTMLElement;
  private readonly joyBase: HTMLElement;
  private readonly joyKnob: HTMLElement;

  private joyPointerId: number | null = null;
  private joyOriginX = 0;
  private joyOriginY = 0;
  private readonly joyMaxRadius = 56;

  private joyPitch = 0;
  private joyRoll = 0;

  private touchAfterburner = false;
  private touchAirbrake = false;
  private touchCannon = false;
  private touchMissileQueued = false;
  private touchFlareQueued = false;
  private touchTrackCam = false;
  private targetPressTime = 0;

  private invertPitch = false;
  private readonly keys = new Set<string>();

  constructor(private readonly callbacks: ControlCallbacks) {
    this.joyZone = document.getElementById('joystick-zone')!;
    this.joyBase = document.getElementById('joystick-base')!;
    this.joyKnob = document.getElementById('joystick-knob')!;

    this.bindJoystick();
    this.bindButtons();
    this.bindKeyboard();
    this.hardenIOSTouch();
  }

  /** Prevents iOS Safari double-tap zoom, rubber-band scrolling & long-press callout on HUD controls */
  private hardenIOSTouch(): void {
    const preventDefaultTouch = (e: TouchEvent) => {
      e.preventDefault();
    };
    const hudZones = [
      this.joyZone,
      document.querySelector('.left-throttle-cluster'),
      document.querySelector('.right-combat-cluster')
    ];
    for (const el of hudZones) {
      if (!el) continue;
      el.addEventListener('touchstart', preventDefaultTouch as EventListener, { passive: false });
      el.addEventListener('touchmove', preventDefaultTouch as EventListener, { passive: false });
    }
    // Global first-touch Web Audio unlock required on iPhone / iOS Safari
    const unlockOnce = () => {
      this.callbacks.onFirstInteraction();
    };
    window.addEventListener('touchstart', unlockOnce, { passive: true, once: true });
    window.addEventListener('touchend', unlockOnce, { passive: true, once: true });
  }

  public setInvertPitch(invert: boolean): void {
    this.invertPitch = invert;
  }

  private bindJoystick(): void {
    this.joyZone.addEventListener('pointerdown', (e) => {
      if (this.joyPointerId !== null) return;
      e.preventDefault();
      this.callbacks.onFirstInteraction();
      this.joyPointerId = e.pointerId;
      this.joyZone.setPointerCapture(e.pointerId);

      const rect = this.joyZone.getBoundingClientRect();
      this.joyOriginX = e.clientX;
      this.joyOriginY = e.clientY;

      // Spawn floating joystick base right under the left thumb
      this.joyBase.style.left = `${e.clientX - rect.left}px`;
      this.joyBase.style.top = `${e.clientY - rect.top}px`;
      this.joyBase.classList.add('active');
      this.joyKnob.style.transform = 'translate(-50%, -50%)';
      this.joyPitch = 0;
      this.joyRoll = 0;
    });

    this.joyZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.joyPointerId) return;
      e.preventDefault();
      const dx = e.clientX - this.joyOriginX;
      const dy = e.clientY - this.joyOriginY;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(dist, this.joyMaxRadius);
      const angle = Math.atan2(dy, dx);
      const ox = Math.cos(angle) * clamped;
      const oy = Math.sin(angle) * clamped;

      this.joyKnob.style.transform = `translate(calc(-50% + ${ox.toFixed(1)}px), calc(-50% + ${oy.toFixed(1)}px))`;

      const nx = ox / this.joyMaxRadius;
      const ny = oy / this.joyMaxRadius;

      // Apply subtle center deadzone for straight flight stability
      const deadzone = 0.08;
      this.joyRoll = Math.abs(nx) < deadzone ? 0 : nx;
      const rawPitch = Math.abs(ny) < deadzone ? 0 : ny;
      // Pull thumb down -> pitch nose up (classic flight stick), inverted if toggled
      this.joyPitch = this.invertPitch ? -rawPitch : rawPitch;
    });

    const releaseJoy = (e: PointerEvent) => {
      if (e.pointerId !== this.joyPointerId) return;
      this.joyPointerId = null;
      this.joyPitch = 0;
      this.joyRoll = 0;
      this.joyBase.classList.remove('active');
      this.joyKnob.style.transform = 'translate(-50%, -50%)';
    };

    this.joyZone.addEventListener('pointerup', releaseJoy);
    this.joyZone.addEventListener('pointercancel', releaseJoy);
  }

  private bindHoldButton(id: string, onChange: (down: boolean) => void): void {
    const el = document.getElementById(id);
    if (!el) return;
    let activeId: number | null = null;

    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.callbacks.onFirstInteraction();
      activeId = e.pointerId;
      el.setPointerCapture(e.pointerId);
      el.classList.add('pressed');
      onChange(true);
    });

    const release = (e: PointerEvent) => {
      if (e.pointerId !== activeId) return;
      activeId = null;
      el.classList.remove('pressed');
      onChange(false);
    };
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
  }

  private bindButtons(): void {
    this.bindHoldButton('btn-afterburner', (down) => {
      if (down && !this.touchAfterburner) {
        this.callbacks.onAfterburnerStart();
      }
      this.touchAfterburner = down;
    });

    this.bindHoldButton('btn-airbrake', (down) => {
      this.touchAirbrake = down;
    });

    this.bindHoldButton('btn-cannon', (down) => {
      this.touchCannon = down;
    });

    this.bindHoldButton('btn-missile', (down) => {
      if (down) this.touchMissileQueued = true;
    });

    this.bindHoldButton('btn-flare', (down) => {
      if (down) this.touchFlareQueued = true;
    });

    // Target Cycle (tap) / Target-Track Chase Camera (hold > 240ms)
    const targetBtn = document.getElementById('btn-target');
    if (targetBtn) {
      let pid: number | null = null;
      let holdTimer: number | null = null;

      targetBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.callbacks.onFirstInteraction();
        pid = e.pointerId;
        targetBtn.setPointerCapture(e.pointerId);
        targetBtn.classList.add('pressed');
        this.targetPressTime = performance.now();

        holdTimer = window.setTimeout(() => {
          this.touchTrackCam = true;
          targetBtn.classList.add('tracking');
        }, 230);
      });

      const release = (e: PointerEvent) => {
        if (e.pointerId !== pid) return;
        pid = null;
        if (holdTimer !== null) {
          clearTimeout(holdTimer);
          holdTimer = null;
        }
        const elapsed = performance.now() - this.targetPressTime;
        if (elapsed < 230) {
          this.callbacks.onCycleTarget();
        }
        this.touchTrackCam = false;
        targetBtn.classList.remove('pressed', 'tracking');
      };
      targetBtn.addEventListener('pointerup', release);
      targetBtn.addEventListener('pointercancel', release);
    }
  }

  private bindKeyboard(): void {
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.callbacks.onFirstInteraction();
      const code = e.code;
      this.keys.add(code);

      if (code === 'ShiftLeft' || code === 'ShiftRight') {
        this.callbacks.onAfterburnerStart();
      } else if (code === 'KeyF' || code === 'Enter') {
        this.touchMissileQueued = true;
      } else if (code === 'KeyX') {
        this.touchFlareQueued = true;
      } else if (code === 'Tab' || code === 'KeyT') {
        e.preventDefault();
        this.callbacks.onCycleTarget();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
  }

  public sampleInput(): FlightInput {
    let kbPitch = 0;
    let kbRoll = 0;
    let kbYaw = 0;

    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) kbPitch += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) kbPitch -= 1;
    if (this.invertPitch) kbPitch = -kbPitch;

    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) kbRoll += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) kbRoll -= 1;

    if (this.keys.has('KeyQ')) kbYaw += 1;
    if (this.keys.has('KeyE')) kbYaw -= 1;

    const pitch = Math.abs(this.joyPitch) > 0.01 ? this.joyPitch : kbPitch;
    const roll = Math.abs(this.joyRoll) > 0.01 ? this.joyRoll : kbRoll;

    const fireMissile = this.touchMissileQueued;
    const deployFlare = this.touchFlareQueued;
    this.touchMissileQueued = false;
    this.touchFlareQueued = false;

    return {
      pitch,
      roll,
      yaw: kbYaw,
      afterburner: this.touchAfterburner || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'),
      airbrake: this.touchAirbrake || this.keys.has('KeyC') || this.keys.has('AltLeft'),
      fireCannon: this.touchCannon || this.keys.has('Space'),
      fireMissile,
      deployFlare,
      targetTrackCam: this.touchTrackCam || this.keys.has('KeyV')
    };
  }
}
