/* Input: two virtual sticks on touch, WASD + mouse on desktop. */
export function createInput(canvas, options = {}) {
  const state = {
    moveX: 0, moveZ: 0,
    aimX: 1, aimZ: 0, aimActive: false,
    attackHeld: false, autoAim: false, tapShot: false,
    super: false, gadget: false,
    usingTouch: matchMedia('(pointer: coarse)').matches
  };
  const keys = Object.create(null);
  let mouse = { x: 0, y: 0, active: false };
  let lastTouch = 0;

  class Stick {
    constructor(el, out, isAim) {
      this.el = el; this.out = out; this.isAim = isAim;
      this.pointer = null; this.start = 0; this.moved = 0;
      this.knob = el.querySelector('.knob');
      el.addEventListener('pointerdown', (e) => this.down(e));
      el.addEventListener('pointermove', (e) => this.move(e));
      el.addEventListener('pointerup', (e) => this.up(e));
      el.addEventListener('pointercancel', (e) => this.up(e));
    }
    down(e) {
      if (this.pointer !== null) return;
      e.preventDefault();
      try { this.el.setPointerCapture?.(e.pointerId); } catch (err) { /* synthetic pointers */ }
      this.pointer = e.pointerId; this.start = performance.now(); this.moved = 0;
      this.out.active = true;
      this.update(e.clientX, e.clientY);
    }
    move(e) {
      if (e.pointerId !== this.pointer) return;
      e.preventDefault();
      this.update(e.clientX, e.clientY);
    }
    up(e) {
      if (e.pointerId !== this.pointer) return;
      e.preventDefault();
      const tap = performance.now() - this.start < 190 && this.moved < 0.16;
      this.pointer = null;
      this.out.active = false; this.out.x = 0; this.out.z = 0;
      if (this.knob) this.knob.style.transform = 'translate(-50%, -50%)';
      if (this.isAim) {
        state.attackHeld = false;
        if (tap) state.tapShot = true;
      }
    }
    update(cx, cy) {
      const r = this.el.getBoundingClientRect();
      const ox = r.left + r.width / 2, oy = r.top + r.height / 2;
      let dx = cx - ox, dy = cy - oy;
      const max = r.width * 0.34;
      const len = Math.hypot(dx, dy);
      if (len > max) { dx = (dx / len) * max; dy = (dy / len) * max; }
      const nx = dx / max, ny = dy / max;
      this.out.x = nx; this.out.z = ny;
      this.moved = Math.max(this.moved, Math.min(1, len / max));
      if (this.knob) this.knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      if (this.isAim) {
        state.attackHeld = true;
        state.aimActive = true;
        if (Math.hypot(nx, ny) > 0.18) {
          state.aimX = nx; state.aimZ = ny; state.autoAim = false;
        } else state.autoAim = true;
      }
    }
  }

  const leftEl = document.getElementById('stick-left');
  const rightEl = document.getElementById('stick-right');
  const move = { active: false, x: 0, z: 0 };
  const aim = { active: false, x: 0, z: 0 };
  if (leftEl) new Stick(leftEl, move, false);
  if (rightEl) new Stick(rightEl, aim, true);

  function refresh() {
    state.moveX = move.active ? move.x : (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    state.moveZ = move.active ? move.z : (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
    if (aim.active) {
      state.aimX = aim.x; state.aimZ = aim.z; state.aimActive = true;
      state.attackHeld = true;
      state.autoAim = Math.hypot(aim.x, aim.z) < 0.2;
    } else {
      state.aimActive = mouse.active;
      if (mouse.active) {
        const p = options.screenToGround ? options.screenToGround(mouse.x, mouse.y) : null;
        const player = options.player ? options.player() : null;
        if (p && player) {
          state.aimX = p.x - player.x; state.aimZ = p.z - player.z;
        }
      }
    }
  }

  window.addEventListener('keydown', (e) => {
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyE', 'KeyQ'].includes(e.code)) {
      if (state.usingTouch && ['Space', 'KeyE', 'KeyQ'].includes(e.code)) state.usingTouch = false;
      if (e.code === 'Space') { state.attackHeld = true; state.autoAim = true; }
      if (e.code === 'KeyE') state.super = true;
      if (e.code === 'KeyQ') state.gadget = true;
      if (!e.repeat) e.preventDefault();
    }
    keys[e.code] = true;
    refresh();
  });
  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
    if (e.code === 'Space') state.attackHeld = false;
    refresh();
  });
  window.addEventListener('blur', () => {
    for (const k in keys) keys[k] = false;
    state.attackHeld = false;
    refresh();
  });

  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    lastTouch = performance.now();
    state.usingTouch = false;
    mouse = { x: e.clientX, y: e.clientY, active: true };
    refresh();
  });
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') return;
    state.usingTouch = false;
    mouse = { x: e.clientX, y: e.clientY, active: true };
    if (e.button === 0) { state.attackHeld = true; state.autoAim = false; }
    if (e.button === 2) state.super = true;
    refresh();
  });
  window.addEventListener('pointerup', (e) => {
    if (e.pointerType === 'touch') return;
    if (e.button === 0) state.attackHeld = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('touchstart', () => { lastTouch = performance.now(); state.usingTouch = true; }, { passive: true });

  const superBtn = document.getElementById('super-btn');
  const gadgetBtn = document.getElementById('gadget-btn');
  const press = (btn, key) => {
    if (!btn) return;
    btn.addEventListener('pointerdown', (e) => { e.preventDefault(); state[key] = true; });
  };
  press(superBtn, 'super');
  press(gadgetBtn, 'gadget');

  return {
    state,
    refresh,
    get touch() { return state.usingTouch || performance.now() - lastTouch < 900; },
    consumeTapShot() { const v = state.tapShot; state.tapShot = false; return v; }
  };
}
