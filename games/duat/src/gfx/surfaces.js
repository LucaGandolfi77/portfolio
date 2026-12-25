/* Water, molten gold, stars underfoot, flames, shafts of light, floating dust: the shaders that move. */
import * as T from '../../vendor/three.js';
import { shared } from './materials.js';

const FOG_V = '#include <fog_pars_vertex>', FOG_F = '#include <fog_pars_fragment>';
const out = '#include <tonemapping_fragment>\n#include <colorspace_fragment>\n#include <fog_fragment>';

/* kind: water | gold | lava */
export function liquid(kind, L, { opacity = 0.86 } = {}) {
  const [deep, shine] = kind === 'lava' ? [0x5a0c02, 0xffa030] : kind === 'gold' ? [0x7a2c08, 0xffb040] : L.water;
  return new T.ShaderMaterial({
    transparent: kind === 'water', depthWrite: kind !== 'water', fog: true,
    uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, { deep: { value: new T.Color(deep) }, shine: { value: new T.Color(shine) }, sky: { value: new T.Color(L.hor) }, sunC: { value: new T.Color(L.sun) }, sunD: { value: new T.Vector3(...L.dir).normalize() }, uTime: { value: 0 }, op: { value: opacity }, hot: { value: kind === 'water' ? 0 : 1 } }]),
    vertexShader: `${FOG_V}\nvarying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition; #include <fog_vertex>\n}`.replace('; #include', ';\n#include'),
    fragmentShader: `${FOG_F}\nuniform vec3 deep, shine, sky, sunC, sunD; uniform float uTime, op, hot; varying vec3 vW;
      vec2 h2(vec2 p){ p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453) * 2.0 - 1.0; }
      float gn(vec2 p){ vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f); return mix(mix(dot(h2(i), f), dot(h2(i + vec2(1, 0)), f - vec2(1, 0)), u.x), mix(dot(h2(i + vec2(0, 1)), f - vec2(0, 1)), dot(h2(i + vec2(1, 1)), f - vec2(1, 1)), u.x), u.y); }
      float hgt(vec2 p){ return gn(p * 0.55 + vec2(uTime * 0.16, uTime * 0.10)) + 0.55 * gn(p * 1.35 - vec2(uTime * 0.2, -uTime * 0.13)); }
      void main(){
        vec3 V = normalize(cameraPosition - vW); float dist = length(cameraPosition - vW); float e = 0.12 + dist * 0.01;
        float a = hgt(vW.xz), b = hgt(vW.xz + vec2(e, 0.0)), c = hgt(vW.xz + vec2(0.0, e)); float k = 0.42 / (1.0 + dist * 0.03);
        vec3 N = normalize(vec3((a - b) / e * k, 1.0, (a - c) / e * k));
        float fr = 0.04 + 0.96 * pow(1.0 - max(0.0, dot(N, V)), 4.0);
        vec3 col = mix(deep, shine * 0.35, smoothstep(-0.2, 0.7, a) * 0.6); col = mix(col, sky, fr * 0.85);
        vec3 H = normalize(V + sunD); col += sunC * pow(max(0.0, dot(N, H)), 220.0) * 5.0 + shine * pow(max(0.0, dot(N, H)), 24.0) * 0.4;
        if (hot > 0.5) { float v = smoothstep(0.05, 0.6, abs(a)); col = mix(shine * 1.25, deep, v); col += sunC * pow(max(0.0, dot(N, H)), 60.0) * 1.2; col = mix(col, sky, fr * 0.55); }
        gl_FragColor = vec4(col, mix(op + fr * 0.14, 1.0, hot));
        ${out}
      }`,
  });
}

