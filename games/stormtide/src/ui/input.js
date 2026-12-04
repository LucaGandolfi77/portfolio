/* Floating thumb stick (touch/mouse), keyboard and gamepad, merged into one vector. */
export function createInput(zone, stickEl, knobEl) {
  const keys = new Set();
  const state = { x: 0, y: 0, ult: false };
  let pid = null, ox = 0, oy = 0, sx = 0, sy = 0, ultQueued = false;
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
    if (ev.code === 'Space' || ev.code === 'KeyE') { ultQueued = true; ev.preventDefault(); }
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
      if (pad.buttons[0]?.pressed || pad.buttons[2]?.pressed) ultQueued = true;
    }
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    state.x = x; state.y = y;
    state.ult = ultQueued;
    ultQueued = false;
    return state;
  }
  return { read, queueUlt() { ultQueued = true; }, reset() { pid = null; sx = sy = 0; stickEl.hidden = true; keys.clear(); } };
}
