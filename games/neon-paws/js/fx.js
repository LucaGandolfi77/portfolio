/* Draws js/particles.js with two THREE.Points layers (additive glow, normal soft shapes) sharing one little shader and a canvas-drawn
   atlas (glow, star, heart, note, puff). Three draw calls at most, whatever the number of particles. */
import * as THREE from '../../_vendor/three.module.js';
import { stepParticles, createParticles } from './particles.js';

function atlas() {
  const S = 64, cv = document.createElement('canvas'); cv.width = S * 5; cv.height = S; const g = cv.getContext('2d');
  const radial = (cx, r, stops) => { const gr = g.createRadialGradient(cx, S / 2, 0, cx, S / 2, r); for (const [o, a] of stops) gr.addColorStop(o, `rgba(255,255,255,${a})`); g.fillStyle = gr; g.fillRect(cx - S / 2, 0, S, S); };
  radial(S * 0.5, S * 0.5, [[0, 1], [0.35, 0.55], [1, 0]]);                                   // 0 glow
  radial(S * 1.5, S * 0.22, [[0, 1], [1, 0]]);                                                  // 1 star: soft core + four rays
  g.save(); g.translate(S * 1.5, S / 2); g.fillStyle = '#fff';
  for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(0, -S * 0.46); g.quadraticCurveTo(S * 0.05, -S * 0.05, S * 0.46 * 0, 0); g.quadraticCurveTo(-S * 0.05, -S * 0.05, 0, -S * 0.46); g.fill(); }
  g.restore();
  g.save(); g.translate(S * 2.5, S * 0.56); g.fillStyle = '#fff'; g.beginPath();                      // 2 heart
  g.moveTo(0, S * 0.3); g.bezierCurveTo(-S * 0.55, -S * 0.1, -S * 0.22, -S * 0.5, 0, -S * 0.2); g.bezierCurveTo(S * 0.22, -S * 0.5, S * 0.55, -S * 0.1, 0, S * 0.3); g.fill(); g.restore();
  g.save(); g.translate(S * 3.5, S * 0.5); g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineWidth = S * 0.09;       // 3 note
  g.beginPath(); g.ellipse(-S * 0.1, S * 0.24, S * 0.17, S * 0.12, -0.4, 0, 6.283); g.fill();
  g.beginPath(); g.moveTo(S * 0.04, S * 0.22); g.lineTo(S * 0.04, -S * 0.3); g.quadraticCurveTo(S * 0.3, -S * 0.2, S * 0.24, S * 0.02); g.stroke(); g.restore();
  radial(S * 4.5, S * 0.5, [[0, 0.9], [0.55, 0.5], [1, 0]]);                                   // 4 puff
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.NoColorSpace; tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false; return tex;
}
const VERT = `attribute float size; attribute vec4 pcol; attribute float shape; uniform float uScale; varying vec4 vC; varying float vS;
void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(size * uScale / max(0.2, -mv.z), 0.0, 220.0); vC = pcol; vS = shape; }`;
const FRAG = `uniform sampler2D map; varying vec4 vC; varying float vS;
void main(){ vec2 uv = vec2((gl_PointCoord.x + vS) / 5.0, 1.0 - gl_PointCoord.y); float a = texture2D(map, uv).a * vC.a; if (a < 0.01) discard; gl_FragColor = vec4(vC.rgb, a); }`;

export function createFx(scene, renderer, max = 700) {
  const ps = createParticles(max), map = atlas(), layers = [];
  for (const additive of [true, false]) {
    const geo = new THREE.BufferGeometry(), pos = new Float32Array(max * 3), col = new Float32Array(max * 4), size = new Float32Array(max), shape = new Float32Array(max);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('pcol', new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('size', new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('shape', new THREE.BufferAttribute(shape, 1).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.ShaderMaterial({ uniforms: { map: { value: map }, uScale: { value: 600 } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = additive ? 11 : 10; pts.layers.set(1); scene.add(pts); layers.push({ additive, geo, pos, col, size, shape, mat, pts });
  }
  // static glows: halos that sit on the lanterns, signs and lamps of the level (one more additive layer, pulsing slowly)
  const GMAX = 256, gg = { n: 0, list: [], geo: new THREE.BufferGeometry(), pos: new Float32Array(GMAX * 3), col: new Float32Array(GMAX * 4), size: new Float32Array(GMAX), shape: new Float32Array(GMAX) };
  for (const [k, a, n] of [['position', gg.pos, 3], ['pcol', gg.col, 4], ['size', gg.size, 1], ['shape', gg.shape, 1]]) gg.geo.setAttribute(k, new THREE.BufferAttribute(a, n).setUsage(THREE.DynamicDrawUsage));
  const gmat = layers[0].mat.clone(); gmat.uniforms = { map: { value: map }, uScale: { value: 600 } }; layers.push({ geo: gg.geo, mat: gmat, glow: true });
  const gpts = new THREE.Points(gg.geo, gmat); gpts.frustumCulled = false; gpts.renderOrder = 9; scene.add(gpts); gg.geo.setDrawRange(0, 0);
  /** list: [{x, y, z, color:[r,g,b], size}] in metres; replaces the current halos. */
  function setGlows(list) { gg.list = list.slice(0, GMAX).map((g, i) => ({ ...g, ph: i * 1.7 })); gg.n = gg.list.length; }
  const px = new THREE.Vector2();
  /** Simulates and uploads. camera is used to turn metres into pixels. */
  function update(dt, camera) {
    stepParticles(ps, dt); renderer.getDrawingBufferSize(px); const scale = px.y / (2 * Math.tan((camera.fov * Math.PI) / 360));
    for (const L of layers) L.mat.uniforms.uScale.value = scale;
    gg.list.forEach((g, i) => { const k = 1 + 0.12 * Math.sin(ps.t * 1.6 + g.ph); gg.pos.set([g.x, g.y, g.z], i * 3); gg.col.set([g.color[0], g.color[1], g.color[2], 0.42 * (g.a ?? 1)], i * 4); gg.size[i] = g.size * k; gg.shape[i] = 0; });
    gg.geo.setDrawRange(0, gg.n); for (const a of ['position', 'pcol', 'size', 'shape']) gg.geo.attributes[a].needsUpdate = true;
    const n = [0, 0];
    for (const p of ps.list) {
      const L = layers[p.additive ? 0 : 1], i = n[p.additive ? 0 : 1]++; if (i >= max) continue;
      L.pos[i * 3] = p.x; L.pos[i * 3 + 1] = p.y; L.pos[i * 3 + 2] = p.z; L.col.set([p.color[0], p.color[1], p.color[2], p.a], i * 4); L.size[i] = Math.max(0, p.size); L.shape[i] = p.shape;
    }
    layers.filter((L) => !L.glow).forEach((L, k) => { L.geo.setDrawRange(0, Math.min(n[k], max)); for (const a of ['position', 'pcol', 'size', 'shape']) L.geo.attributes[a].needsUpdate = true; });
  }
  const clear = () => { ps.list.length = 0; };
  return { ps, update, clear, setGlows, glowCount: () => gg.n };
}
