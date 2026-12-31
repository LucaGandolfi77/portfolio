/* Two things small enough to be built here: Giroflée's crooked stool, and a sheet held by two people. */
import { T, WOOD } from './engine.js';
const paint = (g, hex, kind) => { const c = parseInt(hex.slice(1), 16), n = g.attributes.position.count, a = new Uint8Array(n * 4); for (let i = 0; i < n; i++) a.set([c >> 16, (c >> 8) & 255, c & 255, kind], i * 4); g.deleteAttribute('uv'); g.setAttribute('aPaint', new T.BufferAttribute(a, 4, true)); const m = new T.Mesh(g, WOOD); m.castShadow = m.receiveShadow = true; return m; };
export function stool() {
  const o = new T.Group(), seat = new T.Group(); for (const [x, z] of [[-.28, -.16], [.28, -.16], [-.28, .16], [.28, .16]]) { const l = paint(new T.CylinderGeometry(.028, .022, .32, 8), '#8a5a35', 0); l.position.set(x, .16, z); l.rotation.z = -x * .5; o.add(l); }
  seat.add(paint(new T.BoxGeometry(.74, .05, .46), '#a8713f', 0)); const c = paint(new T.SphereGeometry(.34, 20, 10).scale(1, .18, .66), '#4a3b34', 5); c.position.y = .05; seat.add(c); seat.position.y = .33; seat.rotation.z = .07; o.add(seat); return o;
}
export function sheet() { const g = new T.PlaneGeometry(.62, .5, 10, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.sin(x * 14) * .025); p.setY(i, p.getY(i) - .12 * (1 - (x / .31) ** 2)); } g.computeVertexNormals(); return paint(g, '#f2ead8', 5); }
