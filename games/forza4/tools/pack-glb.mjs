// Shrinks our own GLB files in place with KHR_mesh_quantization: 16-bit positions, 8-bit normals,
// 16-bit colours and UVs. Each mesh moves to a scaled child node, so named nodes keep a clean transform.
import fs from 'node:fs';
const N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }, T = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
for (const file of process.argv.slice(2)) {
  const b = fs.readFileSync(file), jl = b.readUInt32LE(12), g = JSON.parse(b.subarray(20, 20 + jl)), bin = b.subarray(28 + jl);
  if (g.extensionsUsed?.includes('KHR_mesh_quantization')) { console.log('already packed', file); continue; }
  const read = i => { const a = g.accessors[i], v = g.bufferViews[a.bufferView], n = N[a.type], C = T[a.componentType], o = (v.byteOffset || 0) + (a.byteOffset || 0);
    if (v.byteStride && v.byteStride !== n * C.BYTES_PER_ELEMENT) throw Error('interleaved');
    return { a, n, d: new C(bin.buffer.slice(bin.byteOffset + o, bin.byteOffset + o + a.count * n * C.BYTES_PER_ELEMENT)) }; };
  const chunks = [], views = [], acc = []; let off = 0;
  const view = (data, stride, target) => { const u = Buffer.from(data.buffer, data.byteOffset, data.byteLength); while (off % 4) { chunks.push(Buffer.alloc(1)); off++; }
    views.push({ buffer: 0, byteOffset: off, byteLength: u.length, ...(stride && { byteStride: stride }), ...(target && { target }) }); chunks.push(u); off += u.length; return views.length - 1; };
  const scales = g.meshes.map(m => { let s = 0; for (const p of m.primitives) for (const x of read(p.attributes.POSITION).d) s = Math.max(s, Math.abs(x)); return s; });
  g.meshes.forEach((m, mi) => { for (const p of m.primitives) {
    for (const [k, i] of Object.entries(p.attributes)) {
      const { a, n, d } = read(i); let out, stride, type, extra = {};
      if (k === 'POSITION') { const s = scales[mi]; out = new Int16Array(a.count * 4); for (let j = 0; j < a.count; j++) for (let q = 0; q < 3; q++) out[j * 4 + q] = Math.round(d[j * 3 + q] / s * 32767); stride = 8; type = 5122;
        const lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]; for (let j = 0; j < a.count; j++) for (let q = 0; q < 3; q++) { lo[q] = Math.min(lo[q], out[j * 4 + q]); hi[q] = Math.max(hi[q], out[j * 4 + q]); } extra = { min: lo, max: hi }; }
      else if (k === 'NORMAL') { out = new Int8Array(a.count * 4); for (let j = 0; j < a.count; j++) for (let q = 0; q < 3; q++) out[j * 4 + q] = Math.round(d[j * 3 + q] * 127); stride = 4; type = 5120; }
      else if (k.startsWith('COLOR')) { const f = d instanceof Float32Array ? 65535 : d instanceof Uint8Array ? 257 : 1; out = new Uint16Array(a.count * 4).fill(65535); for (let j = 0; j < a.count; j++) for (let q = 0; q < 3; q++) out[j * 4 + q] = Math.min(65535, Math.max(0, Math.round(d[j * n + q] * f))); stride = 8; type = 5123; a.type = 'VEC4'; }
      else { out = new Uint16Array(a.count * 2); for (let j = 0; j < d.length; j++) out[j] = Math.min(65535, Math.max(0, Math.round(d[j] * 65535))); stride = 4; type = 5123; }
      acc.push({ bufferView: view(out, stride, 34962), componentType: type, normalized: true, count: a.count, type: a.type, ...extra }); p.attributes[k] = acc.length - 1;
    }
    const { a, d } = read(p.indices); const small = Math.max(...[d.reduce((x, y) => Math.max(x, y), 0)]) < 65535, out = small ? Uint16Array.from(d) : d;
    acc.push({ bufferView: view(out, 0, 34963), componentType: small ? 5123 : 5125, count: a.count, type: 'SCALAR' }); p.indices = acc.length - 1;
  } });
  for (const im of g.images || []) { const v = g.bufferViews[im.bufferView]; im.bufferView = view(new Uint8Array(bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength)), 0); }
  for (const n of [...g.nodes]) if (n.mesh !== undefined) { const s = scales[n.mesh]; g.nodes.push({ name: n.name + '_mesh', mesh: n.mesh, scale: [s, s, s] }); (n.children ||= []).push(g.nodes.length - 1); delete n.mesh; }
  g.accessors = acc; g.bufferViews = views; g.buffers = [{ byteLength: (off + 3) & ~3 }];
  for (const k of ['extensionsUsed', 'extensionsRequired']) g[k] = [...new Set([...(g[k] || []), 'KHR_mesh_quantization'])];
  let j = Buffer.from(JSON.stringify(g)); j = Buffer.concat([j, Buffer.alloc((4 - j.length % 4) % 4, 32)]);
  let body = Buffer.concat(chunks); body = Buffer.concat([body, Buffer.alloc((4 - body.length % 4) % 4)]);
  const h = Buffer.alloc(20), h2 = Buffer.alloc(8); h.write('glTF'); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + j.length + body.length, 8); h.writeUInt32LE(j.length, 12); h.writeUInt32LE(0x4E4F534A, 16); h2.writeUInt32LE(body.length, 0); h2.writeUInt32LE(0x004E4942, 4);
  fs.writeFileSync(file, Buffer.concat([h, j, h2, body])); console.log(file, b.length, '->', 28 + j.length + body.length);
}
