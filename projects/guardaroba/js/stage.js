/* The picture of the dressed avatar: loads garments, draws, and lets you drag one of them. */
import { buildAvatar } from './avatar.js';
import { compose, layerOf, pieceAt, prepare } from './dress/compose.js';
import { PX, VIEW } from './dress/worn.js';
import { free, rgbaOf, toCanvas } from './photo.js';
import { S, emit, item, kv, pic, saveItem } from './state.js';

export const W = VIEW.w * PX, H = VIEW.h * PX;
const G = new Map(); let av = null, avKey = '';
const live = (i, g) => { g.cat = i.cat; g.sub = i.sub || ''; g.adj = i.adj; if (i.points && g.pv !== i.pv) { g.points = Object.fromEntries(Object.entries(i.points).map(([k, [x, y]]) => [k, { x: x * g.tex.w, y: y * g.tex.h }])); g.layer = null; } else if (!i.points) g.points = null; g.pv = i.pv; return g; };
/** Cut-out in memory, straightened and read. At most two dozen are kept. */
export async function garment(i) {
  const key = `${i.cat}|${i.sub || ''}|${i.rev || 0}`; let g = G.get(i.id);
  if (!g || g.key !== key) { const b = await pic(i.id, 'cut'); if (!b) return null; const c = await toCanvas(b), tex = rgbaOf(c); free(c); g = { key, ...prepare(tex, i.cat, i.sub || '') }; }
  G.delete(i.id); G.set(i.id, g); if (G.size > 24) for (const k of G.keys()) { if (!S.worn.some((w) => w.id === k)) { G.delete(k); break; } } return live(i, g);
}
export const forget = (id) => G.delete(id);

async function avatarFor(spec) { const k = JSON.stringify(spec); if (k !== avKey || !av) { av = await buildAvatar(spec); avKey = k; } return av; }

/** Draws `worn` on `spec` and returns the pixels; used for the stage and for saved looks. */
export async function picture(worn, spec = S.avatar, opts) {
  const a = await avatarFor(spec), key = avKey, map = new Map(); for (const w of worn) { const i = item(w.id), g = i && (await garment(i).catch(() => null)); if (g) map.set(w.id, g); await new Promise((r) => setTimeout(r)); } return { img: compose(a, key, worn, map, opts), map };
}

export class Stage {
  constructor(canvas, ghost) { Object.assign(this, { canvas, ghost, busy: false, again: false, map: new Map() }); canvas.width = ghost.width = W; canvas.height = ghost.height = H; this.g = canvas.getContext('2d'); }
  /** Coalesces: many quick changes give one extra drawing, not a queue of them. */
  async draw() {
    if (this.busy) { this.again = true; return this.wait; } this.busy = true; emit('drawing');
    this.wait = (async () => { do { this.again = false; try { const { img, map } = await picture(S.worn); this.map = map; if (!this.again) this.show(img); } catch (e) { console.error('[guardaroba] draw', e); emit('draw-failed'); } } while (this.again); this.busy = false; emit('drawn'); })(); return this.wait;
  }
  show(img) { this.g.putImageData(new ImageData(img.d, img.w, img.h), 0, 0); this.ghost.hidden = true; this.ready = true; }
  point(e) { const r = this.canvas.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H, W / r.width]; }
  hit(e) { const [x, y] = this.point(e); return pieceAt(S.worn, this.map, x, y); }
  /** Lifts one piece onto its own canvas so that it follows the finger without redrawing everything. */
  lift(id) { const g = this.map.get(id), w = S.worn.find((x) => x.id === id); if (!g || !av) return false; const l = layerOf(g, av.body, avKey, w), x = this.ghost.getContext('2d'); x.putImageData(new ImageData(new Uint8ClampedArray(l.d), l.w, l.h), 0, 0); const rest = compose(av, avKey, S.worn, this.map, { skip: id }); this.g.putImageData(new ImageData(rest.d, rest.w, rest.h), 0, 0); this.ghost.hidden = false; let a = 0, b = 0, n = 0; for (let y = 0; y < l.h; y += 8) for (let X = 0; X < l.w; X += 8) if (l.d[(y * l.w + X) * 4 + 3] > 99) { a += X; b += y; n++; } this.ghost.style.transformOrigin = `${(a / n / W) * 100}% ${(b / n / H) * 100}%`; this.move(0, 0, 1); return true; }
  move(dx, dy, k, r = 0) { this.ghost.style.transform = `translate(${(dx / W) * 100}%, ${(dy / H) * 100}%) scale(${k}) rotate(${r}rad)`; }
}

export const NO_ADJ = { dx: 0, dy: 0, wide: 1, long: 1, sleeve: 1, rot: 0 };
const lim = (v, a, b) => Math.max(a, Math.min(b, v));
export async function adjust(id, change) { const i = item(id); if (!i) return; const a = { ...NO_ADJ, ...i.adj, ...change }; a.dx = lim(a.dx, -40, 40); a.dy = lim(a.dy, -60, 60); a.wide = lim(a.wide, 0.5, 2); a.long = lim(a.long, 0.4, 2); a.sleeve = lim(a.sleeve, 0.2, 1.8); return saveItem({ ...i, adj: a }); }
export const wornChanged = () => { kv('worn', S.worn); emit('worn'); };
export const PXCM = PX;
