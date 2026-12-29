/** What surrounds a place: sky, weather, holes in the ice, and how each boss moves. */
import * as T from '../../vendor/three.js';
import { G } from './shading.js';
/** fog colour and density; sky: open air; fall: what comes down (or goes up) */
export const AIR = {
  palazzo: { fog: [.05, .06, .10, .012] }, canali: { fog: [.050, .080, .155, .011], exp: [1.4, 1.45, 1.1, 1], sky: true, snow: [130, .5, -1.7, .35] }, treno: { fog: [.048, .072, .145, .013], sky: true, snow: [150, 0, -1.5, 15] },
  torre: { exp: [1.1, 1.25, 1.15, 1], fog: [.055, .058, .095, .010] }, caldaia: { exp: [1.3, 1.1, 1.15, 1], fog: [.075, .035, .035, .012], embers: 34 },
};
/** boss animation: name in the script → clip. A string loops; [clip] plays once; [clip, from, to] is held between two moments */
export const MOVES = {
  contessa: { idle: 'c_idle', ready: ['c_ready'], spin: 'c_spin', fan: 'c_fan', tired: ['c_tired'], bow: ['c_bow'], wind: ['c_wind'], glide: 'c_glide', die: 'c_die' },
  ammiraglio: { idle: 'idle', walk: 'walk', stompL: ['stompL'], stompR: ['stompR'], ready: ['ready'], charge: 'charge', harpoon: 'harpoon', roar: ['roar'], tired: ['tired'], wind: ['wind'], die: 'die' },
  generale: { idle: 'idle', load: ['load'], fire: ['fire'], mortar: 'mortar', sweep: 'sweep', roar: ['roar'], tired: ['tired'], wind: ['wind'], die: 'die' },
  ministro: { idle: 'idle', bow: ['c_bow'], conduct: 'conduct', bell: 'toll', tired: ['spent'], wind: ['rewind'], die: 'fallen' },
  maesta: { idle: 'idle', walk: 'heavy', roar: ['roar'], cutL: ['cutL'], cutR: ['cutR'], call: 'conjure', ready: ['charge', 0, .95], charge: ['charge', 1, 1.38], tired: ['spent'], wind: ['rewind'], die: 'fallen' },
};
const SKY = `varying vec3 d; uniform vec4 uFog; uniform float uTime; float h(vec3 p) { p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
void main() { vec3 n = normalize(d); float y = max(n.y, 0.); vec3 c = mix(uFog.rgb, vec3(.010, .016, .045), smoothstep(0., .55, y)); c += vec3(.05, .028, .012) * exp(-y * 14.) * smoothstep(-.01, .05, n.y); vec3 s = floor(n * 130.); float st = h(s); vec3 f = fract(n * 130.) - .5; c += step(.9915, st) * smoothstep(.45, .0, length(f)) * (.5 + .5 * sin(uTime * 1.3 + st * 900.)) * .8 * smoothstep(.04, .3, y);
  vec3 m = normalize(vec3(-.42, .40, -.82)); float md = distance(n, m); c += vec3(.75, .85, 1.) * smoothstep(.058, .052, md) * 1.1 + vec3(.10, .16, .32) * exp(-md * 7.); float a = n.x * 5. + sin(n.x * 9. + uTime * .13) * .6; float cur = exp(-pow((y - .34 - .07 * sin(a + uTime * .1)) * 8., 2.)) * (.5 + .5 * sin(a * 3.1 - uTime * .22)); c += vec3(.20, .08, .42) * cur * .8; gl_FragColor = vec4(c, 1.); }`;
