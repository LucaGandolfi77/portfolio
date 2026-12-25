/** Reads the .csp packs written by blender/cs/pack.py. */
const TYPES = { i2: Int16Array, i1: Int8Array, u1: Uint8Array, u2: Uint16Array, u4: Uint32Array };

async function gunzip(buf) {
  const b = new Uint8Array(buf); if (b[0] !== 0x1f || b[1] !== 0x8b) return buf; // a server already unpacked it
  return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

export async function loadPack(url, tries = 3) {
  for (let i = 0; ; i++) {
    try { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); return parse(await gunzip(await r.arrayBuffer())); } catch (e) { if (i + 1 >= tries) throw e; await new Promise((f) => setTimeout(f, 500 * (i + 1))); }
  }
}

export function parse(buf) {
  const dv = new DataView(buf); if (dv.getUint32(0, false) !== 0x43535031) throw new Error('not a CSP1 pack');
  const len = dv.getUint32(4, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, len))), base = 8 + len;
  const arr = (q, t) => new TYPES[t](buf, base + q[0], q[1]);
  const mesh = (m) => ({ n: m.n, tris: m.tris, scale: m.scale, pos: arr(m.pos, 'i2'), nor: arr(m.nor, 'i1'), col: arr(m.col, 'u1'), idx: arr(m.idx, m.n < 65536 ? 'u2' : 'u4'), bone: m.bone ? arr(m.bone, 'u1') : null });
  /** columns of differences -> frames x k floats */
  const undo = (q, f, scale) => { const d = arr(q, 'i2'), k = d.length / f, o = new Float32Array(d.length); for (let c = 0; c < k; c++) { let v = 0; for (let i = 0; i < f; i++) { v += d[c * f + i]; o[i * k + c] = v * scale; } } return o; };
  const out = { ...h };
  if (h.lod) out.lod = h.lod.map(mesh);
  if (h.who) out.who = Object.fromEntries(Object.entries(h.who).map(([k, l]) => [k, l.map(mesh)]));
  for (const g of ['modules', 'props']) if (h[g]) out[g] = Object.fromEntries(Object.entries(h[g]).map(([k, l]) => [k, l.map(mesh)]));
  if (h.clips) for (const c of Object.values(out.clips)) { c.q = undo(c.q, c.f, 1 / 32767); if (c.t) c.t = undo(c.t, c.f, h.span / 32767); if (c.s) c.s = undo(c.s, c.f, h.span / 32767); }
  if (h.rest) out.rest = new Float32Array(h.rest);
  return out;
}
