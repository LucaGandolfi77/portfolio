// Pointer gestures → simulation actions.
//   drag a pylon      → move it (lands with a thunderclap)
//   hold a pylon      → overcharge it
//   tap empty ground  → lightning strike
export const DRAG_PX = 10;
export const HOLD_MS = 380;

// Pure classifier so the thresholds are unit-testable. Moving past DRAG_PX
// always means drag, however long the finger rested first; a hold only counts
// when the finger lifts without having moved.
export function classify({ onPylon, movedPx, heldMs, released }) {
  if (onPylon && movedPx > DRAG_PX) return 'drag';
  if (!released) return 'pending';
  if (movedPx > DRAG_PX) return 'none';
  if (onPylon) return heldMs >= HOLD_MS ? 'hold' : 'tapPylon';
  return heldMs < HOLD_MS * 1.6 ? 'tap' : 'none';
}

export function bindInput(canvas, { view, getWorld, act, onAction, enabled, canOvercharge }) {
  let g = null;
  const state = { hold: null };

  function down(ev) {
    if (!enabled() || g) return;
    const w = getWorld();
    if (!w) return;
    canvas.setPointerCapture?.(ev.pointerId);
    const id = view.pylonAt(w, ev.clientX, ev.clientY, ev.pointerType === 'mouse' ? 34 : 48);
    g = { id, x0: ev.clientX, y0: ev.clientY, t0: performance.now(), mode: 'pending', pointer: ev.pointerId, moved: 0 };
    ev.preventDefault();
  }

  function move(ev) {
    if (!g || ev.pointerId !== g.pointer) return;
    g.moved = Math.max(g.moved, Math.hypot(ev.clientX - g.x0, ev.clientY - g.y0));
    const mode = classify({ onPylon: g.id >= 0, movedPx: g.moved, heldMs: performance.now() - g.t0, released: false });
    if (mode === 'drag') {
      g.mode = 'drag';
      state.hold = null;
      view.drag = { id: g.id, to: view.screenToGround(ev.clientX, ev.clientY) };
    }
  }

  function up(ev) {
    if (!g || ev.pointerId !== g.pointer) return;
    const w = getWorld();
    const held = performance.now() - g.t0;
    if (w && g.mode === 'drag') {
      const to = view.screenToGround(ev.clientX, ev.clientY);
      if (to) onAction(act({ type: 'move', id: g.id, x: to.x, z: to.z }), 'move');
    } else if (w) {
      const mode = classify({ onPylon: g.id >= 0, movedPx: g.moved, heldMs: held, released: true });
      if (mode === 'tap') {
        const p = view.screenToGround(ev.clientX, ev.clientY);
        if (p) onAction(act({ type: 'strike', x: p.x, z: p.z }), 'strike');
      } else if (mode === 'hold') onAction(act({ type: 'overcharge', id: g.id }), 'overcharge');
      else if (mode === 'tapPylon') onAction(false, 'tapPylon');
    }
    view.drag = null;
    state.hold = null;
    g = null;
  }

  function cancel() { view.drag = null; state.hold = null; g = null; }

  // called every frame: shows the hold ring while an overcharge is possible
  state.tick = () => {
    if (!g || g.mode !== 'pending' || g.id < 0 || g.moved > DRAG_PX) { if (!g || g.mode !== 'pending') state.hold = null; return; }
    const held = performance.now() - g.t0;
    state.hold = held > 120 && canOvercharge(g.id) ? { id: g.id, k: held / HOLD_MS } : null;
  };

  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', cancel);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  return state;
}
