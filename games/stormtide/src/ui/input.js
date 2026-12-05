/* Floating thumb stick (touch/mouse), keyboard and gamepad, merged into one vector. */
export function createInput(zone, stickEl, knobEl) {
  const keys = new Set();
  const state = { x: 0, y: 0, ult: false };
  let pid = null, ox = 0, oy = 0, sx = 0, sy = 0, ultQueued = false, casts = 0;
  /* abilities are bits 1, 2 and 4 */
  const CAST_KEYS = { KeyQ: 1, KeyE: 2, KeyF: 4, Digit1: 1, Digit2: 2, Digit3: 4 };
  const R = 56;

  zone.addEventListener('pointerdown', ev => {
    if (pid !== null) return;
    pid = ev.pointerId;
    ox = ev.clientX; oy = ev.clientY; sx = sy = 0;
    zone.setPointerCapture?.(pid);
    stickEl.style.transform = `translate(${ox - 60}px, ${oy - 60}px)`;
    stickEl.hidden = false;
    knobEl.style.transform = 'translate(0px, 0px)';
  });
  zone.addEventListener('pointermove', ev => {
    if (ev.pointerId !== pid) return;
    let dx = ev.clientX - ox, dy = ev.clientY - oy;
    const d = Math.hypot(dx, dy);
    if (d > R) {
      /* the base follows the thumb, so changing direction stays quick */
      ox += (dx / d) * (d - R); oy += (dy / d) * (d - R);
      dx = ev.clientX - ox; dy = ev.clientY - oy;
      stickEl.style.transform = `translate(${ox - 60}px, ${oy - 60}px)`;
    }
    sx = dx / R; sy = dy / R;
    knobEl.style.transform = `translate(${dx}px, ${dy}px)`;
  });
  const end = ev => {
    if (ev.pointerId !== pid) return;
    pid = null; sx = sy = 0;
    stickEl.hidden = true;
  };
  zone.addEventListener('pointerup', end);
  zone.addEventListener('pointercancel', end);

  addEventListener('keydown', ev => {
    keys.add(ev.code);
    if (ev.code === 'Space' || ev.code === 'KeyR') { ultQueued = true; ev.preventDefault(); }
    if (CAST_KEYS[ev.code] && !ev.repeat) casts |= CAST_KEYS[ev.code];
  });
  addEventListener('keyup', ev => keys.delete(ev.code));
  addEventListener('blur', () => keys.clear());

  function read() {
    let x = sx, y = sy;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
    const pad = navigator.getGamepads?.()[0];
    if (pad) {
      const gx = pad.axes[0] || 0, gy = pad.axes[1] || 0;
      if (Math.hypot(gx, gy) > 0.18) { x += gx; y += gy; }
      if (pad.buttons[0]?.pressed) ultQueued = true;
      [2, 3, 1].forEach((b, i) => { if (pad.buttons[b]?.pressed) casts |= 1 << i; });
    }
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    state.x = x; state.y = y;
    state.ult = ultQueued;
    ultQueued = false;
    state.cast = casts;
    casts = 0;
    return state;
  }
  return { read, queueUlt() { ultQueued = true; }, queueCast(i) { casts |= 1 << i; }, reset() { casts = 0; ultQueued = false; pid = null; sx = sy = 0; stickEl.hidden = true; keys.clear(); } };
}
