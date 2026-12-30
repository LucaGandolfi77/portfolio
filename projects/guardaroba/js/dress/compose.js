/*
 * Puts an avatar and what it wears into one picture: layer order, feet inside shoes, contact shadows.
 * Works on plain pixel buffers, so the same code draws the stage, the saved look and the tests.
 */
import { castShadow, image, over } from './raster.js';
import { PX, VIEW, leaning, readGarment, shoeTop, turned, wear } from './worn.js';
import { HAIR_LEVEL, layers, level } from '../data/model.js';

/** Straightens a cut-out that leans in its photo and reads its landmarks. Returns {tex, p, turn}. */
export function prepare(tex, cat, sub, turn) {
  let p = readGarment(tex, cat, sub); const a = turn ?? (p ? leaning(p, cat) : 0);
  if (Math.abs(a) > 1.2 && Math.abs(a) < 40) { tex = turned(tex, a); p = readGarment(tex, cat, sub); return { tex, p, turn: a }; }
  return { tex, p, turn: 0 };
}

/** Garment layer on the avatar, cached on the garment object until something about it changes. */
export function layerOf(g, body, bodyKey, opts) {
  const key = JSON.stringify([bodyKey, g.adj || {}, g.sub || '', g.points || 0, opts?.open || 0]); if (g.layer?.key === key) return g.layer.img;
  const img = wear(g.tex, g.cat, { ...g.p, ...(g.points || {}) }, body, { w: VIEW.w * PX, h: VIEW.h * PX, q: PX }, { ...(g.adj || {}), open: opts?.open || 0 }, g.sub); g.layer = { key, img }; return img;
}

/**
 * @param av result of buildAvatar; worn list of {id, cat, tuck, over, under, open}; garments Map id → {tex, p, cat, sub, adj}
 * `skip` leaves one piece out (it is being dragged). Returns an image of VIEW size.
 */
export function compose(av, bodyKey, worn, garments, { skip } = {}) {
  const w = VIEW.w * PX, h = VIEW.h * PX, L = av.body.L, o = image(w, h), list = layers(worn).filter((x) => garments.get(x.id)?.p && x.id !== skip), shoe = list.find((x) => x.cat === 'shoes'), sg = shoe && garments.get(shoe.id), side = !!sg?.p.view?.side, cut = Math.round((VIEW.h - (side ? Math.min(L.ankle + 1, shoeTop(sg.p, L, sg.adj) - 1.5) : L.ankle + 1)) * PX);
  if (av.back) over(o, av.back);
  const person = image(w, h); person.d.set(av.bare.d); if (shoe) person.d.fill(0, cut * w * 4); over(o, person); let hair = !av.hair;
  const HAIR = () => { if (!hair) { castShadow(o, av.hair, 0, 4, 8, 0.22); over(o, av.hair); hair = true; } };
  for (const x of list) {
    if (level(x) >= HAIR_LEVEL) HAIR(); const g = garments.get(x.id), l = layerOf(g, av.body, bodyKey, x), thin = x.cat === 'jewel' || x.cat === 'glasses' || x.cat === 'belt';
    castShadow(o, l, thin ? 1 : 3, thin ? 3 : 7, thin ? 4 : 14, thin ? 0.35 : 0.42); over(o, l);
    if (x.cat === 'shoes' && !side) { // the leg goes into the shoe: draw its last centimetres back over the opening
      const r = image(w, h), low = (VIEW.h - L.ankle + 5.5) * PX; for (let y = Math.max(0, Math.floor(cut - 60)); y < low && y < h; y++) for (let X = 0; X < w; X++) { const cx = Math.abs(X / PX - VIEW.w / 2) - L.ank[0]; if ((y - low) / PX + 0.16 * cx * cx < 0 && Math.abs(cx) < 5) { const i = (y * w + X) * 4; r.d.set(av.bare.d.subarray(i, i + 4), i); } } over(o, r);
    }
  }
  HAIR(); return o;
}

/** The topmost piece under a point of the stage (picture pixels), for tapping clothes directly. */
export function pieceAt(worn, garments, x, y) {
  const w = VIEW.w * PX, X = Math.round(x), Y = Math.round(y); if (X < 0 || Y < 0 || X >= w || Y >= VIEW.h * PX) return null;
  for (const it of layers(worn).reverse()) { const l = garments.get(it.id)?.layer?.img; if (!l) continue; for (const [a, b] of [[0, 0], [8, 0], [-8, 0], [0, 8], [0, -8]]) { const qx = X + a, qy = Y + b; if (qx >= 0 && qy >= 0 && qx < w && qy < l.h && l.d[(qy * w + qx) * 4 + 3] > 90) return it.id; } }
  return null;
}
