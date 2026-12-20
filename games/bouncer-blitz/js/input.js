// Mobile-first dual floating virtual joysticks + Desktop controls for BOTH Top-Down 2.5D and 3D Third-Person modes.
import { STORAGE_KEYS } from './config.js';

export class InputManager {
  constructor(canvas, camera) {
    this.canvas = canvas;
    this.camera = camera;

    // 'topdown' | 'tps3d'
    this.viewMode = 'topdown';
    this.tpsYaw = 0;
    this._mouseDeltaX = 0;
    this._lastMouseX = null;

    // Unified outputs consumed by Player
    this.moveX = 0;
    this.moveY = 0;
    this.aimAngle = 0;
    this.aimActive = false;
    this.firing = false;
    this.autoAim = localStorage.getItem(STORAGE_KEYS.AUTO_AIM) === '1';

    this._dashQueued = false;
    this._reloadQueued = false;
    this._weaponSelect = null; // { slot } or { cycle: +1/-1 }

    // Desktop state
    this.keys = new Set();
    this.mouseX = 0;
    this.mouseY = 0;
    this.mouseDown = false;
    this.usingMouse = false;
    this.isPlaying = false;

    // Dual floating virtual joysticks (touch pointers)
    this.maxJoyRadius = 56;
    this.fireDeadzone = 0.24;
    this.leftJoy = { id: null, originX: 0, originY: 0, x: 0, y: 0, dx: 0, dy: 0 };
    this.rightJoy = { id: null, originX: 0, originY: 0, x: 0, y: 0, dx: 0, dy: 0, lastX: 0 };

    this._bindEvents();
  }

  setViewMode(mode) {
    this.viewMode = mode === 'tps3d' ? 'tps3d' : 'topdown';
    if (this.viewMode !== 'tps3d') {
      this.releasePointerLock();
    }
  }

  setPlaying(flag) {
    this.isPlaying = Boolean(flag);
    if (!this.isPlaying) {
      this.releasePointerLock();
    }
  }

  releasePointerLock() {
    if (document.pointerLockElement === this.canvas && document.exitPointerLock) {
      try { document.exitPointerLock(); } catch (_) {}
    }
  }

  setAutoAim(flag) {
    this.autoAim = Boolean(flag);
    try {
      localStorage.setItem(STORAGE_KEYS.AUTO_AIM, this.autoAim ? '1' : '0');
    } catch (_) {}
  }

  toggleAutoAim() {
    this.setAutoAim(!this.autoAim);
    return this.autoAim;
  }

  queueDash() {
    this._dashQueued = true;
  }

  queueReload() {
    this._reloadQueued = true;
  }

  queueWeaponSelect(sel) {
    this._weaponSelect = sel;
  }

  consumeWeaponSelect() {
    const sel = this._weaponSelect;
    this._weaponSelect = null;
    return sel;
  }

  consumeDash() {
    const v = this._dashQueued;
    this._dashQueued = false;
    return v;
  }

  consumeReload() {
    const v = this._reloadQueued;
    this._reloadQueued = false;
    return v;
  }

  resetAll() {
    this.keys.clear();
    this.mouseDown = false;
    this._mouseDeltaX = 0;
    this._lastMouseX = null;
    this.leftJoy.id = null;
    this.rightJoy.id = null;
    this.leftJoy.dx = 0;
    this.leftJoy.dy = 0;
    this.rightJoy.dx = 0;
    this.rightJoy.dy = 0;
    this.moveX = 0;
    this.moveY = 0;
    this.firing = false;
    this.aimActive = false;
    this._dashQueued = false;
    this._reloadQueued = false;
    this._weaponSelect = null; // { slot } or { cycle: +1/-1 }
  }

