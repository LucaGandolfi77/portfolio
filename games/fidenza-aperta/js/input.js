/**
 * Keyboard, mouse and touch, read once per frame as one state:
 *   move {x, y} in -1..1 (y forward), run, brake, up, down,
 *   pressed(name) for one-shot actions, look {dx, dy} for the camera.
 */
const KEYS = {
  KeyW: 'fwd', ArrowUp: 'fwd', KeyS: 'back', ArrowDown: 'back', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  ShiftLeft: 'run', ShiftRight: 'run', Space: 'brake', KeyQ: 'down', KeyE: 'action', Enter: 'action', KeyF: 'action',
  KeyH: 'horn', KeyR: 'radio', KeyM: 'map', KeyT: 'phone', KeyC: 'camera', Escape: 'pause', KeyX: 'coffee', KeyG: 'gps',
};

export class Input {
  constructor(el) {
    this.held = new Set();
    this.edges = new Set();
    this.move = { x: 0, y: 0 };
    this.look = { dx: 0, dy: 0 };
    this.touch = { id: null, x0: 0, y0: 0, x: 0, y: 0 };
    this.buttons = new Set();
    this.enabled = true;
    addEventListener('keydown', (e) => {
      const k = KEYS[e.code];
      if (!k || (e.target && /INPUT|TEXTAREA/.test(e.target.tagName))) return;
      if (!this.held.has(k)) this.edges.add(k);
      this.held.add(k);
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    });
    addEventListener('keyup', (e) => { const k = KEYS[e.code]; if (k) this.held.delete(k); });
    addEventListener('blur', () => this.held.clear());
    // mouse: drag (or pointer lock) to turn the camera
    let drag = null;
    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') return;
      drag = { x: e.clientX, y: e.clientY };
    });
    addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch' || !drag) return;
      this.look.dx += e.clientX - drag.x;
      this.look.dy += e.clientY - drag.y;
      drag = { x: e.clientX, y: e.clientY };
    });
    addEventListener('pointerup', (e) => { if (e.pointerType !== 'touch') drag = null; });
    el.addEventListener('wheel', (e) => { this.zoom = (this.zoom || 0) + Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
    this.bindTouch(el);
  }

  bindTouch(el) {
    const stick = document.getElementById('stick');
    const knob = stick?.querySelector('i');
    const looks = new Map();
    el.addEventListener('touchstart', (e) => {
      for (const t of e.changedTouches) {
        if (t.clientX < innerWidth * 0.45 && this.touch.id === null) {
          this.touch = { id: t.identifier, x0: t.clientX, y0: t.clientY, x: t.clientX, y: t.clientY };
          if (stick) { stick.style.left = `${t.clientX}px`; stick.style.top = `${t.clientY}px`; stick.classList.add('on'); }
        } else looks.set(t.identifier, { x: t.clientX, y: t.clientY });
      }
      e.preventDefault();
    }, { passive: false });
    el.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.touch.id) { this.touch.x = t.clientX; this.touch.y = t.clientY; }
        const l = looks.get(t.identifier);
        if (l) { this.look.dx += (t.clientX - l.x) * 1.4; this.look.dy += (t.clientY - l.y) * 1.4; l.x = t.clientX; l.y = t.clientY; }
      }
      if (knob) {
        const dx = this.touch.x - this.touch.x0, dy = this.touch.y - this.touch.y0, L = Math.hypot(dx, dy), m = Math.min(L, 46) / (L || 1);
        knob.style.transform = `translate(${dx * m}px, ${dy * m}px)`;
      }
      e.preventDefault();
    }, { passive: false });
    const end = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.touch.id) {
          this.touch.id = null;
          if (stick) { stick.classList.remove('on'); knob.style.transform = ''; }
        }
        looks.delete(t.identifier);
      }
    };
    el.addEventListener('touchend', end);
    el.addEventListener('touchcancel', end);
    // on-screen buttons: data-key is held while pressed, data-tap fires once
    for (const b of document.querySelectorAll('[data-key],[data-tap]')) {
      const key = b.dataset.key, tap = b.dataset.tap;
      const down = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (key) { if (b.dataset.toggle) { if (this.buttons.has(key)) this.buttons.delete(key); else this.buttons.add(key); b.classList.toggle('on', this.buttons.has(key)); } else this.buttons.add(key); }
        if (tap) this.edges.add(tap);
        b.classList.add('down');
      };
      const up = (e) => { if (key && !b.dataset.toggle) this.buttons.delete(key); b.classList.remove('down'); e?.preventDefault?.(); };
      b.addEventListener('pointerdown', down);
      b.addEventListener('pointerup', up);
      b.addEventListener('pointerleave', up);
      b.addEventListener('pointercancel', up);
    }
  }

  is(k) { return this.enabled && (this.held.has(k) || this.buttons.has(k)); }
  pressed(k) { return this.enabled && this.edges.has(k); }

  /** Called once per frame before the game reads the state. */
  poll() {
    let x = (this.is('right') ? 1 : 0) - (this.is('left') ? 1 : 0);
    let y = (this.is('fwd') ? 1 : 0) - (this.is('back') ? 1 : 0);
    if (this.touch.id !== null) {
      const dx = (this.touch.x - this.touch.x0) / 46, dy = (this.touch.y - this.touch.y0) / 46;
      x = Math.max(-1, Math.min(1, dx));
      y = Math.max(-1, Math.min(1, -dy));
      if (Math.hypot(x, y) < 0.15) { x = 0; y = 0; }
    }
    this.move.x = this.enabled ? x : 0;
    this.move.y = this.enabled ? y : 0;
  }
  /** End of frame: forget one-shot presses and the camera motion. */
  flush() {
    this.edges.clear();
    this.look.dx = 0;
    this.look.dy = 0;
    this.zoom = 0;
  }
}
