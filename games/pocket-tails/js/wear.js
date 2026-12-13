/* Pocket Tails: hats and collars. Procedural stand-ins built from toon primitives; items.glb (Blender) nodes `wear_<id>` replace them when loaded.
   Hats are modelled around the origin of the head attach point (top of the head); collars around the neck attach point. */
import { THREE, toon } from './gfx.js';
import { WEAR } from './data.js';

let glb = null;
export function setGlbWear(map) { glb = map; }
const mesh = (g, m, p, s, r) => { const o = new THREE.Mesh(g, m); o.position.set(...p); if (s) o.scale.set(...s); if (r) o.rotation.set(...r); return o; };
export function makeWear(id, scale = 1) {
  const w = WEAR[id]; if (!w) return null;
  if (glb && glb.has(id)) { const o = glb.get(id).clone(true); o.scale.multiplyScalar(scale); return o; }
  const g = new THREE.Group(), c = toon(w.color), white = toon('#ffffff'), dark = toon('#3b3440');
  if (w.slot === 'collar') {
    if (id === 'collar_scarf') { g.add(mesh(new THREE.TorusGeometry(0.098, 0.034, 8, 22), c, [0, 0, 0], null, [Math.PI / 2 - 0.35, 0, 0])); g.add(mesh(new THREE.BoxGeometry(0.05, 0.13, 0.025), toon('#fff6f0'), [0.06, -0.09, -0.07], null, [0.2, 0, 0.15])); g.add(mesh(new THREE.TorusGeometry(0.099, 0.012, 6, 22), toon('#fff6f0'), [0, 0.012, 0], null, [Math.PI / 2 - 0.35, 0, 0])); }
    else if (id === 'collar_blossom') { g.add(mesh(new THREE.TorusGeometry(0.092, 0.014, 8, 22), toon('#7fcf8e'), [0, 0, 0], null, [Math.PI / 2 - 0.35, 0, 0])); for (let i = 0; i < 5; i++) { const a = -0.9 + i * 0.45; g.add(mesh(new THREE.SphereGeometry(0.024, 8, 6), i % 2 ? c : white, [Math.sin(a) * 0.092, -0.03 - Math.cos(a) * 0.01, -Math.cos(a) * 0.088])); } }
    else if (id === 'collar_shell') { g.add(mesh(new THREE.TorusGeometry(0.092, 0.014, 8, 22), toon('#e6f7f3'), [0, 0, 0], null, [Math.PI / 2 - 0.35, 0, 0])); g.add(mesh(new THREE.SphereGeometry(0.04, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), c, [0, -0.05, -0.085], [1, 0.6, 0.5], [Math.PI / 2, 0, 0])); }
    else if (id === 'bandana') { g.add(mesh(new THREE.TorusGeometry(0.09, 0.022, 8, 20), c, [0, 0, 0], [1, 1, 1], [Math.PI / 2 - 0.35, 0, 0])); g.add(mesh(new THREE.ConeGeometry(0.075, 0.12, 4), c, [0, -0.06, -0.075], [1, 1, 0.5], [0.3, Math.PI / 4, Math.PI])); }
    else { g.add(mesh(new THREE.TorusGeometry(0.092, 0.016, 8, 22), c, [0, 0, 0], null, [Math.PI / 2 - 0.35, 0, 0])); g.add(mesh(new THREE.SphereGeometry(0.026, 10, 8), toon(id === 'collar_bell' ? '#ffd45c' : '#fff6e6'), [0, -0.045, -0.085])); }
  } else if (id === 'hat_party') { g.add(mesh(new THREE.ConeGeometry(0.075, 0.2, 14), c, [0, 0.08, 0], null, [-0.15, 0, 0])); g.add(mesh(new THREE.SphereGeometry(0.025, 8, 6), white, [0, 0.19, 0.015])); }
  else if (id === 'hat_crown') { g.add(mesh(new THREE.CylinderGeometry(0.07, 0.075, 0.05, 12), c, [0, 0.03, 0])); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; g.add(mesh(new THREE.ConeGeometry(0.017, 0.06, 6), c, [Math.cos(a) * 0.065, 0.085, Math.sin(a) * 0.065])); } g.add(mesh(new THREE.SphereGeometry(0.015, 8, 6), toon('#ff6b8a'), [0, 0.04, -0.075])); }
  else if (id === 'hat_bow') { g.add(mesh(new THREE.SphereGeometry(0.05, 10, 8), c, [-0.055, 0.02, 0], [1, 0.8, 0.6])); g.add(mesh(new THREE.SphereGeometry(0.05, 10, 8), c, [0.055, 0.02, 0], [1, 0.8, 0.6])); g.add(mesh(new THREE.SphereGeometry(0.025, 8, 6), toon('#ffb3c6'), [0, 0.02, 0])); g.position.x = 0.08; }
  else if (id === 'hat_flower') { for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; g.add(mesh(new THREE.SphereGeometry(0.03, 8, 6), white, [Math.cos(a) * 0.04, 0.02, Math.sin(a) * 0.04], [1, 0.6, 1])); } g.add(mesh(new THREE.SphereGeometry(0.025, 8, 6), c, [0, 0.03, 0])); g.position.x = -0.07; }
  else if (id === 'hat_beret') { g.add(mesh(new THREE.SphereGeometry(0.11, 14, 8), c, [0.01, 0.02, 0], [1, 0.38, 1], [0, 0, 0.12])); g.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.03, 6), c, [0.01, 0.07, 0])); }
  else if (id === 'hat_woolly') { g.add(mesh(new THREE.SphereGeometry(0.1, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), c, [0, 0.0, 0], [1, 0.9, 1])); g.add(mesh(new THREE.TorusGeometry(0.095, 0.022, 8, 18), toon('#fff6f0'), [0, 0.005, 0], null, [Math.PI / 2, 0, 0])); g.add(mesh(new THREE.SphereGeometry(0.035, 10, 8), white, [0, 0.105, 0])); }
  else if (id === 'hat_sunny') { g.add(mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.008, 22), c, [0, 0.0, 0])); g.add(mesh(new THREE.SphereGeometry(0.08, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), c, [0, 0.0, 0], [1, 0.8, 1])); g.add(mesh(new THREE.TorusGeometry(0.082, 0.012, 6, 16), toon('#ff8fa0'), [0, 0.012, 0], null, [Math.PI / 2, 0, 0])); }
  else if (id === 'hat_leaf') { for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; g.add(mesh(new THREE.SphereGeometry(0.035, 8, 6), toon(['#f0883e', '#e0572f', '#ffc24a'][i % 3]), [Math.cos(a) * 0.07, 0.02, Math.sin(a) * 0.07], [1.4, 0.35, 0.8], [0, -a, 0])); } }
  else if (id === 'face_heart') { g.position.set(0, -0.1, -0.13); for (const sx of [-1, 1]) { g.add(mesh(new THREE.SphereGeometry(0.03, 10, 8), c, [sx * 0.066 - 0.016, 0.01, 0], [1, 1, 0.3])); g.add(mesh(new THREE.SphereGeometry(0.03, 10, 8), c, [sx * 0.066 + 0.016, 0.01, 0], [1, 1, 0.3])); g.add(mesh(new THREE.ConeGeometry(0.037, 0.05, 4), c, [sx * 0.066, -0.022, 0], [1, 1, 0.3], [0, 0, Math.PI])); } g.add(mesh(new THREE.BoxGeometry(0.05, 0.007, 0.007), dark, [0, 0.01, 0])); }
  else if (id === 'face_stache') { g.position.set(0, -0.17, -0.2); g.add(mesh(new THREE.SphereGeometry(0.04, 10, 8), c, [-0.035, 0, 0], [1.3, 0.55, 0.7], [0, 0, 0.35])); g.add(mesh(new THREE.SphereGeometry(0.04, 10, 8), c, [0.035, 0, 0], [1.3, 0.55, 0.7], [0, 0, -0.35])); }
  else if (id === 'hat_glasses') { g.position.set(0, -0.1, -0.13); for (const sx of [-1, 1]) g.add(mesh(new THREE.TorusGeometry(0.036, 0.007, 6, 14), dark, [sx * 0.07, 0, 0])); for (const sx of [-1, 1]) g.add(mesh(new THREE.CircleGeometry(0.034, 14), toon('#3b3440', { opacity: 0.8 }), [sx * 0.07, 0, 0.001])); g.add(mesh(new THREE.BoxGeometry(0.05, 0.007, 0.007), dark, [0, 0.01, 0])); }
  g.scale.multiplyScalar(scale);
  return g;
}