  _bindEvents() {
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });

    // Keyboard controls (Desktop fallback)
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      this.keys.add(e.code);
      if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        this._dashQueued = true;
      } else if (e.code === 'KeyR') {
        this._reloadQueued = true;
      } else if (this.isPlaying && /^Digit[1-8]$/.test(e.code)) {
        this._weaponSelect = { slot: Number(e.code.slice(5)) };
      } else if (this.isPlaying && (e.code === 'Tab' || e.code === 'KeyF')) {
        e.preventDefault();
        this._weaponSelect = { cycle: e.shiftKey ? -1 : 1 };
      }
    });

    // Mouse wheel cycles weapons.
    this.canvas.addEventListener('wheel', (e) => {
      if (!this.isPlaying) return;
      e.preventDefault();
      if (Math.abs(e.deltaY) < 4) return;
      this._weaponSelect = { cycle: e.deltaY > 0 ? 1 : -1 };
    }, { passive: false });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => this.resetAll());

    // Pointer Events for crisp multi-touch floating joysticks + mouse desktop aim
    this.canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (e.pointerType === 'mouse') {
        this.usingMouse = true;
        this._updateMousePos(e);
        if (e.button === 0) {
          this.mouseDown = true;
          // In 3D TPS mode, optionally request Pointer Lock for full 360° mouse look
          if (this.viewMode === 'tps3d' && this.isPlaying && document.pointerLockElement !== this.canvas && this.canvas.requestPointerLock) {
            try {
              const p = this.canvas.requestPointerLock();
              if (p && typeof p.catch === 'function') p.catch(() => {});
            } catch (_) {}
          }
        }
        return;
      }

      // Touch / Pen: Left half = Move joystick, Right half = Aim & Fire joystick
      this.usingMouse = false;
      const rect = this.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const isLeft = x < rect.width * 0.5;

      if (isLeft && this.leftJoy.id === null) {
        this.leftJoy.id = e.pointerId;
        this.leftJoy.originX = x;
        this.leftJoy.originY = y;
        this.leftJoy.x = x;
        this.leftJoy.y = y;
        this.leftJoy.dx = 0;
        this.leftJoy.dy = 0;
        try { this.canvas.setPointerCapture(e.pointerId); } catch (_) {}
      } else if (!isLeft && this.rightJoy.id === null) {
        this.rightJoy.id = e.pointerId;
        this.rightJoy.originX = x;
        this.rightJoy.originY = y;
        this.rightJoy.x = x;
        this.rightJoy.y = y;
        this.rightJoy.dx = 0;
        this.rightJoy.dy = 0;
        this.rightJoy.lastX = x;
        try { this.canvas.setPointerCapture(e.pointerId); } catch (_) {}
      }
    }, { passive: false });

    this.canvas.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse') {
        this.usingMouse = true;
        if (this.viewMode === 'tps3d') {
          if (document.pointerLockElement === this.canvas) {
            this._mouseDeltaX += e.movementX || 0;
          } else {
            const rect = this.canvas.getBoundingClientRect();
            const nx = e.clientX - rect.left;
            if (this._lastMouseX !== null) {
              this._mouseDeltaX += (nx - this._lastMouseX) * 1.15;
            }
            this._lastMouseX = nx;
          }
        }
        this._updateMousePos(e);
        return;
      }
      const rect = this.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      if (e.pointerId === this.leftJoy.id) {
        this._updateJoystick(this.leftJoy, x, y);
      } else if (e.pointerId === this.rightJoy.id) {
        if (this.viewMode === 'tps3d') {
          const swipeDx = x - this.rightJoy.lastX;
          this.rightJoy.lastX = x;
          this.tpsYaw += swipeDx * 0.0085;
        }
        this._updateJoystick(this.rightJoy, x, y);
      }
    }, { passive: false });

    const endPointer = (e) => {
      if (e.pointerType === 'mouse') {
        if (e.button === 0) this.mouseDown = false;
        return;
      }
      if (e.pointerId === this.leftJoy.id) {
        this.leftJoy.id = null;
        this.leftJoy.dx = 0;
        this.leftJoy.dy = 0;
      } else if (e.pointerId === this.rightJoy.id) {
        this.rightJoy.id = null;
        this.rightJoy.dx = 0;
        this.rightJoy.dy = 0;
      }
    };

    this.canvas.addEventListener('pointerup', endPointer);
    this.canvas.addEventListener('pointercancel', endPointer);
  }

  _updateMousePos(e) {
    const rect = this.canvas.getBoundingClientRect();
    this.mouseX = e.clientX - rect.left;
    this.mouseY = e.clientY - rect.top;
  }

  _updateJoystick(joy, x, y) {
    const rawDx = x - joy.originX;
    const rawDy = y - joy.originY;
    const dist = Math.hypot(rawDx, rawDy);
    const maxR = this.maxJoyRadius;

    if (dist > maxR) {
      const pull = dist - maxR;
      const nx = rawDx / dist;
      const ny = rawDy / dist;
      joy.originX += nx * pull * 0.35;
      joy.originY += ny * pull * 0.35;
      joy.x = joy.originX + nx * maxR;
      joy.y = joy.originY + ny * maxR;
      joy.dx = nx;
      joy.dy = ny;
    } else {
      joy.x = x;
      joy.y = y;
      joy.dx = rawDx / maxR;
      joy.dy = rawDy / maxR;
    }
  }

  update(player, dt = 0.016) {
    // 1. Raw input axes (x = right, y = down)
    let rx = 0;
    let ry = 0;
    if (this.leftJoy.id !== null) {
      rx = this.leftJoy.dx;
      ry = this.leftJoy.dy;
      if (Math.hypot(rx, ry) < 0.12) {
        rx = 0;
        ry = 0;
      }
    } else {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) ry -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) ry += 1;
      if (this.keys.has('KeyA') || (this.viewMode === 'topdown' && this.keys.has('ArrowLeft'))) rx -= 1;
      if (this.keys.has('KeyD') || (this.viewMode === 'topdown' && this.keys.has('ArrowRight'))) rx += 1;
      const mag = Math.hypot(rx, ry);
      if (mag > 1) {
        rx /= mag;
        ry /= mag;
      }
    }

    if (this.viewMode === 'tps3d') {
      // --- 3D THIRD-PERSON MODE ---
      // Keep tpsYaw synced smoothly when Auto-Aim turns the protagonist
      if (this.autoAim && !this.mouseDown && this.rightJoy.id === null && Math.abs(this._mouseDeltaX) < 0.5) {
        this.tpsYaw = player.aimAngle;
      }

      // Mouse delta rotation + keyboard Q/E or Left/Right arrow turn
      if (this._mouseDeltaX !== 0) {
        this.tpsYaw += this._mouseDeltaX * 0.0042;
        this._mouseDeltaX = 0;
      }
      if (this.keys.has('KeyQ') || this.keys.has('ArrowLeft')) this.tpsYaw -= 2.4 * dt;
      if (this.keys.has('KeyE') || this.keys.has('ArrowRight')) this.tpsYaw += 2.4 * dt;

      // Touch right-stick continuous turn & auto-fire
      let touchFiring = false;
      if (this.rightJoy.id !== null) {
        const mag = Math.hypot(this.rightJoy.dx, this.rightJoy.dy);
        if (Math.abs(this.rightJoy.dx) > 0.25) {
          this.tpsYaw += this.rightJoy.dx * 2.1 * dt;
        }
        touchFiring = mag > this.fireDeadzone;
      }

      // Camera-relative movement: forward (-ry) along tpsYaw, strafe (+rx) perpendicular right
      const fwd = -ry;
      const strafe = rx;
      const fx = Math.cos(this.tpsYaw);
      const fz = Math.sin(this.tpsYaw);
      const rightX = -fz;
      const rightZ = fx;
      this.moveX = fx * fwd + rightX * strafe;
      this.moveY = fz * fwd + rightZ * strafe;

      const manualLook = this.rightJoy.id !== null || this.mouseDown || document.pointerLockElement === this.canvas;
      this.aimAngle = this.tpsYaw;
      this.aimActive = !this.autoAim || manualLook;
      this.firing = touchFiring || this.mouseDown;
      return;
    }

    // --- TOP-DOWN 2.5D MODE ---
    this.moveX = rx;
    this.moveY = ry;

    if (this.rightJoy.id !== null) {
      const mag = Math.hypot(this.rightJoy.dx, this.rightJoy.dy);
      if (mag > this.fireDeadzone) {
        this.aimAngle = Math.atan2(this.rightJoy.dy, this.rightJoy.dx);
        this.aimActive = true;
        this.firing = true;
      } else {
        this.aimActive = false;
        this.firing = false;
      }
    } else if (this.usingMouse) {
      const worldX = this.mouseX + this.camera.x - this.camera.viewW * 0.5;
      const worldY = this.mouseY + this.camera.y - this.camera.viewH * 0.5;
      this.aimAngle = Math.atan2(worldY - (player.y - 10), worldX - player.x);
      this.aimActive = !this.autoAim || this.mouseDown;
      this.firing = this.mouseDown;
    } else {
      this.aimActive = false;
      this.firing = false;
    }
  }
}
