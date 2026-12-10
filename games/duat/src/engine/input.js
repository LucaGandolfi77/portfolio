/* Desktop (PointerLock, WASD, mouse) and touch (twin stick plus buttons) input.
   State is read once per frame; actions are queued and drained by the game. */

export function createInput(canvas, touchRoot) {
  const keys = new Set();
  const queue = [];
  const state = {
    moveX: 0, moveY: 0, lookX: 0, lookY: 0, guard: false, touch: false, locked: false,
    sensitivity: 0.0022, touchSensitivity: 0.0055, enabled: true,
  };
  const push = a => { if (state.enabled) queue.push(a); };

  /* ------------------------------------------------ keyboard and mouse */
  const KEYMAP = { Space: 'dodge', KeyE: 'interact', KeyQ: 'lock', KeyR: 'flask', KeyF: 'spell', Escape: 'pause', KeyP: 'pause', KeyV: 'view' };
  addEventListener('keydown', e => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
    if (e.repeat) return;
    keys.add(e.code);
    const a = KEYMAP[e.code];
    if (a) { push(a); if (e.code === 'Space') e.preventDefault(); }
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => { keys.clear(); state.guard = false; });

  canvas.addEventListener('click', () => {
    if (!state.touch && state.enabled && document.pointerLockElement !== canvas) canvas.requestPointerLock?.()?.catch?.(() => {});
  });
  document.addEventListener('pointerlockchange', () => {
    state.locked = document.pointerLockElement === canvas;
    if (!state.locked && state.enabled && !state.touch) push('unlocked');
  });
  addEventListener('mousemove', e => {
    if (!state.locked) return;
    state.lookX += e.movementX * state.sensitivity;
    state.lookY += e.movementY * state.sensitivity;
  });
  canvas.addEventListener('mousedown', e => {
    if (!state.locked) return;
    if (e.button === 0) push(e.shiftKey || keys.has('ShiftLeft') || keys.has('ShiftRight') ? 'heavy' : 'light');
    if (e.button === 2) { state.guard = true; push('parry'); }
  });
  addEventListener('mouseup', e => { if (e.button === 2) state.guard = false; });
  canvas.addEventListener('contextmenu', e => e.preventDefault());

  /* ------------------------------------------------ touch */
  const stickZone = touchRoot.querySelector('#stick-zone');
  const lookZone = touchRoot.querySelector('#look-zone');
  const base = touchRoot.querySelector('#stick-base');
  const knob = touchRoot.querySelector('#stick-knob');
  let stickId = null, sx = 0, sy = 0, lookId = null, lx = 0, ly = 0, tsx = 0, tsy = 0;
  const R = 55;
  const enableTouch = () => {
    if (state.touch) return;
    state.touch = true;
    touchRoot.hidden = false;
    push('touch-on');
  };
  addEventListener('touchstart', enableTouch, { passive: true, once: true });
  if (matchMedia('(pointer: coarse)').matches) enableTouch();

  stickZone.addEventListener('pointerdown', e => {
    if (stickId !== null) return;
    stickId = e.pointerId; sx = e.clientX; sy = e.clientY;
    stickZone.setPointerCapture(e.pointerId);
    const r = stickZone.getBoundingClientRect();
    base.style.left = `${sx - r.left - 60}px`; base.style.bottom = `${r.bottom - sy - 60}px`;
  });
  stickZone.addEventListener('pointermove', e => {
    if (e.pointerId !== stickId) return;
    let dx = e.clientX - sx, dy = e.clientY - sy;
    const l = Math.hypot(dx, dy);
    if (l > R) { dx *= R / l; dy *= R / l; }
    tsx = dx / R; tsy = -dy / R;
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
  });
  const endStick = e => {
    if (e.pointerId !== stickId) return;
    stickId = null; tsx = 0; tsy = 0; knob.style.transform = '';
    base.style.left = ''; base.style.bottom = '';
  };
  stickZone.addEventListener('pointerup', endStick);
  stickZone.addEventListener('pointercancel', endStick);

  lookZone.addEventListener('pointerdown', e => {
    if (lookId !== null) return;
    lookId = e.pointerId; lx = e.clientX; ly = e.clientY;
    lookZone.setPointerCapture(e.pointerId);
  });
  lookZone.addEventListener('pointermove', e => {
    if (e.pointerId !== lookId) return;
    state.lookX += (e.clientX - lx) * state.touchSensitivity;
    state.lookY += (e.clientY - ly) * state.touchSensitivity;
    lx = e.clientX; ly = e.clientY;
  });
  const endLook = e => { if (e.pointerId === lookId) lookId = null; };
  lookZone.addEventListener('pointerup', endLook);
  lookZone.addEventListener('pointercancel', endLook);

  for (const b of touchRoot.querySelectorAll('[data-act]')) {
    const act = b.dataset.act;
    b.addEventListener('pointerdown', e => {
      e.preventDefault();
      try { b.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
      if (act === 'attack') push('light');
      else if (act === 'heavy') push('heavy');
      else if (act === 'parry') { state.guard = true; push('parry'); }
      else push(act);
    });
    const up = () => { if (act === 'parry') state.guard = false; };
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
  }

  /* HUD buttons (pause, camera view) */
  for (const [id, act] of [['pause-btn', 'pause'], ['view-btn', 'view']]) {
    document.getElementById(id)?.addEventListener('click', e => { e.stopPropagation(); push(act); });
  }

  return {
    state,
    /* call once per frame before reading moveX/moveY */
    poll() {
      let x = 0, y = 0;
      if (keys.has('KeyW') || keys.has('ArrowUp')) y += 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) y -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
      if (stickId !== null) { x = tsx; y = tsy; }
      const l = Math.hypot(x, y);
      if (l > 1) { x /= l; y /= l; }
      state.moveX = x; state.moveY = y;
    },
    takeLook() { const r = [state.lookX, state.lookY]; state.lookX = 0; state.lookY = 0; return r; },
    lookDX() { const v = state.lookX; state.lookX = 0; return v; },
    lookDY() { const v = state.lookY; state.lookY = 0; return v; },
    drain(fn) { while (queue.length) fn(queue.shift()); },
    clear() { queue.length = 0; state.lookX = 0; state.lookY = 0; },
    setEnabled(v) { state.enabled = v; if (!v) { queue.length = 0; state.guard = false; } },
    release() { if (document.pointerLockElement) document.exitPointerLock(); },
  };
}
