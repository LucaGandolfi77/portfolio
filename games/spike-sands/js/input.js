/* Input: the whole court is one big touch area. Every press is queued with its wall-clock time (performance.now), so the
   game can judge timing to the millisecond even between frames; when the finger lifts, the gesture (tap, swipe, hold) is queued too.
   Keyboard: Space / Enter = tap; arrows or WASD + Space = a swipe in that direction; Shift + Space = a short (soft) gesture. */
import { classify } from './timing.js';

export function createInput(area) {
  const q = [], downs = new Map(), held = new Set();
  const push = (e) => q.push(e);
  area.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    downs.set(e.pointerId, { x: e.clientX, y: e.clientY, at: performance.now() }); area.setPointerCapture?.(e.pointerId);
    push({ type: 'down', at: performance.now(), x: e.clientX, y: e.clientY }); e.preventDefault();
  });
  const up = (e) => {
    const d = downs.get(e.pointerId); if (!d) return; downs.delete(e.pointerId);
    const g = classify({ dx: e.clientX - d.x, dy: e.clientY - d.y, dt: (performance.now() - d.at) / 1000 });
    push({ type: 'gesture', ...g, at: d.at, end: performance.now() });
  };
  area.addEventListener('pointerup', up); area.addEventListener('pointercancel', up);

  const DIRS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down' };
  addEventListener('keydown', (e) => {
    if (e.target?.tagName === 'INPUT' || e.target?.tagName === 'BUTTON' && (e.code === 'Space' || e.code === 'Enter')) return;
    if (DIRS[e.code]) { held.add(DIRS[e.code]); e.preventDefault(); return; }
    if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) {
      e.preventDefault(); const at = performance.now(), dir = [...held].pop() || null;
      push({ type: 'down', at, key: true });
      push({ type: 'gesture', kind: dir ? 'swipe' : 'tap', dir, short: e.shiftKey, at, end: at, key: true });
    }
    if (e.code === 'Escape' || e.code === 'KeyP') push({ type: 'pause' });
  });
  addEventListener('keyup', (e) => { if (DIRS[e.code]) held.delete(DIRS[e.code]); });
  addEventListener('blur', () => held.clear());
  return { drain: () => q.splice(0, q.length), push };
}
