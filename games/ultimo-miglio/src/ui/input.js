/* Floating stick on the left, pedals on the right, and the keyboard. */
export function createInput({ zone, stick, knob, gas, brake, onAction, onPause, onMap }) {
  const state = { sx: 0, sy: 0, gas: false, brake: false };
  const keys = new Set();
  let id = null, ox = 0, oy = 0;
  const R = 56;

  const release = () => { id = null; state.sx = state.sy = 0; stick.hidden = true; };
  zone.addEventListener('pointerdown', (e) => {
    if (id !== null) return;
    id = e.pointerId; ox = e.clientX; oy = e.clientY;
    try { zone.setPointerCapture(id); } catch { /* synthetic pointers */ }
    stick.hidden = false;
    stick.style.transform = `translate(${ox}px, ${oy}px)`;
    knob.style.transform = 'translate(0px, 0px)';
  });
  zone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    let dx = (e.clientX - ox) / R, dy = (e.clientY - oy) / R;
    const m = Math.hypot(dx, dy);
    if (m > 1) { dx /= m; dy /= m; }
    state.sx = Math.abs(dx) < 0.1 ? 0 : dx;
    state.sy = Math.abs(dy) < 0.12 ? 0 : dy;
    knob.style.transform = `translate(${dx * R}px, ${dy * R}px)`;
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(type, (e) => { if (e.pointerId === id) release(); });

  const pedal = (el, name) => {
    const down = (e) => { e.preventDefault(); state[name] = true; el.classList.add('held'); try { el.setPointerCapture(e.pointerId); } catch { /* synthetic */ } };
    const up = () => { state[name] = false; el.classList.remove('held'); };
    el.addEventListener('pointerdown', down);
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(type, up);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  };
  pedal(gas, 'gas');
  pedal(brake, 'brake');

  window.addEventListener('keydown', (e) => {
    if (e.target.closest?.('button, select, input') && (e.code === 'Space' || e.code === 'Enter')) return;
    if (e.repeat) { if (e.code.startsWith('Arrow')) e.preventDefault(); return; }
    if (e.code === 'KeyE' || e.code === 'Enter') onAction();
    else if (e.code === 'Escape' || e.code === 'KeyP') onPause();
    else if (e.code === 'KeyM') onMap();
    keys.add(e.code);
    if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  const clear = () => { keys.clear(); release(); state.gas = state.brake = false; };
  window.addEventListener('blur', clear);

  const any = (...c) => c.some((k) => keys.has(k));
  return {
    clear,
    /* translate the raw controls into what the simulation expects for the current mode */
    read({ mode, kind, yaw, invert }) {
      const kx = (any('ArrowRight', 'KeyD') ? 1 : 0) - (any('ArrowLeft', 'KeyA') ? 1 : 0);
      const steer = kx || state.sx;
      if (mode === 'foot') {
        const fwd = ((any('ArrowUp', 'KeyW') ? 1 : 0) - (any('ArrowDown', 'KeyS') ? 1 : 0)) || -state.sy;
        const side = steer;
        return { steer: 0, pitch: 0, gas: false, brake: false, move: { x: Math.sin(yaw) * fwd - Math.cos(yaw) * side, z: Math.cos(yaw) * fwd + Math.sin(yaw) * side } };
      }
      if (kind === 'plane') {
        const ky = (any('ArrowUp') ? 1 : 0) - (any('ArrowDown') ? 1 : 0);
        return { steer, pitch: (ky || -state.sy) * (invert ? -1 : 1), gas: state.gas || any('KeyW', 'Space'), brake: state.brake || any('KeyS') };
      }
      return { steer, pitch: 0, gas: state.gas || any('ArrowUp', 'KeyW'), brake: state.brake || any('ArrowDown', 'KeyS', 'Space') };
    }
  };
}
