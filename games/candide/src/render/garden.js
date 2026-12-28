/* The farm by the sea: what stands still, what moves, and the light of the hour and of the season. */
import { T, load, U } from './engine.js';
export const BEDS = [-1.4, 0, 1.4].flatMap((z) => [-1.4, 0, 1.4].map((x) => [x, z + 1.2]));
/* names of the places people stand: x, z, facing */
export const SPOT = { casa: [-3.4, -1.9, .5], forno: [-5.4, -1.6, -1.9], tavolo: [3.2, -1.4, 0], filo: [4.0, 1.0, 1.57], pozzo: [-3.5, .9, -.9], banco: [-4.9, 3.6, -2.6], carro: [3.2, 3.5, .9], arnie: [5.6, -.6, 1.6], orto: [-2.35, 1.2, 1.57], orto2: [2.35, 2.2, -1.57], davanti: [0, 3.9, 0], riva: [.6, 6.2, 3.1], ombra: [2.0, -.7, .2], prato: [-1.4, -1.35, .3] };
export const SEATS = [[2.85, -3.82, 0], [3.58, -3.82, 0], [2.12, -3.82, 0], [4.3, -3.82, 0], [1.42, -3.0, 1.45], [4.98, -3.0, -1.45], [2.0, -2.2, 2.5], [4.4, -2.2, -2.5]];
const HOURS = { /* sun colour, strength, sky low, sky high, hemi, direction, night */
  mattina: ['#ffe6bd', 2.7, '#f7e3bf', '#9cc7cf', 1.55, [-.7, .72, .55], 0], sera: ['#ffb877', 2.5, '#f9c88f', '#8fa3b8', 1.25, [-1, .42, .35], .45], notte: ['#9fb6e0', 1.1, '#5a5f86', '#2b3358', 1.0, [.5, .8, .5], 1]
};
const SEASON = [['#8f9a58', 0], ['#d9b24a', .16], ['#c9743a', .20], ['#dfe3dc', .34]];
export class GardenView {
  async build(stage) {
    const [g, c] = await Promise.all([load('giardino'), load('cose')]); this.g = g; this.c = c; this.stage = stage; const R = this.root = new T.Group(); this.p = {}; this.t = 0;
    for (const n of g.roots) { if (/^(wave|city|cloud|ship|boat)/.test(n)) continue; R.add(this.p[n] = g.make(n)); }
    this.p.sea.position.y = -.72; this.p.sea.castShadow = false;
    // the sea is five painted boards that slide past each other
    this.waves = []; for (let k = 0; k < 9; k++) { const w = g.make('wave' + Math.min(4, Math.floor(k / 2))); w.position.set(0, -.62 + k * .012, -6.9 - k * 1.5); w.castShadow = false; this.waves.push(w); R.add(w); }
    for (let k = 0; k < 2; k++) { const w = g.make('wave' + k); w.position.set(0, -.70 - .06 * k, 9.4 + k * 1.3); w.castShadow = false; this.waves.push(w); R.add(w); }
    const far = (n, z, y, s = 1, x = 0) => { const o = g.make(n); o.position.set(x, y, z); o.scale.setScalar(s); o.castShadow = o.receiveShadow = false; R.add(o); return o; };
    this.city = [far('city2', -27, -.1, 1.25), far('city1', -23, -.15, 1.1, 3)]; this.clouds = [far('cloud', -30, 9.2, 1.7, -9), far('cloud', -31, 11.5, 1.3, 7), far('cloud', -29, 7.6, 1.0, 14)];
    this.ship = far('ship', -13.2, -.55, .8, -18); this.boat = g.make('boat'); this.boat.position.set(-1.7, -.6, 8.9); this.boat.rotation.y = .3; R.add(this.boat);
    const sky = new T.Mesh(new T.SphereGeometry(60, 24, 12), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: this.sky = { a: { value: new T.Color() }, b: { value: new T.Color() }, uLens: U.uLens }, vertexShader: 'varying vec3 v; void main(){ v=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 v; uniform vec3 a,b; uniform vec2 uLens; void main(){ float t=smoothstep(-.04,.55,v.y+.012*sin(v.x*30.)); vec3 c=mix(a,b,floor(t*9.+.5)/9.*.6+t*.4); gl_FragColor=linearToOutputTexel(vec4(c,1.)); }' })); sky.renderOrder = -1; R.add(sky); this.skyMesh = sky;
    this.beds = BEDS.map(([x, z], i) => { const o = new T.Group(); o.position.set(x, 0, z); o.rotation.y = [0, .02, -.02, .015][i % 4]; o.add(c.make('bed'), this.soil(c)); o.userData.bed = i; R.add(o); return { o, plant: null, key: '' }; });
    this.extra = {}; stage.scene.add(R); this.hour('mattina', true); return this;
  }
  soil(c) { const s = c.make('soil'); s.material = s.material.clone(); s.material.onBeforeCompile = c.make('bed').material.onBeforeCompile; return s; }
  hour(h, now) { this.goalH = HOURS[h]; this.hourName = h; if (now) this.applyHour(1); }
  applyHour(k) {
    const [sc, si, a, b, hi, dir, n] = this.goalH, S = this.stage, L = this.light ||= { c: new T.Color(sc), i: si, a: new T.Color(a), b: new T.Color(b), h: hi, d: new T.Vector3(...dir), n };
    L.c.lerp(new T.Color(sc), k); L.i += (si - L.i) * k; L.a.lerp(new T.Color(a), k); L.b.lerp(new T.Color(b), k); L.h += (hi - L.h) * k; L.d.lerp(new T.Vector3(...dir), k); L.n += (n - L.n) * k;
    S.sun.color.copy(L.c); S.sun.intensity = L.i; S.hemi.intensity = L.h; S.fill.intensity = .75 - .35 * L.n; S.sunAt([L.d.x, L.d.y, L.d.z]); this.sky.a.value.copy(L.a); this.sky.b.value.copy(L.b); U.uNight.value = L.n;
  }
  show(o) { for (const k in o) if (this.p[k]) this.p[k].visible = o[k]; }
  /** Puts what the state says into the nine beds. stage 0 empty, 1 sprout, 2 half grown, 3 ripe. */
  setBed(i, b) {
    const B = this.beds[i], key = `${b.plant || ''}${b.stage}${b.weeds ? 'w' : ''}`; B.wet = b.wet; if (B.key === key) return; const grown = B.key && b.plant && B.plantName === b.plant; B.key = key; B.plantName = b.plant;
    if (B.plant) { B.o.remove(B.plant); B.plant = null; } if (B.weeds) { B.o.remove(B.weeds); B.weeds = null; }
    if (b.weeds) B.o.add(B.weeds = this.c.make('weeds')); if (!b.plant || !b.stage) return;
    B.plant = this.c.make(b.stage === 1 ? 'pousse' : b.plant); B.size = b.stage === 2 ? .62 : 1; B.k = grown ? .55 : .1; B.plant.scale.setScalar(B.k * B.size); B.o.add(B.plant);
  }
  bounce(i) { const B = this.beds[i]; if (B.plant) B.v = 3; }
  add(name, model, x, z, ry = 0, y = 0, s = 1) { if (this.extra[name]) this.root.remove(this.extra[name]); const o = this.c.make(model); o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(s); this.root.add(this.extra[name] = o); return o; }
  drop(name) { if (this.extra[name]) { this.root.remove(this.extra[name]); delete this.extra[name]; } }
  update(dt) {
    const t = (this.t += dt); this.applyHour(1 - Math.exp(-dt * 1.4));
    this.waves.forEach((w, k) => { w.position.x = Math.sin(t * (.32 + k * .03) + k * 1.9) * .9; w.position.y += (Math.sin(t * .8 + k * 1.3) * .05 - (w.userData.b ??= 0)) * 1; w.userData.b = Math.sin(t * .8 + k * 1.3) * .05; });
    this.boat.position.y = -.62 + Math.sin(t * .9) * .035; this.boat.rotation.z = Math.sin(t * .7) * .04; this.ship.position.x = ((t * .28 + 6) % 40) - 20; this.ship.rotation.z = Math.sin(t * .8) * .04; this.clouds.forEach((c, k) => { c.position.x = (((c.userData.x ??= c.position.x) + t * (.05 + k * .02) + 26) % 52) - 26; });
    const s = this.p.smoke; if (s) { const k = (t * .35) % 1; s.position.y = (s.userData.y ??= s.position.y) + k * .3; s.position.x = (s.userData.x ??= s.position.x) + Math.sin(t * .5) * .06; s.rotation.y = t * .1; }
    for (let k = 0; k < 5; k++) { const c = this.p['panno' + k]; if (c?.visible) c.rotation.z = Math.sin(t * 1.5 + k * .8) * .22 + .08; }
    for (const B of this.beds) { if (B.plant) { const T0 = 1; B.k += (B.vv = (B.vv || 0) + ((T0 - B.k) * 90 - (B.vv || 0) * 11) * dt) * dt; if (B.v) { B.vv += B.v; B.v = 0; } B.plant.scale.setScalar(B.k * B.size); } const s = B.o.children[1].material.color, w = B.wet ? .62 : 1; s.r += (w - s.r) * Math.min(1, dt * 4); s.g = s.r; s.b = s.r + (1 - s.r) * .12; }
  }
}
