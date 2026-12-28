// The far ring and the things that happen by themselves: floating theatre, mill wheel, steam, snow, rainbow, falling stars, cranes. Mixed into View.
import * as THREE from '../../vendor/three.js';
import { U, solid, leaf } from './shade.js';
import * as W from '../sim/world.js';
import { EVENT_SPOTS as ES } from '../data/events.js';

const B = (id) => W.BUILDINGS.find((b) => b.id === id), lerp = (a, b, t) => a + (b - a) * t;
const COURSE = [[-16.4, 11], [-9, 14.2], [0, 14.6], [8, 14.2], [14.6, 11.4], [19.6, 6], [20.8, -1]];
const along = (u) => { const n = COURSE.length - 1, q = Math.max(0, Math.min(n - 0.001, u * n)), i = q | 0, k = q - i, a = COURSE[i], b = COURSE[i + 1]; return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), Math.atan2(b[0] - a[0], b[1] - a[1])]; };

export const Far = {
  farStart() {
    const o = this.out, put = (n, x, y, z, r = 0, mat = solid, g = o) => { const m = new THREE.Mesh(this.geo[n], mat); m.position.set(x, y, z); m.rotation.y = r; m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    // the theatre rises and falls with the water; its stage faces the shore, to the north
    const T = B('palco'); this.stage = put('palco', T.x, 0, T.z, Math.PI); this.stage.home = [T.x, T.z]; this.drapes = [-1, 1].map((s) => { const m = new THREE.Mesh(this.makeDrape(s), leaf); m.position.set(s * 3.02, 0, 0.42); m.castShadow = true; this.stage.add(m); return m; }); this.drawn = 1;
    for (const s of [-1, 1]) { const h = this.halo(s * 2.4, 1.2, 1.9, 2.6, '#ffc06a', this.stage); h.ground = false; }
    // the second wheel of the lagoon
    const M = B('mulino'); this.mill = new THREE.Group(); this.mill.position.set(M.x + M.w / 2 + 0.75, W.ground(M.x, M.z) + 0.75, M.z - 0.9); this.mill.rotation.y = Math.PI / 2; this.mill.wheel = put('ruota', 0, 0, 0, 0, solid, this.mill); this.mill.wheel.scale.setScalar(0.86); o.add(this.mill);
    this.nests = [['nido1', 0.9, -0.5], ['nido2', -0.8, -0.8], ['nido3', -1.2, -0.7], ['nido4', 0.9, -0.8]].map(([k, dx, dz], i) => { const S = this.points[k]; return put('nido', S.x + dx, 2.0, S.z + dz, i, leaf); });
    this.hot = [B('vasca1'), B('vasca2')].map((b) => [b.x, W.ground(b.x, b.z) + 0.6, b.z]);
    // events: one group each, built once
    const E = this.ev = {}; for (const k of ['nebbione', 'regata', 'mercato', 'nevicata', 'acceso']) { E[k] = new THREE.Group(); E[k].visible = false; o.add(E[k]); }
    const at = (k) => [ES[k].x, ES[k].z], floor = (x, z) => (W.onDeck(x, z) ? W.DECK_Y : W.ground(x, z)) - 0.02;
    this.bells = [0, 1, 2].map((i) => { const [x, z] = at(`ev_nebbione${i}`), dx = i === 0 ? 0.95 : 0.6; return put('e_campanella', x + dx, floor(x, z), z, Math.PI, solid, E.nebbione); });
    this.buoys = [0, 1, 2, 3].map((i) => { const [x, z] = at(`ev_regata${i}`); return put('e_boa', x, 0, z, i, leaf, E.regata); });
    this.racers = [['barca', 0], ['barcaposta', 0.06]].map(([n, lag]) => { const m = put(n, 0, 0, 0, 0, solid, E.regata); const v = put('vela', 0, 0, 0, 0, solid, m); v.rotation.y = 0.35; m.lag = lag; return m; });
    this.stalls = [[1.7, 6.9, 0.05], [1.7, 10.6, -0.06], [4.6, 13.4, 1.52]].map(([x, z, r], i) => { const m = put(i === 1 ? 'barcaposta' : 'barca', x, 0, z, r, solid, E.mercato); put('e_banco', 0, 0.02, 0, 0, leaf, m); return m; });
    this.balls = [0, 1, 2].map((i) => { const [x, z] = at(`ev_nevicata${i}`); return put('e_palla', x, floor(x, z), z, i, solid, E.nevicata); }); this.snowman = put('e_pupazzo', 1.4, floor(1.4, -2.2), -2.2, 0.3, solid, E.nevicata);
    this.glows = [0, 1, 2].map((i) => { const [x, z] = at(`ev_acceso${i}`), h = this.halo(x, 0, z, 5, '#4fd8f0', E.acceso); h.x = x; h.z = z; return h; });
    this.rainbowMesh = this.makeRainbow(); this.starMesh = this.makeStars(); this.cranes = this.makeCranes(); this.flakes = this.makeSnow(); o.add(this.rainbowMesh, this.starMesh, this.cranes, this.flakes);
    this.farFrame(0);
  },
  makeRainbow() {
    const g = new THREE.RingGeometry(62, 71, 48, 1, 0, Math.PI), m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { a: { value: 0 } }, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: 'uniform float a; varying vec3 p; void main(){ float r = (length(p.xy) - 62.) / 9.; vec3 c = clamp(abs(fract(vec3(.76 - r * .76) + vec3(0., .667, .333)) * 6. - 3.) - 1., 0., 1.); gl_FragColor = vec4(mix(vec3(.8), c, .75), a * smoothstep(0., .22, r) * smoothstep(1., .78, r) * smoothstep(0., 14., p.y)); }' }));
    m.renderOrder = -3; m.frustumCulled = false; m.visible = false; return m;
  },
  makeStars() { // each streak lives on its own clock
    const n = 16, P = [], K = []; for (let i = 0; i < n; i++) { const x = Math.random() * 2 - 1, y = Math.random(), s = Math.random(); for (const [e, w] of [[0, -1], [0, 1], [1, 0]]) { P.push(x, y, w); K.push(s, e); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('k', new THREE.Float32BufferAttribute(K, 2));
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: U.time, c: { value: new THREE.Vector3() }, a: { value: 0 } },
      vertexShader: 'attribute vec2 k; uniform float t; uniform vec3 c; varying float v; void main(){ float L = 4. + k.x * 6., u = fract(t / L + k.x * 7.3) * L, s = clamp(u / 1.2, 0., 1.), e = s * 34. - k.y * 13. * smoothstep(0., .4, s); vec2 d = normalize(vec2(34., -20.)); vec3 p = vec3(position.x * 80. + d.x * e, 58. + position.y * 34. + d.y * e, -128.); p.xy += vec2(-d.y, d.x) * position.z * .42; v = (1. - k.y) * sin(s * 3.1416); gl_Position = projectionMatrix * viewMatrix * vec4(p + vec3(c.x, 0., c.z), 1.); }', fragmentShader: 'uniform float a; varying float v; void main(){ gl_FragColor = vec4(1., .97, .86, v * a); }' }));
    m.frustumCulled = false; m.renderOrder = 6; m.visible = false; return m;
  },
  /** Half of the theatre's curtain, hung from its outer edge (x 0) towards the middle. */
  makeDrape(s) {
    const g = new THREE.PlaneGeometry(3.06, 2.95, 30, 6), P = g.attributes.position, C = new Float32Array(P.count * 4).fill(1);
    for (let i = 0; i < P.count; i++) { const u = (P.getX(i) + 1.53) / 3.06, y = P.getY(i) + 2.02, k = 0.78 + 0.22 * Math.sin(u * 44); P.setXYZ(i, -s * u * 3.06, y, Math.sin(u * 44) * 0.07); const c = y < 0.78 ? [0.62, 0.36, 0.08] : [0.36, 0.03, 0.028]; for (let j = 0; j < 3; j++) C[i * 4 + j] = c[j] * k; }
    g.setAttribute('color', new THREE.BufferAttribute(C, 4)); g.deleteAttribute('uv'); if (s > 0) { const I = g.index; for (let i = 0; i < I.count; i += 3) { const a = I.getX(i); I.setX(i, I.getX(i + 2)); I.setX(i + 2, a); } } g.computeVertexNormals(); return g;
  },
  makeCranes() {
    const g = new THREE.BufferGeometry(), P = [], w = [], tri = (a, b, c) => { P.push(...a, ...b, ...c); w.push(Math.abs(a[0]), Math.abs(b[0]), Math.abs(c[0])); };
    tri([0, 0, 1.15], [0.09, 0, 0], [-0.09, 0, 0]); tri([0.09, 0, 0], [0, 0, -0.9], [-0.09, 0, 0]); for (const s of [-1, 1]) { tri([0, 0, 0.3], [s * 0.8, 0, 0.14], [0, 0, -0.2]); tri([s * 0.8, 0, 0.14], [s * 1.45, 0, -0.2], [s * 0.4, 0, -0.1]); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('w', new THREE.Float32BufferAttribute(w, 1));
    const n = 15, m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: U.time }, vertexShader: 'attribute float w; uniform float t; varying float v; void main(){ vec3 p = position; float id = float(gl_InstanceID); p.y += sin(t * 5.2 + id * .7) * w * w * .34; v = w; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.); }', fragmentShader: 'varying float v; void main(){ gl_FragColor = vec4(mix(vec3(.62,.64,.68), vec3(.14,.15,.18), smoothstep(.75, 1., v)), 1.);\n#include <colorspace_fragment>\n}' }), n);
    const M = new THREE.Matrix4(); for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1, r = Math.ceil(i / 2); m.setMatrixAt(i, M.makeTranslation(s * r * 1.5, Math.sin(i * 2) * 0.25, -r * 1.7)); } m.frustumCulled = false; m.visible = false; return m;
  },
  makeSnow() {
    const n = 420, p = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) p[i] = Math.random(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: U.time, c: { value: new THREE.Vector3() }, a: { value: 0 } },
      vertexShader: 'uniform float t; uniform vec3 c; void main(){ vec3 S = vec3(30., 15., 30.); vec3 p = fract(position + vec3(sin(t * .5 + position.y * 20.) * .025, -t * (.075 + position.x * .05), cos(t * .4 + position.x * 20.) * .025) - c / S) - .5; vec4 m = viewMatrix * vec4(p * S + c + vec3(0., 3., 0.), 1.); gl_Position = projectionMatrix * m; gl_PointSize = (3. + position.z * 3.) * 26. / -m.z; }',
      fragmentShader: 'uniform float a; void main(){ float r = length(gl_PointCoord - .5); if (r > .5) discard; gl_FragColor = vec4(1., 1., 1., a * smoothstep(.5, .15, r)); }' })); m.frustumCulled = false; m.renderOrder = 6; m.visible = false; return m;
  },
  farFrame(dt) {
    const sim = this.sim, s = sim.s, t = this.t, wy = sim.waterY, near = (x, z, d) => Math.hypot(x - this.at.x, z - this.at.z) < d, bob = (m, x, z, k = 0) => { m.position.set(x, Math.max(wy - 0.06, W.ground(x, z) + 0.08) + Math.sin(t * 1.4 + k) * 0.03, z); m.rotation.z = Math.sin(t * 1.1 + k) * 0.025; };
    // the theatre: at its mooring, or adrift in the western channel on the great night
    const adrift = 'palcoperso' in sim.spotsOpen(), [hx, hz] = adrift ? [-62, 8.4] : this.stage.home; this.stage.position.set(hx, Math.max(wy + 0.05, W.ground(hx, hz) + 0.36) + Math.sin(t * 0.8) * 0.03, hz); this.stage.rotation.set(Math.sin(t * 0.7) * (adrift ? 0.05 : 0.008), adrift ? 2.2 + Math.sin(t * 0.3) * 0.3 : Math.PI, Math.sin(t * 0.9) * (adrift ? 0.06 : 0.008)); this.stage.visible = near(hx, hz, 90);
    // its curtain: shut until the show, then drawn aside for good; once in sight it is seen moving
    const open = sim.questDone('spettacolo') || !!s.q.spettacolo?.done?.includes('sipario'); if (this.jump || !this.stage.visible) this.drawn = open ? 0.16 : 1; else this.drawn += ((open ? 0.16 : 1) - this.drawn) * Math.min(1, dt * 0.7); for (const m of this.drapes) m.scale.x = this.drawn;
    if (s.flags.mulino) this.mill.wheel.rotation.z -= dt * 0.55; this.mill.visible = near(this.mill.position.x, this.mill.position.z, 90);
    for (const n of this.nests) n.visible = near(n.position.x, n.position.z, 46);
    for (const [x, y, z] of this.hot) if (near(x, z, 34) && Math.random() < dt * 5) this.puff(x + (Math.random() - 0.5) * 2, y, z + (Math.random() - 0.5) * 2, '#f2f7f4', 1, 1.5, 0.75);
    // the sky of the day
    const snow = s.weather === 'neve'; U.snow.value += ((snow ? 1 : 0) - U.snow.value) * Math.min(1, dt * (snow ? 0.28 : 0.09)); if (U.snow.value < 0.004) U.snow.value = 0;
    const F = this.flakes.material.uniforms; F.a.value = lerp(F.a.value, snow ? 0.95 : 0, Math.min(1, dt)); this.flakes.visible = F.a.value > 0.01; F.c.value.copy(this.at);
    const R = this.rainbowMesh, ra = R.material.uniforms.a; ra.value = lerp(ra.value, sim.rainbow ? 0.34 : 0, Math.min(1, dt * 0.6)); R.visible = ra.value > 0.01; R.position.set(this.at.x + 12, -20, this.at.z + 118);
    const ev = sim.eventNow(), done = s.ev?.done || [], was = (k, i) => done.includes(`ev_${k}${i}`); for (const [k, g] of Object.entries(this.ev)) g.visible = k === ev;
    const S = this.starMesh; S.visible = ev === 'stelle'; S.material.uniforms.c.value.copy(this.at); S.material.uniforms.a.value = 1;
    this.cranes.visible = ev === 'gru'; if (ev === 'gru') { const u = (t * 0.045) % 1; this.cranes.position.set(this.at.x - 30 + u * 60, 8.5 + Math.sin(t * 0.4) * 0.6 + (this.cine ? 5.2 : 0), this.at.z + 7 - u * 22); this.cranes.rotation.y = 1.92; }
    if (ev === 'nebbione') this.bells.forEach((b, i) => { b.rotation.z = was('nebbione', i) ? Math.sin(t * 7 + i) * 0.03 : 0; });
    if (ev === 'regata') { this.buoys.forEach((b, i) => { bob(b, ES[`ev_regata${i}`].x, ES[`ev_regata${i}`].z, i); b.position.y += 0.08; b.scale.setScalar(was('regata', i) ? 0.8 : 1); }); this.racers.forEach((m, i) => { const u = Math.abs((((t * 0.022 + m.lag + Math.sin(t * 0.21 + i * 2) * 0.03) % 2) + 2) % 2 - 1), back = (((t * 0.022 + m.lag) % 2) + 2) % 2 < 1, [x, z, r] = along(u); bob(m, x + (i ? 1.5 : -0.4), z + 1.7 + i * 0.6, i); m.rotation.y = r + (back ? Math.PI : 0); }); }
    if (ev === 'mercato') this.stalls.forEach((m) => bob(m, m.position.x, m.position.z, m.position.z));
    if (ev === 'nevicata') { this.balls.forEach((m, i) => { m.visible = !was('nevicata', i); }); this.snowman.visible = done.length === 3; }
    if (ev === 'acceso') { this.glows.forEach((h, i) => { h.off = was('acceso', i); h.m.position.y = wy + 0.12; h.g.position.set(h.x, wy + 0.05, h.z); h.g.scale.setScalar(4.4 + Math.sin(t + i) * 0.5); if (!h.off && Math.random() < dt * 4) { const a = Math.random() * 6.28, r = Math.random() * 2.2; this.puff(h.x + Math.sin(a) * r, wy + 0.06, h.z + Math.cos(a) * r, '#8ff0ff', 1, 0.3, 0.2); } });
      if (sim.boat && (s.player.speed || 0) > 0.4 && Math.random() < dt * 16) this.puff(s.player.x, wy + 0.06, s.player.z, '#6fe6ff', 1, 0.7, 0.3); }
  },
  /** The usual camera looks down: for stars, cranes and rainbows it lifts its eyes for a moment. */
  lookUp(done, south = false) { const p = this.sim.s.player, y = south ? Math.PI : 0; this.cine = { t: 0, dur: 5.5, done, sh: 0.12, keys: [[p.x, p.z, 7, 12, 0.3, y + 0.12], [p.x, p.z, 11.5, 9, -0.06, y - 0.06], [p.x, p.z, 11.5, 9, -0.08, y - 0.1]] }; }
};