export class World {
  constructor(engine) {
    this.e = engine; this.base = G.uExposure.value; this.sky = new T.Mesh(new T.SphereGeometry(140, 24, 14), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { uFog: G.uFog, uTime: G.uTime }, vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: SKY })); this.sky.renderOrder = -10; this.sky.frustumCulled = false; this.sky.visible = false; engine.scene.add(this.sky); this.holes = new Map(); this.fl = Array.from({ length: 170 }, () => [Math.random(), Math.random(), Math.random(), Math.random()]);
    this.hg = new T.PlaneGeometry(2, 2); this.hg.rotateX(-Math.PI / 2); this.hm = () => new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, uniforms: { k: { value: 0 }, s: { value: Math.random() * 40 }, uTime: G.uTime }, vertexShader: 'varying vec2 q; varying vec3 w; void main() { q = position.xz; vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: `varying vec2 q; varying vec3 w; uniform float k, s, uTime; void main() { float a = atan(q.y, q.x), e = .80 + .07 * sin(a * 5. + s) + .05 * sin(a * 11. + s * 2.3) + .03 * sin(a * 23. + s); float d = length(q) / max(.001, e * k); if (d > 1.22) discard; float rim = smoothstep(.86, .98, d); float wave = sin(w.x * 5. + uTime * 1.6 + sin(w.z * 4.)) * sin(w.z * 6. - uTime * 1.2); vec3 c = mix(vec3(.006, .016, .035) + vec3(.05, .10, .17) * smoothstep(.55, 1., wave), vec3(.55, .74, .92), rim); float sh = smoothstep(1.22, 1., d); float crack = step(.93, sin(a * 9. + s * 3. + d * 2.)); gl_FragColor = vec4(c, d < 1. ? .97 : sh * crack * .7); }` }); }
  set(id) { const a = this.air = AIR[id] || AIR.palazzo; G.uFog.value.set(...a.fog); this.sky.visible = !!a.sky; this.id = id; }
  frame(S, dt, focus) {
    this.dim = Math.max(0, (this.dim || 0) - dt); const x = ((this.air?.exp || [])[S.zi] || 1) * (this.dim > 0 ? .22 : 1); G.uExposure.value += (x * this.base - G.uExposure.value) * Math.min(1, dt * 3);
    this.sky.position.set(focus.x, 0, focus.z); const seen = new Set(); for (const h of S.holes || []) { seen.add(h.id); let m = this.holes.get(h.id); if (!m) { m = new T.Mesh(this.hg, this.hm()); m.position.set(h.x, .022, h.z); m.scale.setScalar(h.r * 1.28); m.renderOrder = 1; this.e.scene.add(m); this.holes.set(h.id, m); } const u = m.material.uniforms.k; u.value = h.t < .8 ? Math.max(.02, h.t / .8) : Math.min(1, u.value + dt * 7); }
    for (const [id, m] of this.holes) if (!seen.has(id)) { m.removeFromParent(); m.material.dispose(); this.holes.delete(id); }
  }
  /** snow or embers in a box that follows the eye */
  weather(L, S, focus, t, share) {
    const a = this.air; if (!a) return; if (a.snow) { const [n, wx, vy, vz] = a.snow, N = Math.min(this.fl.length, Math.round(n * (.4 + .6 * share))); for (let i = 0; i < N; i++) { const f = this.fl[i], s = .7 + f[3] * .7, wrap = (v, r) => ((v % r) + r) % r - r / 2; const x = focus.x + wrap(f[0] * 26 + wx * t * s + Math.sin(t * .9 + f[3] * 40) * .5 - focus.x, 26), z = focus.z + 1 + wrap(f[2] * 24 + vz * t * s - focus.z, 24), y = ((f[1] * 9 + vy * t * s) % 9 + 9) % 9; const c = [.62, .74, .95]; if (vz > 5) L.streak(x, y, z, x, y + .03, z - .5, .018, c, .5, 0); else L.sprite(x, y, z, .022 + f[3] * .025, 0, c, .85); } }
    if (a.embers) for (let i = 0; i < a.embers * share; i++) { const f = this.fl[i], wrap = (v, r) => ((v % r) + r) % r - r / 2, u = (f[1] + t * (.07 + f[3] * .06)) % 1; L.sprite(focus.x + wrap(f[0] * 24 + Math.sin(t * .7 + f[3] * 30) * .8 - focus.x, 24), u * 6, focus.z + wrap(f[2] * 20 - focus.z, 20), .022 + f[3] * .016, 0, [1.3, .45, .1], Math.sin(u * 3.14) * .9); }
  }
  clear() { this.dim = 0; for (const m of this.holes.values()) { m.removeFromParent(); m.material.dispose(); } this.holes.clear(); }
}
