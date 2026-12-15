// Mobile-first dual dynamic floating virtual joysticks + Desktop WASD/Mouse fallback.
import { STORAGE_KEYS } from './config.js';

export class InputManager {
  constructor(canvas, camera) {
    this.canvas = canvas;
    this.camera = camera;

    // Unified outputs consumed by Player
    this.moveX = 0;
    this.moveY = 0;
    this.aimAngle = 0;
    this.aimActive = false;
    this.firing = false;
    this.autoAim = localStorage.getItem(STORAGE_KEYS.AUTO_AIM) === '1';

    this._dashQueued = false;
    this._reloadQueued = false;

    // Desktop state
    this.keys = new Set();
    this.mouseX = 0;
    this.mouseY = 0;
    this.mouseDown = false;
    this.usingMouse = false;

    // Dual floating virtual joysticks (touch pointers)
    this.maxJoyRadius = 56;
    this.fireDeadzone = 0.26;
    this.leftJoy = { id: null, originX: 0, originY: 0, x: 0, y: 0, dx: 0, dy: 0 };
    this.rightJoy = { id: null, originX: 0, originY: 0, x: 0, y: 0, dx: 0, dy: 0 };

    this._bindEvents();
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
  }

  _bindEvents() {
    // Prevent unwanted mobile browser zoom / double-tap / context menus on canvas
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
      }
    });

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
        if (e.button === 0) this.mouseDown = true;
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
        try { this.canvas.setPointerCapture(e.pointerId); } catch (_) {}
      }
    }, { passive: false });

    this.canvas.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse') {
        this.usingMouse = true;
        this._updateMousePos(e);
        return;
      }
      const rect = this.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      if (e.pointerId === this.leftJoy.id) {
        this._updateJoystick(this.leftJoy, x, y);
      } else if (e.pointerId === this.rightJoy.id) {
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
      // Gently drag floating origin if thumb moves far outside ring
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

  update(player) {
    // 1. Movement vector: Touch left joystick takes priority, else WASD/Arrows
    let mx = 0;
    let my = 0;
    if (this.leftJoy.id !== null) {
      mx = this.leftJoy.dx;
      my = this.leftJoy.dy;
      if (Math.hypot(mx, my) < 0.12) {
        mx = 0;
        my = 0;
      }
    } else {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) my -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) my += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;
      const mag = Math.hypot(mx, my);
      if (mag > 1) {
        mx /= mag;
        my /= mag;
      }
    }
    this.moveX = mx;
    this.moveY = my;

    // 2. Aim & Fire: Right floating touch joystick OR Desktop mouse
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
