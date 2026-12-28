// Reads the files written by blender/kit.py.
import * as THREE from '../../vendor/three.js';
import { material } from './shade.js';
const cache = new Map();
export async function fetchBin(url) { if (!cache.has(url)) cache.set(url, fetch(url).then(r => { if (!r.ok) throw Error(url + ' ' + r.status); return r.arrayBuffer(); }).catch(e => { cache.delete(url); throw e; })); return cache.get(url); }
export async function lightmap(url) { const i = new Image(); i.src = url; await i.decode(); const t = new THREE.Texture(i); t.colorSpace = THREE.NoColorSpace; t.flipY = true; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }
function geometry(buf, base, m) {
  const [vo, vn] = m.v, [io, il, is] = m.i, S = 20, d = new DataView(buf, base + vo, vn * S), P = new Uint16Array(vn * 4), N = new Int8Array(vn * 4), C = new Uint8Array(vn * 4), U = new Uint16Array(vn * 2);
  for (let i = 0; i < vn; i++) { const o = i * S; for (let k = 0; k < 4; k++) { P[i * 4 + k] = d.getUint16(o + k * 2, true); N[i * 4 + k] = d.getInt8(o + 8 + k); C[i * 4 + k] = d.getUint8(o + 12 + k); } U[i * 2] = d.getUint16(o + 16, true); U[i * 2 + 1] = d.getUint16(o + 18, true); }
  const g = new THREE.BufferGeometry(), A = (n, a, s) => g.setAttribute(n, new THREE.BufferAttribute(a, s, true)); A('aP', P, 4); A('aN', N, 4); A('aC', C, 4); A('aU', U, 2);
  const raw = buf.slice(base + io, base + io + il * is); g.setIndex(new THREE.BufferAttribute(is === 2 ? new Uint16Array(raw) : new Uint32Array(raw), 1));
  const lo = new THREE.Vector3(...m.lo), ex = new THREE.Vector3(...m.ex); g.boundingBox = new THREE.Box3(lo, lo.clone().add(ex)); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere()); return g;
}
/** Builds a fresh copy: { root, nodes: {name: Object3D}, spots, head } */
export async function loadModel(url, shared, only) {
  const buf = await fetchBin(url), jl = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, jl))), base = 4 + jl, root = new THREE.Group(), nodes = {}, list = [];
  head.nodes.forEach((n, i) => {
    let o; const skip = only && !(n.p >= 0 ? list[n.p] : n.n === only);
    if (skip) { list.push(null); return; }
    if (n.m) { const mt = material(shared, n.k === 'lit'); mt.uniforms.uLo.value.fromArray(n.m.lo); mt.uniforms.uEx.value.fromArray(n.m.ex); o = new THREE.Mesh(geometry(buf, base, n.m), mt); } else o = new THREE.Group();
    o.name = n.n; if (!(only && n.n === only)) o.position.fromArray(n.t); o.quaternion.fromArray(n.q); o.userData.home = { p: o.position.clone(), q: o.quaternion.clone() }; (n.p >= 0 ? list[n.p] : root).add(o); list.push(o); nodes[n.n] = o;
  });
  return { root, nodes, spots: head.spots, head };
}
export function dispose(root) { root.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); }
