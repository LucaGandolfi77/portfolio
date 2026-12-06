/**
 * gestures.js — quick camera gestures on the viewfinder.
 *
 *   swipe left / right  next / previous colour filter
 *   swipe up            open the effect browser
 *   double tap          switch camera
 *   pinch               digital zoom (1×–4×)
 *
 * The classifiers are pure (tested in tests/gestures.test.mjs); GestureLayer
 * wires them to pointer events and lets a caller claim a pointer first
 * (sticker dragging).
 */

export const ZOOM_MIN = 1;
export const ZOOM_MAX = 4;

export function classifySwipe(dx, dy, dt, { min = 48, maxTime = 700 } = {}) {
  if (!(dt <= maxTime)) return null;
  const ax = Math.abs(dx), ay = Math.abs(dy);
  if (Math.max(ax, ay) < min) return null;
  if (ax > ay * 1.3) return dx < 0 ? 'left' : 'right';
  if (ay > ax * 1.3) return dy < 0 ? 'up' : 'down';
  return null;
}

export function isTap(dx, dy, dt) {
  return Math.hypot(dx, dy) < 12 && dt < 320;
}

export function isDoubleTap(previous, current, { maxGap = 320, maxDistance = 40 } = {}) {
  if (!previous || !current) return false;
  return current.t - previous.t <= maxGap && Math.hypot(current.x - previous.x, current.y - previous.y) <= maxDistance;
}

export function clampZoom(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return ZOOM_MIN;
  return Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, n));
}

export function pinchZoom(startZoom, startDistance, distance) {
  if (!(startDistance > 0)) return clampZoom(startZoom);
  return clampZoom(startZoom * (distance / startDistance));
}

/**
 * When the input happened, not when the handler runs: a busy frame (face
 * tracking on a slow phone) must not turn a quick swipe into a slow one.
 */
function stamp(event) {
  return event && event.timeStamp > 0 ? event.timeStamp : performance.now();
}

export class GestureLayer {
  /**
   * handlers: { claim(event) → bool, swipe(dir), tap(event), doubleTap(event),
   *             zoom(value), zoomValue() → number }
   */
  constructor(element, handlers) {
    this.el = element;
    this.h = handlers;
    this.pointers = new Map();
    this.lastTap = null;
    this.pinch = null;
    this.claimed = false;
    this.tapTimer = 0;
    element.addEventListener('pointerdown', (event) => this.down(event));
    element.addEventListener('pointermove', (event) => this.move(event));
    element.addEventListener('pointerup', (event) => this.up(event));
    element.addEventListener('pointercancel', (event) => this.cancel(event));
  }

  down(event) {
    if (this.pointers.size === 0 && this.h.claim && this.h.claim(event)) { this.claimed = true; return; }
    if (this.claimed) return;
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, sx: event.clientX, sy: event.clientY, t: stamp(event) });
    try { this.el.setPointerCapture(event.pointerId); } catch (error) { /* synthetic event */ }
    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      this.pinch = { distance: Math.hypot(a.x - b.x, a.y - b.y), zoom: this.h.zoomValue ? this.h.zoomValue() : 1 };
    }
  }

  move(event) {
    if (this.claimed) return;
    const p = this.pointers.get(event.pointerId);
    if (!p) return;
    p.x = event.clientX;
    p.y = event.clientY;
    if (this.pinch && this.pointers.size >= 2) {
      const [a, b] = [...this.pointers.values()];
      if (this.h.zoom) this.h.zoom(pinchZoom(this.pinch.zoom, this.pinch.distance, Math.hypot(a.x - b.x, a.y - b.y)));
    }
  }

  up(event) {
    if (this.claimed) {
      if (this.pointers.size === 0) this.claimed = false;
      return;
    }
    const p = this.pointers.get(event.pointerId);
    if (!p) return;
    this.pointers.delete(event.pointerId);
    if (this.pinch) {
      if (this.pointers.size === 0) this.pinch = null;
      return;
    }
    const dx = event.clientX - p.sx, dy = event.clientY - p.sy, dt = stamp(event) - p.t;
    if (isTap(dx, dy, dt)) {
      const tap = { x: event.clientX, y: event.clientY, t: stamp(event) };
      if (isDoubleTap(this.lastTap, tap)) {
        this.lastTap = null;
        clearTimeout(this.tapTimer);
        if (this.h.doubleTap) this.h.doubleTap(event);
      } else {
        this.lastTap = tap;
        clearTimeout(this.tapTimer);
        this.tapTimer = setTimeout(() => { if (this.h.tap) this.h.tap(event); }, 330);
      }
      return;
    }
    const dir = classifySwipe(dx, dy, dt);
    if (dir && this.h.swipe) this.h.swipe(dir);
  }

  cancel(event) {
    this.pointers.delete(event.pointerId);
    if (this.pointers.size < 2) this.pinch = null;
    if (this.pointers.size === 0) this.claimed = false;
  }
}
