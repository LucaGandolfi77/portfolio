/* Input: the whole court is one big touch area. Every press is queued with its wall-clock time (performance.now), so the
   game can judge timing to the millisecond even between frames; when the finger lifts, the gesture (tap, swipe, hold) is queued too.
   Keyboard (rebindable, see keymap.js): the tap key = tap; a direction key held + the tap key = a swipe that way; Shift + tap = a short (soft) gesture. */
import { classify } from './timing.js';
import { DEFAULT, actionOf } from './keymap.js';

export function createInput(area) {
  const q = [], downs = new Map(), held = new Set();
  const push = (e) => q.push(e);
  area.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    downs.set(e.pointerId, { x: e.clientX, y: e.clientY, at: performance.now() }); area.setPointerCapture?.(e.pointerId);
    push({ type: 'down', at: performance.now(), x: e.clientX, y: e.clientY }); e.preventDefault();
  });
  /* while the finger drags, say where it is aiming (only when that changes), so the game can show it on the sand */
  area.addEventListener('pointermove', (e) => {
    const d = downs.get(e.pointerId); if (!d) return;
    const g = classify({ dx: e.clientX - d.x, dy: e.clientY - d.y }), key = g.kind === 'swipe' ? g.dir + (g.short ? 's' : '') : ''; if (key === (d.aim || '')) return;
    d.aim = key; push({ type: 'aim', dir: g.dir, short: g.short, at: performance.now() });
  });
  const up = (e) => {
    const d = downs.get(e.pointerId); if (!d) return; downs.delete(e.pointerId);
    const g = classify({ dx: e.clientX - d.x, dy: e.clientY - d.y, dt: (performance.now() - d.at) / 1000 });
    push({ type: 'gesture', ...g, at: d.at, end: performance.now() });
  };
  area.addEventListener('pointerup', up); area.addEventListener('pointercancel', up);

  let map = DEFAULT; const FIXED = { ArrowDown: 'down', KeyS: 'down' };
  const dirOf = (code) => { const a = actionOf(map, code); return a === 'left' || a === 'right' || a === 'up' ? a : FIXED[code] || null; };
  addEventListener('keydown', (e) => {
    if (e.target?.tagName === 'INPUT' || e.target?.tagName === 'BUTTON' && (e.code === 'Space' || e.code === 'Enter')) return;
    const d = dirOf(e.code), a = actionOf(map, e.code);
    if (d) { held.add(d); e.preventDefault(); return; }
    if (a === 'tap' && !e.repeat) {
      e.preventDefault(); const at = performance.now(), dir = [...held].pop() || null;
      push({ type: 'down', at, key: true }); if (dir) push({ type: 'aim', dir, short: e.shiftKey, at });
      push({ type: 'gesture', kind: dir ? 'swipe' : 'tap', dir, short: e.shiftKey, at, end: at, key: true });
    }
    if (a === 'pause') push({ type: 'pause' });
  });
  addEventListener('keyup', (e) => { const d = dirOf(e.code); if (d) held.delete(d); });
  addEventListener('blur', () => held.clear());
  return { drain: () => q.splice(0, q.length), push, setMap: (m) => { map = m || DEFAULT; held.clear(); } };
}
