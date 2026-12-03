/* Minimal GLB reader for the tests (no three.js needed): header, JSON chunk, and a few helpers. */
import { readFileSync } from 'node:fs';

export function readGLB(path) {
  const d = readFileSync(path);
  if (d.readUInt32LE(0) !== 0x46546c67) throw new Error('not a GLB: ' + path);       // 'glTF'
  const jsonLen = d.readUInt32LE(12);
  const json = JSON.parse(d.subarray(20, 20 + jsonLen).toString('utf8'));
  const binStart = 20 + jsonLen + 8;
  return { json, bin: d.subarray(binStart), size: d.length };
}
/** Triangle count over all mesh primitives (indexed or not). */
export function triangles(json) {
  let n = 0;
  for (const m of json.meshes || []) for (const p of m.primitives) {
    const count = p.indices !== undefined ? json.accessors[p.indices].count : json.accessors[p.attributes.POSITION].count;
    n += count / 3;
  }
  return Math.round(n);
}
export const nodesByName = (json) => Object.fromEntries(json.nodes.map((n) => [n.name, n]));
export const nodesWith = (json, key, val) => json.nodes.filter((n) => n.extras && n.extras[key] === val);
/** Width and height of an embedded PNG image. */
export function pngSize(glb, imageIndex) {
  const bv = glb.json.bufferViews[glb.json.images[imageIndex].bufferView];
  const o = bv.byteOffset || 0;
  return { w: glb.bin.readUInt32BE(o + 16), h: glb.bin.readUInt32BE(o + 20) };
}
