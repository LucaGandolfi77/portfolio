/* Miraggio Hotel — telecamera che segue il protagonista. Pura: niente DOM, testata in Node.
   Misure: vw/vh e x/y in px CSS; room = { w, h, outdoor } in px asset (immagini 2x). Zoom z: 1 px asset = z/2 px CSS. */
const PAD = 56;            // aria intorno alle stanze interne, quando non entrano nello schermo
const LEAD = 46;           // quanto la camera anticipa la direzione di marcia
const FOLLOW = 6.5;        // rapidità dell'inseguimento (1/s), uguale a 30, 60 o 120 fps

export function baseZoom(vw, vh) {
  if (vw < 600) return 1.3;
  return Math.max(1.35, Math.min(2, Math.min(vw, vh * 1.6) / 820));
}
/* Dentro: zoom comodo, la camera segue se la stanza non entra. Fuori: il paesaggio copre sempre tutto lo schermo. */
export function zoomFor(room, vw, vh) {
  const z = baseZoom(vw, vh);
  return room.outdoor ? Math.max(z, vw / (room.w / 2), vh / (room.h / 2)) : z;
}
function axis(size, view, lo, hi, focus, pad) {
  // posizione del bordo della stanza: centrata se entra tra lo e hi, altrimenti punta sul fuoco senza uscire dai bordi
  const span = hi - lo;
  if (size <= span) return lo + (span - size) / 2;
  return Math.min(lo + pad, Math.max(hi - pad - size, lo + span / 2 - focus));
}
export function targetFor(room, z, vw, vh, insets, fx, fy) {
  const s = z / 2;
  if (room.outdoor) {
    // il fuoco sta al centro dello spazio libero tra barra e pulsanti, ma l'immagine copre anche dietro di loro
    const mid = (insets.top + vh - insets.bottom) / 2;
    return {
      x: Math.min(0, Math.max(vw - room.w * s, vw / 2 - fx * s)),
      y: Math.min(0, Math.max(vh - room.h * s, mid - fy * s))
    };
  }
  return {
    x: axis(room.w * s, vw, 0, vw, fx * s, PAD),
    y: axis(room.h * s, vh, insets.top, vh - insets.bottom, fy * s, PAD / 2)
  };
}
export class Camera {
  constructor() {
    this.x = 0; this.y = 0; this.z = 1;
    this.lead = { x: 0, y: 0 };
    this.peek = { x: 0, y: 0 };
    this.last = null;
  }
  reset() { this.lead = { x: 0, y: 0 }; this.peek = { x: 0, y: 0 }; this.last = null; }
  /* trascinamento: dx/dy in px CSS */
  drag(dx, dy) { this.peek.x += dx; this.peek.y += dy; this.x += dx; this.y += dy; }
  update(room, view, focus, dt, opts = {}) {
    const { vw, vh, insets } = view;
    const s = this.z / 2;
    const moving = !!opts.moving;
    // anticipo morbido nella direzione di marcia
    let lx = 0, ly = 0;
    if (moving && this.last && !opts.reduced) {
      const dx = focus[0] - this.last[0], dy = focus[1] - this.last[1];
      const d = Math.hypot(dx, dy);
      if (d > 0.01) { lx = dx / d * LEAD; ly = dy / d * LEAD; }
    }
    this.last = [focus[0], focus[1]];
    const kl = 1 - Math.exp(-2.5 * dt);
    this.lead.x += (lx - this.lead.x) * kl;
    this.lead.y += (ly - this.lead.y) * kl;
    // chi cammina torna al centro: lo sguardo spostato col dito si riassorbe
    if (moving && !opts.dragging) { const kp = opts.reduced ? 1 : 1 - Math.exp(-5 * dt); this.peek.x -= this.peek.x * kp; this.peek.y -= this.peek.y * kp; }
    const base = targetFor(room, this.z, vw, vh, insets, focus[0] + this.lead.x / s, focus[1] + this.lead.y / s);
    // lo sguardo spostato parte da dove la camera è davvero, e si ferma ai bordi
    const max = targetFor(room, this.z, vw, vh, insets, -1e6, -1e6), min = targetFor(room, this.z, vw, vh, insets, 1e6, 1e6);
    const t = { x: Math.min(max.x, Math.max(min.x, base.x + this.peek.x)), y: Math.min(max.y, Math.max(min.y, base.y + this.peek.y)) };
    this.peek.x = t.x - base.x; this.peek.y = t.y - base.y;
    const k = opts.snap || opts.reduced || opts.dragging ? 1 : 1 - Math.exp(-FOLLOW * dt);
    this.x += (t.x - this.x) * k;
    this.y += (t.y - this.y) * k;
  }
}
/* Punto sul bordo dell'area libera verso cui indicare qualcosa fuori vista; null se è già visibile. */
export function edgePoint(x, y, box, margin = 0) {
  if (x >= box.x0 - margin && x <= box.x1 + margin && y >= box.y0 - margin && y <= box.y1 + margin) return null;
  const cx = (box.x0 + box.x1) / 2, cy = (box.y0 + box.y1) / 2;
  const dx = x - cx, dy = y - cy;
  const k = Math.min(dx ? ((dx > 0 ? box.x1 : box.x0) - cx) / dx : Infinity, dy ? ((dy > 0 ? box.y1 : box.y0) - cy) / dy : Infinity);
  return { x: cx + dx * k, y: cy + dy * k, a: Math.atan2(dy, dx) };
}
