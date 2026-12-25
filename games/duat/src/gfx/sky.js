/* Sky dome, distant silhouettes, the light of the hour and the reflections it throws on gold. */
import * as T from '../../vendor/three.js';

const SKY_F = `
uniform vec3 top, mid, hor, sunC, sunD; uniform float disc, stars, uTime, clouds; varying vec3 vD;
float h(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(vec3(i, 1.3)), h(vec3(i + vec2(1, 0), 1.3)), f.x), mix(h(vec3(i + vec2(0, 1), 1.3)), h(vec3(i + vec2(1, 1), 1.3)), f.x), f.y); }
void main(){
  vec3 d = normalize(vD); float y = d.y;
  vec3 c = mix(hor, mid, smoothstep(0.0, 0.2, y)); c = mix(c, top, smoothstep(0.1, 0.55, y));
  c = mix(c, hor * 0.75, smoothstep(0.0, -0.2, y));
  float s = max(0.0, dot(d, sunD));
  if (clouds > 0.0 && y > 0.0) { vec2 q = d.xz / (y + 0.12) * vec2(0.55, 1.5); float n = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { n += a * vn(q); q = q * 2.1 + 3.1; a *= 0.5; } float k = smoothstep(0.46, 0.78, n) * smoothstep(0.02, 0.12, y) * smoothstep(0.75, 0.3, y) * clouds; c = mix(c, mix(hor * 1.1, sunC * 1.6, pow(s, 3.0)), k * 0.75); }
  c += sunC * (pow(s, 6.0) * 0.22 + pow(s, 40.0) * 0.35) * min(1.0, disc + 0.25);
  if (disc > 0.0) { float a = smoothstep(0.9975, 0.9985, s); c = mix(c, sunC * 5.0, a * min(1.0, disc)); }
  if (stars > 0.0 && y > 0.0) {
    vec3 g = d * 95.0; vec3 i = floor(g); float r = h(i);
    if (r > 0.965) { vec3 f = fract(g) - 0.5; float q = smoothstep(0.32, 0.0, length(f)); c += vec3(1.0, 0.92, 0.75) * q * stars * (0.55 + 0.45 * sin(uTime * 1.7 + r * 900.0)) * smoothstep(0.02, 0.3, y); }
    float band = exp(-pow(dot(d, normalize(vec3(0.6, 0.25, -0.55))) * 3.2, 2.0)); c += mid * band * 0.35 * stars * smoothstep(0.05, 0.4, y);
  }
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function createSky(L) {
  const u = { top: { value: new T.Color(L.top) }, mid: { value: new T.Color(L.mid) }, hor: { value: new T.Color(L.hor) }, sunC: { value: new T.Color(L.sun) }, sunD: { value: new T.Vector3(...L.dir).normalize() }, disc: { value: L.disc }, stars: { value: L.stars }, clouds: { value: L.clouds ?? (L.disc > 0.5 ? 1 : 0) }, uTime: { value: 0 } };
  const m = new T.Mesh(new T.SphereGeometry(1, 32, 20), new T.ShaderMaterial({ uniforms: u, side: T.BackSide, depthWrite: false, depthTest: false, fog: false, vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position * 10.0, 1.0); gl_Position = p.xyww; }', fragmentShader: SKY_F }));
  m.renderOrder = -10; m.frustumCulled = false;
  m.userData.u = u;
  return m;
}

/* far shapes standing in the haze: painted flat, so they cost nothing */
export function createHorizon(L, bounds) {
  const g = new T.Group(), cx = (bounds.minX + bounds.maxX) / 2, cz = (bounds.minZ + bounds.maxZ) / 2;
  if (L.horizon === 'none') return g;
  const fog = new T.Color(L.fog), pos = [], col = [];
  const tri = (a, b, c, k) => { for (const p of [a, b, c]) pos.push(...p); for (let i = 0; i < 3; i++) col.push(k.r, k.g, k.b); };
  const ridge = new T.Color(L.ridge), at = (a, R, y) => [cx + Math.sin(a) * R, y, cz + Math.cos(a) * R];
  let s = 11; const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const Rz = Math.max(140, (bounds.maxZ - bounds.minZ) / 2 + 95);
  const layers = L.horizon === 'reeds' ? [[Rz, 7, 90, 0.35]] : L.horizon === 'dunes' ? [[Rz + 30, 16, 22, 0.55], [Rz, 9, 26, 0.35]] : L.horizon === 'mountains' ? [[Rz + 40, 42, 30, 0.6], [Rz, 18, 34, 0.35]] : L.horizon === 'cliffs' ? [[Rz + 20, 46, 40, 0.45], [Rz - 10, 26, 46, 0.2]] : [[Rz + 30, 15, 24, 0.6], [Rz, 7, 26, 0.4]];
  for (const [R, H, n, k] of layers) {
    const c = ridge.clone().lerp(fog, k), c2 = ridge.clone().lerp(fog, Math.min(1, k + 0.35)), hs = Array.from({ length: n }, () => (L.horizon === 'reeds' ? 0.45 + rnd() * 0.55 : L.horizon === 'cliffs' ? 0.6 + rnd() * 0.4 : 0.25 + rnd() * 0.75) * H);
    for (let i = 0; i < n; i++) { const a0 = i / n * 6.2832, a1 = (i + 1) / n * 6.2832, h0 = hs[i], h1 = hs[(i + 1) % n]; const base = pos.length; tri(at(a0, R, -14), at(a0, R, h0), at(a1, R, h1), c); tri(at(a0, R, -14), at(a1, R, h1), at(a1, R, -14), c); for (const j of [0, 3, 5]) { col[base + j * 3] = c2.r; col[base + j * 3 + 1] = c2.g; col[base + j * 3 + 2] = c2.b; } }
  }
  if (L.horizon === 'pyramids') for (const [a, R, H] of [[0.9, Rz + 10, 52], [1.18, Rz + 26, 38], [1.36, Rz + 22, 26], [-2.2, Rz + 20, 44]]) {
    const o = at(a, R, 0), w = H * 0.78, l = ridge.clone().lerp(new T.Color(L.sun), 0.35).lerp(fog, 0.45), d = ridge.clone().lerp(fog, 0.42), tip = [o[0], H, o[2]], q = [[-w, -w], [w, -w], [w, w], [-w, w]].map(([x, z]) => [o[0] + x, -6, o[2] + z]);
    tri(q[0], tip, q[1], d); tri(q[1], tip, q[2], l); tri(q[2], tip, q[3], l); tri(q[3], tip, q[0], d);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  const m = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, fog: false, side: T.DoubleSide, depthWrite: false }));
  m.renderOrder = -9; m.frustumCulled = false;
  g.add(m);
  return g;
}

const envCache = new Map();
export function envFor(renderer, id, L) {
  if (envCache.has(id)) return envCache.get(id).texture;
  const sc = new T.Scene(), geo = new T.SphereGeometry(20, 24, 16), c = [], p = geo.attributes.position, k = new T.Color(), sun = new T.Vector3(...L.dir).normalize(), v = new T.Vector3();
  const top = new T.Color(L.sky), hor = new T.Color(L.hor), gr = new T.Color(L.earth), s = new T.Color(L.sun);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); k.copy(v.y > 0 ? hor.clone().lerp(top, Math.min(1, v.y * 2)) : hor.clone().lerp(gr, Math.min(1, -v.y * 5))); k.multiplyScalar(v.y > 0 ? 1 : 0.6); k.add(s.clone().multiplyScalar(Math.pow(Math.max(0, v.dot(sun)), 12) * 5)); c.push(k.r, k.g, k.b); }
  geo.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  sc.add(new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide })));
  /* a few warm lamps so that gold always finds something to answer */
  for (const [x, y, z] of [[9, 3, 5], [-8, 2, -7], [3, 4, -10]]) { const b = new T.Mesh(new T.SphereGeometry(1, 8, 6), new T.MeshBasicMaterial({ color: new T.Color(1, 0.6, 0.25).multiplyScalar(9) })); b.position.set(x, y, z); sc.add(b); }
  const gen = new T.PMREMGenerator(renderer), rt = gen.fromScene(sc, 0.03);
  gen.dispose(); sc.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
  if (envCache.size > 2) { const [old] = envCache.keys(); envCache.get(old).dispose(); envCache.delete(old); }
  envCache.set(id, rt);
  return rt.texture;
}
export const forgetEnv = () => envCache.clear();
