/* Shrinks the exported .glb files without any library: normals to int8, colours to uint8
 * (KHR_mesh_quantization), everything else untouched. */
import fs from 'node:fs';

const SIZE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const COUNT = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const READ = { 5121: ['readUInt8', 255], 5123: ['readUInt16LE', 65535], 5126: ['readFloatLE', 1], 5125: ['readUInt32LE', 1] };

export function pack(file) {
  const data = fs.readFileSync(file);
  const jsonLen = data.readUInt32LE(12);
  const gltf = JSON.parse(data.subarray(20, 20 + jsonLen).toString('utf8'));
  const bin = data.subarray(20 + jsonLen + 8);
  if (gltf.extensionsUsed?.includes('KHR_mesh_quantization')) return;
  const role = new Map();
  for (const m of gltf.meshes) for (const p of m.primitives) {
    for (const [name, a] of Object.entries(p.attributes)) role.set(a, name);
  }
  const chunks = [], views = [];
  let offset = 0;
  const accessors = gltf.accessors.map((acc, index) => {
    const view = gltf.bufferViews[acc.bufferView];
    const n = COUNT[acc.type], size = SIZE[acc.componentType];
    const stride = view.byteStride || n * size;
    const start = (view.byteOffset || 0) + (acc.byteOffset || 0);
    const next = { ...acc, bufferView: views.length };
    delete next.byteOffset;
    let out, outStride;
    const name = role.get(index);
    if (name === 'NORMAL' || name === 'COLOR_0') {
      outStride = 4;
      out = Buffer.alloc(acc.count * 4);
      const [fn, scale] = READ[acc.componentType];
      for (let i = 0; i < acc.count; i++) {
        for (let k = 0; k < 4; k++) {
          const v = k < n ? bin[fn](start + i * stride + k * size) / scale : 1;
          if (name === 'NORMAL') out.writeInt8(k < 3 ? Math.round(v * 127) : 0, i * 4 + k);
          else out.writeUInt8(Math.round(Math.max(0, Math.min(1, v)) * 255), i * 4 + k);
        }
      }
      next.componentType = name === 'NORMAL' ? 5120 : 5121;
      next.type = name === 'NORMAL' ? 'VEC3' : 'VEC4';
      next.normalized = true;
      delete next.min; delete next.max;
    } else {
      out = Buffer.alloc(acc.count * n * size);
      for (let i = 0; i < acc.count; i++) bin.copy(out, i * n * size, start + i * stride, start + i * stride + n * size);
    }
    views.push({ buffer: 0, byteOffset: offset, byteLength: out.length, ...(outStride ? { byteStride: outStride } : {}), ...(view.target ? { target: view.target } : {}) });
    const pad = Buffer.alloc((4 - (out.length % 4)) % 4);
    chunks.push(out, pad);
    offset += out.length + pad.length;
    return next;
  });
  Object.assign(gltf, { accessors, bufferViews: views, buffers: [{ byteLength: offset }], extensionsUsed: ['KHR_mesh_quantization'], extensionsRequired: ['KHR_mesh_quantization'] });
  let json = Buffer.from(JSON.stringify(gltf));
  json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 0x20)]);
  const head = Buffer.alloc(20), binHead = Buffer.alloc(8);
  head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + json.length + offset, 8);
  head.writeUInt32LE(json.length, 12); head.writeUInt32LE(0x4e4f534a, 16);
  binHead.writeUInt32LE(offset, 0); binHead.writeUInt32LE(0x004e4942, 4);
  fs.writeFileSync(file, Buffer.concat([head, json, binHead, ...chunks]));
}