/* a floor of night: thin lines of light, stars inside; k fades it in and out */
export function starFloor() {
  return new T.ShaderMaterial({
    transparent: true, depthWrite: true, uniforms: { uTime: { value: 0 }, k: { value: 1 }, size: { value: new T.Vector2(4, 4) } },
    vertexShader: 'varying vec2 vP; void main(){ vP = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime, k; uniform vec2 size; varying vec2 vP; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){ vec2 p = vP * size; vec2 e = min(p, size - p); float edge = smoothstep(0.16, 0.0, min(e.x, e.y)); vec2 g = p * 1.6, i = floor(g), f = fract(g) - 0.5; float r = h(i), a = atan(f.y, f.x), st = step(0.55, r) * smoothstep(0.34, 0.0, length(f) * (1.0 + 0.6 * cos(a * 5.0))) * (0.6 + 0.4 * sin(uTime * 3.0 + r * 40.0));
        vec3 c = mix(vec3(0.05, 0.09, 0.30), vec3(0.13, 0.20, 0.55), 0.5 + 0.5 * sin(p.x * 0.8 + p.y * 0.6 + uTime)); c += vec3(1.0, 0.82, 0.45) * (st * 1.6 + edge * 1.5);
        float warn = k < 0.95 ? 0.5 + 0.5 * sin(uTime * 26.0) : 1.0; gl_FragColor = vec4(c * (0.6 + 0.4 * warn), clamp(0.82 * k * (0.55 + 0.45 * warn) + edge * k, 0.0, 1.0));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

/* every flame in the hour: one draw */
export function createFlames(max = 72) {
  const geo = new T.InstancedBufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
  const at = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4), tint = new T.InstancedBufferAttribute(new Float32Array(max * 3), 3); at.setUsage(T.DynamicDrawUsage); geo.setAttribute('at', at); geo.setAttribute('tint', tint); geo.instanceCount = 0;
  const m = new T.Mesh(geo, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uTime: shared.uTime },
    vertexShader: `attribute vec4 at; attribute vec3 tint; uniform float uTime; varying vec2 vP; varying vec3 vT; varying float vS; void main(){ vP = vec2(position.x + 0.5, position.y); vT = tint; vS = at.x * 3.1 + at.z * 1.7; vec4 c = viewMatrix * vec4(at.xyz, 1.0); vec3 up = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz; c.xyz += vec3(position.x * at.w, 0.0, 0.0) + up * position.y * at.w * 1.5; gl_Position = projectionMatrix * c; }`,
    fragmentShader: `uniform float uTime; varying vec2 vP; varying vec3 vT; varying float vS;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main(){ vec2 p = vP; float t = uTime * 1.9 + vS; float w = (n(vec2(p.x * 3.0, p.y * 3.0 - t * 1.6)) - 0.5) * 0.5 * p.y + (n(vec2(p.x * 7.0, p.y * 6.0 - t * 3.0)) - 0.5) * 0.25 * p.y; float x = abs(p.x - 0.5 + w) * 2.0;
        float body = smoothstep(1.0, 0.0, x / (0.75 * pow(1.0 - p.y, 0.65) * smoothstep(-0.05, 0.16, p.y) + 0.001)); float core = pow(body, 2.2);
        vec3 c = mix(vT * vec3(1.0, 0.32, 0.08), vT * vec3(1.0, 0.72, 0.28), body); c = mix(c, vec3(1.0, 0.95, 0.75), core * (1.0 - p.y)); gl_FragColor = vec4(c * body * 1.8, body);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  m.frustumCulled = false; m.renderOrder = 4;
  const list = [];
  return { mesh: m, list, sync() { let i = 0; for (const f of list) { if (f.off || i >= max) continue; at.setXYZW(i, f.x, f.y, f.z, f.s); tint.setXYZ(i, ...(f.c || [1, 1, 1])); i++; } geo.instanceCount = i; at.needsUpdate = true; tint.needsUpdate = true; } };
}

export function createRays(rays, L, floorY = 0) {
  const pos = [], uv = [], idx = [], d = new T.Vector3(...L.dir).normalize(); d.y = Math.max(0.45, d.y); d.normalize();
  for (const [x, z, k] of rays) for (const a of [0.2, 1.75]) { const H = 11, w = 1.5 * k, tx = d.x / d.y * H, tz = d.z / d.y * H, cx = Math.cos(a), sz = Math.sin(a), b = pos.length / 3; for (const [s, h, ww] of [[-1, 0, w * 1.5], [1, 0, w * 1.5], [1, 1, w], [-1, 1, w]]) { pos.push(x + cx * s * ww + tx * h, floorY + H * h, z + sz * s * ww + tz * h); uv.push(s * 0.5 + 0.5, h); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { uTime: shared.uTime, c: { value: new T.Color(L.sun) } }, vertexShader: 'varying vec2 vP; varying float vZ; void main(){ vP = uv; vec4 q = modelViewMatrix * vec4(position, 1.0); vZ = -q.z; gl_Position = projectionMatrix * q; }', fragmentShader: `uniform float uTime; uniform vec3 c; varying vec2 vP; varying float vZ; void main(){ float x = vP.x; float s = sin(x * 21.0 + uTime * 0.22) * 0.25 + sin(x * 47.0 - uTime * 0.31) * 0.15 + 0.7; float a = smoothstep(0.0, 0.3, x) * smoothstep(1.0, 0.7, x) * smoothstep(0.0, 0.12, vP.y) * smoothstep(1.0, 0.45, vP.y) * s * 0.17 * smoothstep(1.5, 7.0, vZ) * smoothstep(70.0, 30.0, vZ); gl_FragColor = vec4(c * a, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` }));
  m.renderOrder = 3; m.frustumCulled = false;
  return m;
}

/* specks in the air round the camera; in a gust they fly */
export function createDust(n, color) {
  const g = new T.BufferGeometry(), p = new Float32Array(n * 3), s = new Float32Array(n);
  for (let i = 0; i < n; i++) { p[i * 3] = Math.random() * 40; p[i * 3 + 1] = Math.random() * 12; p[i * 3 + 2] = Math.random() * 40; s[i] = Math.random(); }
  g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('seed', new T.BufferAttribute(s, 1));
  const u = { uTime: shared.uTime, cam: { value: new T.Vector3() }, c: { value: new T.Color(color) }, wind: { value: new T.Vector3() }, k: { value: 0 }, px: { value: 1 } };
  const m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: u, vertexShader: `attribute float seed; uniform float uTime, k, px; uniform vec3 cam, wind; varying float vA; void main(){ vec3 p = position + vec3(sin(uTime * 0.3 + seed * 50.0), sin(uTime * 0.23 + seed * 90.0) * 0.7, cos(uTime * 0.27 + seed * 70.0)) * 0.8 + wind; vec3 o = cam - vec3(20.0, 5.0, 20.0); p = o + mod(p - o, vec3(40.0, 12.0, 40.0)); vec4 q = viewMatrix * vec4(p, 1.0); float d = -q.z; vA = smoothstep(1.0, 3.0, d) * smoothstep(20.0, 9.0, d) * (0.35 + 0.65 * abs(sin(uTime * (0.5 + seed) + seed * 40.0))) * (0.55 + k * 1.6); gl_PointSize = px * (2.4 + 3.0 * seed) * (1.0 + k * 1.5) * 9.0 / max(1.0, d); gl_Position = projectionMatrix * q; }`, fragmentShader: `uniform vec3 c; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * vA * 0.55; gl_FragColor = vec4(c * a, a); }` }));
  m.frustumCulled = false; m.renderOrder = 6; m.userData.u = u;
  return m;
}
