/**
 * Packs the GLBs written by Blender with EXT_meshopt_compression (lossless on
 * the quantized data). Safe to run twice: packed files are left alone.
 *
 * Usage: node scripts/compress-models.mjs   (npm run blender calls it)
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MeshoptEncoder } from 'meshoptimizer';

const EXT = 'EXT_meshopt_compression';
const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public/assets/models');
await MeshoptEncoder.ready;

const pad = (n) => (4 - (n % 4)) % 4;

function pack(file) {
  const glb = readFileSync(file);
  const jsonLength = glb.readUInt32LE(12);
  const doc = JSON.parse(glb.subarray(20, 20 + jsonLength).toString('utf8'));
  if (doc.extensionsUsed?.includes(EXT)) return null;
  const bin = glb.subarray(20 + jsonLength + 8);
  const bytes = doc.bufferViews.map((v) => new Uint8Array(bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength)));

  // reorder every primitive for the vertex cache; it also packs tighter
  const touched = new Set();
  for (const mesh of doc.meshes) {
    for (const primitive of mesh.primitives) {
      const indexAccessor = doc.accessors[primitive.indices];
      const attributes = Object.values(primitive.attributes).map((i) => doc.accessors[i]);
      const views = [indexAccessor, ...attributes].map((a) => a.bufferView);
      if (views.some((v) => touched.has(v))) throw new Error(`${file}: shared bufferView`);
      views.forEach((v) => touched.add(v));
      const raw = bytes[indexAccessor.bufferView];
      const wide = indexAccessor.componentType === 5125;
      const View = wide ? Uint32Array : Uint16Array;
      const indices = new Uint32Array(new View(raw.slice().buffer, 0, indexAccessor.count));
      const [remap, unique] = MeshoptEncoder.reorderMesh(indices, true, true);
      bytes[indexAccessor.bufferView] = new Uint8Array(new View(indices).buffer);
      for (const accessor of attributes) {
        const view = doc.bufferViews[accessor.bufferView];
        view.byteStride ??= view.byteLength / accessor.count; // tightly packed
        const stride = view.byteStride;
        const source = bytes[accessor.bufferView];
        const target = new Uint8Array(unique * stride);
        for (let i = 0; i < accessor.count; i += 1) {
          if (remap[i] !== 0xffffffff) target.set(source.subarray(i * stride, (i + 1) * stride), remap[i] * stride);
        }
        bytes[accessor.bufferView] = target;
        accessor.count = unique;
      }
      doc.bufferViews[indexAccessor.bufferView].wide = wide;
    }
  }

  const chunks = [];
  let offset = 0;
  let plain = 0;
  doc.bufferViews.forEach((view, i) => {
    if (!touched.has(i)) throw new Error(`${file}: unused bufferView ${i}`);
    const isIndex = view.target === 34963;
    const size = isIndex ? (view.wide ? 4 : 2) : view.byteStride;
    delete view.wide;
    const count = bytes[i].length / size;
    const mode = isIndex ? 'TRIANGLES' : 'ATTRIBUTES';
    const packed = MeshoptEncoder.encodeGltfBuffer(bytes[i], count, size, mode);
    view.buffer = 1;
    view.byteOffset = plain;
    view.byteLength = bytes[i].length;
    plain += view.byteLength + pad(view.byteLength);
    view.extensions = { [EXT]: { buffer: 0, byteOffset: offset, byteLength: packed.length, byteStride: size, count, mode } };
    chunks.push(packed, new Uint8Array(pad(packed.length)));
    offset += packed.length + pad(packed.length);
  });
  doc.buffers = [{ byteLength: offset }, { byteLength: plain, extensions: { [EXT]: { fallback: true } } }];
  doc.extensionsUsed = [...(doc.extensionsUsed ?? []), EXT];
  doc.extensionsRequired = [...(doc.extensionsRequired ?? []), EXT];

  let json = Buffer.from(JSON.stringify(doc));
  json = Buffer.concat([json, Buffer.alloc(pad(json.length), 0x20)]);
  const head = Buffer.alloc(20);
  head.write('glTF', 0);
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(20 + json.length + 8 + offset, 8);
  head.writeUInt32LE(json.length, 12);
  head.write('JSON', 16);
  const binHead = Buffer.alloc(8);
  binHead.writeUInt32LE(offset, 0);
  binHead.write('BIN\0', 4);
  const out = Buffer.concat([head, json, binHead, ...chunks]);
  writeFileSync(file, out);
  return [glb.length, out.length];
}

let before = 0;
let after = 0;
for (const name of readdirSync(dir).filter((f) => f.endsWith('.glb'))) {
  const sizes = pack(path.join(dir, name));
  if (!sizes) continue;
  before += sizes[0];
  after += sizes[1];
}
console.log(`Modelli compressi: ${(before / 1e6).toFixed(1)} MB → ${(after / 1e6).toFixed(1)} MB`);
