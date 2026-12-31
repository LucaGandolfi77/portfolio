/* Slow flakes in front of the garden: a bare handful, falling at walking pace. */
import { T } from './engine.js';
export function flakes([x, y, z], still, n = 150) {
  const g = new T.BufferGeometry(), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = x + Math.random() * 6 - 3; a[i * 3 + 1] = y + Math.random() * 4; a[i * 3 + 2] = z + Math.random() * 3 - 2; }
  g.setAttribute('position', new T.BufferAttribute(a, 3)); const m = new T.Points(g, new T.PointsMaterial({ color: '#ffffff', size: .085, transparent: true, opacity: .9 })); m.frustumCulled = false;
  m.fall = still ? null : (dt) => { for (let i = 0; i < n; i++) { a[i * 3 + 1] -= dt * (.3 + (i % 5) * .05); a[i * 3] += Math.sin(i + a[i * 3 + 1] * 2) * dt * .1; if (a[i * 3 + 1] < y) a[i * 3 + 1] = y + 4; } g.attributes.position.needsUpdate = true; }; return m;
}
