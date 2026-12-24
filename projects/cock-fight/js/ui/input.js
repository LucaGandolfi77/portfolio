/* Player input: on-screen buttons, gestures on the arena and keyboard, turned into one intent per sim tick.
   Presses are latched until the next tick reads them; guard is a held state. */
export function createInput({ buttons, surface, onAny } = {}) {
  const pressed = {}; let guardKeys = 0, guardTouch = 0, enabled = true;
  const press = (k, v = true) => { if (!enabled) return; pressed[k] = v; onAny?.(k); };
  const off = [];
  const on = (el, ev, fn, opts) => { el.addEventListener(ev, fn, opts); off.push(() => el.removeEventListener(ev, fn, opts)); };

  for (const btn of buttons || []) {
    const act = btn.dataset.act;
    if (act === 'guard') {
      on(btn, 'pointerdown', (e) => { e.preventDefault(); btn.setPointerCapture?.(e.pointerId); guardTouch++; btn.classList.add('held'); onAny?.('guard'); });
      const up = (e) => { if (guardTouch > 0) guardTouch--; btn.classList.remove('held'); };
      on(btn, 'pointerup', up); on(btn, 'pointercancel', up); on(btn, 'lostpointercapture', () => { guardTouch = 0; btn.classList.remove('held'); });
    } else {
      on(btn, 'pointerdown', (e) => { e.preventDefault(); press(act, act === 'dodge' ? (btn.dataset.dir === 'r' ? 1 : -1) : true); btn.classList.add('tap'); setTimeout(() => btn.classList.remove('tap'), 120); });
    }
    on(btn, 'contextmenu', (e) => e.preventDefault());
  }

  // gestures on the arena: tap = jab, swipe up = heavy, swipe left/right = dodge, long press = guard
  if (surface) {
    let sx = 0, sy = 0, st = 0, id = null, holdTimer = 0, holding = false;
    on(surface, 'pointerdown', (e) => {
      id = e.pointerId; sx = e.clientX; sy = e.clientY; st = performance.now(); holding = false;
      clearTimeout(holdTimer); holdTimer = setTimeout(() => { holding = true; guardTouch++; onAny?.('guard'); }, 220);
    });
    const end = (e) => {
      if (e.pointerId !== id) return; id = null; clearTimeout(holdTimer);
      if (holding) { holding = false; guardTouch = Math.max(0, guardTouch - 1); return; }
      const dx = e.clientX - sx, dy = e.clientY - sy, d = Math.hypot(dx, dy);
      if (d < 18) press('jab');
      else if (Math.abs(dx) > Math.abs(dy)) press('dodge', dx > 0 ? 1 : -1);
      else if (dy < 0) press('heavy');
      else press('taunt');
    };
    on(surface, 'pointerup', end); on(surface, 'pointercancel', (e) => { clearTimeout(holdTimer); if (holding) guardTouch = Math.max(0, guardTouch - 1); holding = false; id = null; });
  }

  const KEYS = { KeyJ: 'jab', Space: 'jab', KeyK: 'heavy', KeyL: 'special', KeyT: 'taunt', KeyA: ['dodge', -1], ArrowLeft: ['dodge', -1], KeyD: ['dodge', 1], ArrowRight: ['dodge', 1], ArrowUp: 'heavy' };
  const GUARD = new Set(['KeyS', 'ArrowDown', 'ShiftLeft', 'ShiftRight']);
  const held = new Set();
  on(window, 'keydown', (e) => {
    if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    if (GUARD.has(e.code)) { if (!held.has(e.code)) { held.add(e.code); guardKeys++; onAny?.('guard'); } e.preventDefault(); return; }
    const k = KEYS[e.code]; if (!k || e.repeat) return;
    e.preventDefault();
    if (Array.isArray(k)) press(k[0], k[1]); else press(k);
  });
  on(window, 'keyup', (e) => { if (GUARD.has(e.code) && held.delete(e.code)) guardKeys = Math.max(0, guardKeys - 1); });
  on(window, 'blur', () => { held.clear(); guardKeys = 0; guardTouch = 0; });

  return {
    /** The intent for this tick (consumes presses). */
    read() {
      const it = { ...pressed, guard: enabled && (guardKeys > 0 || guardTouch > 0) };
      for (const k in pressed) delete pressed[k];
      return it;
    },
    setEnabled(v) { enabled = v; if (!v) { guardKeys = 0; guardTouch = 0; for (const k in pressed) delete pressed[k]; } },
    press, // used by the tutorial and tests
    destroy() { off.forEach((f) => f()); },
  };
}
