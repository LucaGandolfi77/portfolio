/* Woven stripes: the cloth made in Holland, on the loom and later on the garden table. */
import { T, WOOD } from './engine.js';
export const THREADS = ['#a63d34', '#d9a23b', '#4f7f86', '#f0e3c4'];
export function cloth(stripes, w, h, o = {}) {
  const n = stripes.length, P = [], N = [], K = [], I = [], c = new T.Color(), sag = o.drop || 0, cols = 14;
  const vert = (x, y, z, col, k) => { P.push(x, y, z); N.push(0, 1, 0); K.push(col[0] * k, col[1] * k, col[2] * k, 5); };
  for (let i = 0; i < n; i++) { const hex = parseInt(THREADS[stripes[i]].slice(1), 16), col = [hex >> 16, (hex >> 8) & 255, hex & 255], z0 = -h / 2 + (i / n) * h, z1 = z0 + h / n; for (let j = 0; j <= cols; j++) { const x = (j / cols - .5) * w, e = Math.abs(j / cols - .5) > .47 ? -sag : 0, k = j % 2 ? .97 : 1; vert(x, e + Math.sin(x * 5 + i) * .004, z0, col, k); vert(x, e + Math.sin(x * 5 + i) * .004, z1, col, k * .96); } const b = i * (cols + 1) * 2; for (let j = 0; j < cols; j++) { const a = b + j * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(N), 3)); g.setAttribute('aPaint', new T.BufferAttribute(new Uint8Array(K.map(Math.round)), 4, true)); g.setIndex(I); const m = new T.Mesh(g, WOOD); m.castShadow = m.receiveShadow = true; return m;
}
/** A flat painted board: river, table top, whatever a scene needs under it. kind: 0 wood, 5 cloth, 6 water. */
export function board(w, h, hex, kind = 0, n = 16) {
  const g = new T.PlaneGeometry(w, h, n, n).rotateX(-Math.PI / 2), c = parseInt(hex.slice(1), 16), k = g.attributes.position.count, a = new Uint8Array(k * 4); for (let i = 0; i < k; i++) { const j = .94 + .1 * Math.abs(Math.sin(i * 12.9)); a[i * 4] = Math.min(255, (c >> 16) * j); a[i * 4 + 1] = Math.min(255, ((c >> 8) & 255) * j); a[i * 4 + 2] = Math.min(255, (c & 255) * j); a[i * 4 + 3] = kind; }
  g.deleteAttribute('uv'); g.setAttribute('aPaint', new T.BufferAttribute(a, 4, true)); const m = new T.Mesh(g, WOOD); m.receiveShadow = true; return m;
}
