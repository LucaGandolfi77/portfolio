/* Miraggio Hotel — personaggi a strati. Gli atlas (1024 x ~2900) sono grandi: se ne caricano solo gli strati in uso
   e non si tingono mai interi. Ogni frame si compone (e tinge) in un canvas piccolo, tenuto in una cache LRU
   limitata in pixel (~20 MB). */
import { HAIRS, ACCS, byId } from '../content/items.js';

const BASE = 'assets/v2/chars/';
const MAX_PIXELS = 5_000_000;          // 5 Mpx * 4 byte = 20 MB
const ALWAYS = ['skin', 'pants', 'top', 'fixed'];

export class CharArt {
  constructor() {
    this.meta = null;
    this.bitmaps = new Map();          // layer -> ImageBitmap | 'loading'
    this.cells = new Map();            // key -> { canvas, w, h, dx, dy }
    this.pixels = 0;
  }
  async init() {
    const r = await fetch(BASE + 'meta.json');
    this.meta = await r.json();
    await Promise.all(ALWAYS.map((l) => this.load(l)));
  }
  layersFor(look) {
    const out = [...ALWAYS];
    const hair = byId(HAIRS, look.hairStyle);
    if (hair && hair.layer) out.push(hair.layer);
    const acc = byId(ACCS, look.acc);
    if (acc && acc.layer) out.push(acc.layer);
    return out.sort((a, b) => this.meta.order.indexOf(a) - this.meta.order.indexOf(b));
  }
  async load(layer) {
    if (this.bitmaps.has(layer) || !this.meta.layers[layer]) return;
    this.bitmaps.set(layer, 'loading');
    try {
      const res = await fetch(BASE + this.meta.layers[layer].file);
      const blob = await res.blob();
      const bmp = typeof createImageBitmap === 'function' ? await createImageBitmap(blob) : await imgFromBlob(blob);
      this.bitmaps.set(layer, bmp);
    } catch (e) {
      this.bitmaps.delete(layer);
    }
  }
  /* Tiene in memoria solo gli strati che servono ai look indicati (stanza corrente + giocatore). */
  retain(looks) {
    const need = new Set(ALWAYS);
    for (const l of looks) for (const x of this.layersFor(l)) need.add(x);
    for (const [layer, bmp] of this.bitmaps) {
      if (!need.has(layer) && bmp !== 'loading') {
        if (bmp.close) bmp.close();
        this.bitmaps.delete(layer);
        for (const k of [...this.cells.keys()]) if (k.includes('|' + layer + '|')) this.dropCell(k);
      }
    }
    return Promise.all([...need].map((l) => this.load(l)));
  }
  ready(look) { return this.meta && this.layersFor(look).every((l) => this.bitmaps.get(l) && this.bitmaps.get(l) !== 'loading'); }
  dropCell(k) {
    const c = this.cells.get(k);
    if (!c) return;
    this.pixels -= c.w * c.h;
    this.cells.delete(k);
  }
  /* frame composto e tinto, o null se gli strati non sono ancora pronti */
  cell(look, view, anim, i) {
    if (!this.meta) return null;
    const a = this.meta.anims[anim] ? anim : 'idle';
    const n = this.meta.anims[a].frames;
    const fi = ((i % n) + n) % n;
    const layers = this.layersFor(look);
    const key = [look.skin, look.hair, look.top, look.pants, '|' + layers.join('|') + '|', view, a, fi].join(',');
    const hit = this.cells.get(key);
    if (hit) { this.cells.delete(key); this.cells.set(key, hit); return hit; }
    if (!this.ready(look)) return null;
    // tutti gli strati condividono la stessa disposizione dei frame
    const f = this.meta.frames[view + ':' + a + ':' + fi];
    if (!f) return null;
    const w = f[2], h = f[3], x0 = f[4], y0 = f[5];
    const cv = makeCanvas(w, h);
    const g = cv.getContext('2d');
    const tmp = makeCanvas(w, h);
    const t = tmp.getContext('2d');
    for (const l of layers) {
      const bmp = this.bitmaps.get(l);
      const tint = this.meta.layers[l].tint;
      if (!tint) { g.drawImage(bmp, f[0], f[1], w, h, 0, 0, w, h); continue; }
      t.globalCompositeOperation = 'source-over';
      t.clearRect(0, 0, w, h);
      t.drawImage(bmp, f[0], f[1], w, h, 0, 0, w, h);
      t.globalCompositeOperation = 'multiply';
      t.fillStyle = look[tint] || '#ffffff';
      t.fillRect(0, 0, w, h);
      t.globalCompositeOperation = 'destination-in';
      t.drawImage(bmp, f[0], f[1], w, h, 0, 0, w, h);
      g.drawImage(tmp, 0, 0);
    }
    const out = { canvas: cv, w, h, dx: x0, dy: y0 };
    this.cells.set(key, out);
    this.pixels += w * h;
    while (this.pixels > MAX_PIXELS && this.cells.size > 1) this.dropCell(this.cells.keys().next().value);
    return out;
  }
  anim(name) { return (this.meta && this.meta.anims[name]) || { frames: 1, fps: 1, loop: true }; }
}

function makeCanvas(w, h) {
  if (typeof OffscreenCanvas === 'function') return new OffscreenCanvas(Math.max(1, w), Math.max(1, h));
  const c = document.createElement('canvas');
  c.width = Math.max(1, w); c.height = Math.max(1, h);
  return c;
}
function imgFromBlob(blob) {
  return new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = rej;
    im.src = URL.createObjectURL(blob);
  });
}
