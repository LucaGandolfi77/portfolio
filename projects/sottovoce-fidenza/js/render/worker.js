/** Builds pieces of town and unpacks surfaces away from the main thread. */
import { World, inflate } from '../sim/world.js';
import { Buf } from './build.js';
import { house } from './facade.js';
import { ground } from './ground.js';
import { unpack } from './textures.js';
import { synth } from '../audio/synth.js';
let world, rows;
const S = 80;
async function init(base) {
  const [town, surf, sky] = await Promise.all([fetch(base + 'data/town.json').then((r) => r.json()), fetch(base + 'data/surface.bin').then((r) => r.arrayBuffer()).then(inflate), fetch(base + 'data/sky.bin').then((r) => r.arrayBuffer()).then(inflate)]);
  world = new World(town, surf, sky); rows = new Map();
  for (const b of town.b) { const p = b[6]; let x = 0, z = 0; for (let i = 0; i < p.length; i += 2) { x += p[i]; z += p[i + 1]; } const k = `${Math.floor(x / p.length * 2 / 10 / S)},${Math.floor(z / p.length * 2 / 10 / S)}`; if (!rows.has(k)) rows.set(k, []); rows.get(k).push(b); }
}
const box = (m) => { let a = 1e9, b = 1e9, c = 1e9, d = -1e9, e = -1e9, f = -1e9; const p = m.pos; for (let i = 0; i < p.length; i += 3) { a = Math.min(a, p[i]); d = Math.max(d, p[i]); b = Math.min(b, p[i + 1]); e = Math.max(e, p[i + 1]); c = Math.min(c, p[i + 2]); f = Math.max(f, p[i + 2]); } m.box = [a, b, c, d, e, f]; return m; };
let ready;
onmessage = async ({ data: q }) => {
  try {
    if (q.t === 'init') { ready = init(q.base); await ready; postMessage({ t: 'ready', keys: [...rows.keys()] }); return; }
    if (q.t === 'tex') { const o = await unpack(q.url, q.size, q.bump); postMessage({ t: 'tex', id: q.id, o }, [o.buffer]); return; }
    if (q.t === 'snd') { const o = synth(q.k); postMessage({ t: 'tex', id: q.id, o }, [o.buffer]); return; }
    await ready; const [i, j] = q.k.split(',').map(Number), B = new Buf(q.lod ? 16384 : 65536), signs = [];
    for (const r of rows.get(q.k) || []) house(B, r, q.lod, signs);
    const g = q.lod < 2 && q.inside ? ground(world, { x0: i * S, z0: j * S }, S, B).ground : null, out = { t: 'tile', k: q.k, lod: q.lod, walls: B.n ? box(B.done()) : null, ground: g && box(g), signs }, tr = [];
    for (const m of [out.walls, out.ground]) if (m) tr.push(m.pos.buffer, m.nor.buffer, m.uv.buffer, m.col.buffer, m.dat.buffer, m.idx.buffer); postMessage(out, tr);
  } catch (e) { postMessage({ t: 'error', m: String(e?.stack || e), k: q.k, id: q.id }); }
};
