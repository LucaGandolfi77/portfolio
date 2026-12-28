// The lagoon itself: height field, water at any level, boardwalks and everything that grows.
import * as THREE from '../../vendor/three.js';
import { U, solid, leaf } from './shade.js';
import { heights, GRID, HALF, ground, zoneAt, DECKS, DECK_Y, BUILDINGS, BRICOLE, PLACES, inBox, onDeck, MUD, DAM, DOCKS, PROPS } from '../sim/world.js';
import { hash2, noise2 } from '../sim/rng.js';
import { Scenery } from './crowd.js';

const NOISE = `float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }\n`;
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const PATHS = [['molo', 'ide'], ['molo', 'piazza'], ['piazza', 'lavagna'], ['piazza', 'tavolo'], ['tavolo', 'mirta'], ['piazza', 'posta'], ['posta', 'bruna'], ['lavagna', 'nord'], ['casa', 'ruota'], ['nord2', 'ruota'], ['fornoRiva', 'forno'], ['piazza', 'pozzo'],
  ['faroRiva', 'faro'], ['faro', 'faroCasa'], ['conventoRiva', 'convento'], ['convento', 'chiostro'], ['chiostro', 'chiesa'], ['chiostro', 'arnie'], ['squeroRiva', 'squero'], ['squeroRiva', 'cantiere'], ['squero', 'scafo'], ['aironi', 'capanno'],
  ['mulinoRivaD', 'mulino'], ['mulino', 'mulinoRiva'], ['mulino', 'mulinoOrto'], ['teatroRiva', 'teatro'], ['teatro', 'teatroPanche'], ['teatroPanche', 'baraccaP'], ['nuvoleRiva', 'nuvole'], ['nuvole', 'nuvoleCima'], ['nuvole', 'nuvolePorta'], ['vaporiRiva', 'vapori'], ['vapori', 'vaporiBordo'], ['vaporiBordo', 'vaporiPorta']];

export function terrain() {
  const col = { grass: new THREE.Color('#a7a862'), grass2: new THREE.Color('#8a9a54'), path: new THREE.Color('#d8c39a'), shore: new THREE.Color('#cbb68c'), mud: new THREE.Color('#9c8f74'), deep: new THREE.Color('#5f6f62'), marsh: new THREE.Color('#9c8f58'), marsh2: new THREE.Color('#a8694a'), salt: new THREE.Color('#ebe4d6'), bank: new THREE.Color('#a08a68'), soft: new THREE.Color('#6f6252'), reed: new THREE.Color('#8d8a55'), sand: new THREE.Color('#e6d2a6'), sand2: new THREE.Color('#d9bd8c'), pave: new THREE.Color('#aaa38c'), pave2: new THREE.Color('#7f8a68'), stone: new THREE.Color('#a39d8e'), moss: new THREE.Color('#66704a'), rock: new THREE.Color('#b0a998'), warm: new THREE.Color('#d9b791') };
  const P = { ...PLACES, nord: [-9, -11], nord2: [-14, -19.5], faroRiva: [48.6, -49.4], conventoRiva: [-50.4, -15], chiesa: [-61, -16], cantiere: [7.4, 58.2], scafo: [-2.4, 57.6], capanno: [-59.6, 21.8], mulinoRivaD: [76.6, -18.4], teatroRiva: [-82.6, -7.6], baraccaP: [-85.4, -14.4], nuvoleRiva: [-45.6, -70.6], vaporiRiva: [74, 75.4] };
  const seg = PATHS.map(([a, b]) => [P[a], P[b]]), sd = (x, z) => { let m = 9; for (const [a, b] of seg) { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); m = Math.min(m, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t)); } return m; };
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTime: U.time, uWater: U.water, uWet: U.wet, uGrass: U.grass, uCau: U.caustic, uSnow: U.snow });
    s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = (modelMatrix * vec4(position,1.)).xyz;');
    s.fragmentShader = 'varying vec3 vW; uniform float uTime,uWater,uWet,uCau,uSnow; uniform vec3 uGrass;\n' + NOISE + s.fragmentShader.replace('#include <color_fragment>', `
      vec3 c = vColor.rgb; float gr = vColor.a;
      float n = n2(vW.xz * 1.7), f = n2(vW.xz * 9.);
      c *= .9 + .16 * n + .1 * f;
      c = mix(c, c * uGrass, gr);
      c = mix(c, c * (.82 + .3 * step(.62, n2(vW.xz * vec2(16., 5.)))), gr * .55);           // brushed grass
      float rib = sin((vW.y * 46. + n * 5. + vW.x * 1.1 + vW.z * 1.7) );                       // sand ribs left by the tide
      float low = smoothstep(-.35, -.7, vW.y) * (1. - gr);
      c *= 1. - low * .13 * smoothstep(.2, .8, rib);
      float wet = smoothstep(uWet + .06, uWet - .1, vW.y + (n - .5) * .16) * (1. - gr * .4);
      c *= mix(vec3(1.), vec3(.62, .66, .68), wet);
      float d = uWater - vW.y;
      if (d > 0.) { vec2 q = vW.xz * 1.5; float a = abs(sin(q.x + 1.7 * sin(q.y * .8 + uTime * .7)) + sin(q.y * 1.2 - 1.4 * sin(q.x * .7 - uTime * .6)));
        c += vec3(.5, .55, .42) * smoothstep(.16, .0, a) * exp(-d * 1.1) * smoothstep(0., .25, d) * .5 * uCau; }
      if (uSnow > 0.) c = mix(c, vec3(.88, .91, .96), uSnow * smoothstep(uWet + .02, uWet + .3, vW.y) * smoothstep(1.05 - uSnow * .95, 1.25 - uSnow * .9, .35 + n * .6 + f * .15));
      diffuseColor.rgb = c;`);
  };
  const g = new THREE.Group(), CH = 12, S = (GRID - 1) / CH;
  const nx = (i, j) => heights[Math.min(GRID - 1, Math.max(0, j)) * GRID + Math.min(GRID - 1, Math.max(0, i))];
  const c = new THREE.Color(), v = new THREE.Vector3();
  for (let cj = 0; cj < CH; cj++) for (let ci = 0; ci < CH; ci++) {
    const n = S + 1, pos = new Float32Array(n * n * 3), nor = new Float32Array(n * n * 3), cl = new Float32Array(n * n * 4), idx = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const gi = ci * S + i, gj = cj * S + j, x = gi / 2 - HALF, z = gj / 2 - HALF, h = nx(gi, gj), k = j * n + i;
      pos.set([x, h, z], k * 3);
      v.set(nx(gi - 1, gj) - nx(gi + 1, gj), 2, nx(gi, gj - 1) - nx(gi, gj + 1)).normalize(); nor.set([v.x, v.y, v.z], k * 3);
      const zone = zoneAt(x, z), w = noise2(x * 0.3, z * 0.3);
      c.copy(col.deep).lerp(col.mud, smooth(-1.9, -1.1, h)).lerp(col.shore, smooth(-0.75, 0.25, h));
      let gr = 0;
      if (zone === 'saline' && Math.abs(x - 28) < 11 && Math.abs(z + 9) < 9) c.lerp(h > -0.12 ? col.bank : col.salt, 0.92);
      else if (zone === 'barena') { const t = smooth(-0.05, 0.12, h); c.lerp(col.marsh, t).lerp(col.marsh2, t * smooth(0.5, 0.7, w) * 0.7); gr = t * 0.75; }
      else if (zone === 'canneto') { const t = smooth(-0.35, 0, h); c.lerp(col.reed, t * 0.8); gr = t * 0.5; }
      else if (zone === 'bosco') { const t = smooth(-0.6, -0.1, h); c.lerp(col.moss, t * 0.85).lerp(col.reed, t * smooth(0.5, 0.75, w) * 0.6); gr = t * 0.6; }
      else if (zone === 'valle') { const t = smooth(-0.1, 0.2, h); c.lerp(col.reed, t * 0.7).lerp(col.marsh2, t * smooth(0.55, 0.75, w) * 0.5); gr = t * 0.7; }
      else if (zone === 'lido') { const t = smooth(-0.9, 0.1, h); c.lerp(w > 0.5 ? col.sand : col.sand2, t * 0.95); }
      else if (zone === 'borgo') { const k = Math.hypot(x - 58, z - 14); c.lerp(col.pave2, smooth(13, 9, k) * 0.75).lerp(col.pave, smooth(12.5, 8, k) * smooth(0.3, 0.75, noise2(x * 0.55 + 9, z * 0.55)) * 0.85); }
      if (Math.abs(z - DAM.z) < 3.4 && h > -1.6) c.lerp(col.stone, 0.85);
      const md = Math.hypot(x - MUD.x, z - MUD.z); if (md > MUD.r0 - 1 && md < MUD.r1 + 1) c.lerp(col.soft, 0.8);
      const t = Math.abs(z - DAM.z) < 3.4 && !(zone === 'chiusa' || zone === 'faro') ? 0 : smooth(0.95, 1.25, h + (w - 0.5) * 0.3);
      if (t > 0) { c.lerp(w > 0.5 ? col.grass : col.grass2, t); gr = Math.max(gr, t); const p = smooth(1.25, 0.6, sd(x, z) + (noise2(x * 1.1, z * 1.1) - 0.5) * 0.7); c.lerp(col.path, p * 0.9 * t); gr *= 1 - p;
        const bare = zone === 'nuvole' ? smooth(0.42, 0.62, noise2(x * 0.55 + 4, z * 0.55)) : zone === 'vapori' ? smooth(6.5, 4.5, Math.min(Math.hypot(x - 78, z - 81.8), Math.hypot(x - 84, z - 82.6))) : 0; if (bare > 0) { c.lerp(zone === 'nuvole' ? col.rock : col.warm, bare * 0.85 * t); gr *= 1 - bare; } }
      cl.set([c.r, c.g, c.b, gr], k * 4);
      if (i < S && j < S) idx.push(k, k + n, k + 1, k + 1, k + n, k + n + 1);
    }
    const ge = new THREE.BufferGeometry();
    ge.setAttribute('position', new THREE.BufferAttribute(pos, 3)); ge.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); ge.setAttribute('color', new THREE.BufferAttribute(cl, 4)); ge.setIndex(idx);
    const m = new THREE.Mesh(ge, mat); m.receiveShadow = true; g.add(m);
  }
  return g;
}

function half(v) { // float to half float, enough for heights
  if (v === 0) return 0; const s = v < 0 ? 0x8000 : 0; v = Math.abs(v); let e = Math.floor(Math.log2(v)); if (e < -14) return s; return s | ((e + 15) << 10) | Math.round((v / 2 ** e - 1) * 1024) % 1024;
}
export function water(sky) {
  const data = new Uint16Array(GRID * GRID); for (let i = 0; i < data.length; i++) data[i] = half(heights[i]);
  const tex = new THREE.DataTexture(data, GRID, GRID, THREE.RedFormat, THREE.HalfFloatType); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uH: { value: tex }, uTime: U.time, uWater: U.water, uWind: U.wind, uFlow: { value: 0 }, deep: { value: sky.deep }, shallow: { value: sky.shallow }, hor: { value: sky.hor }, top: { value: sky.top }, sunC: { value: sky.sun.color }, dir: { value: sky.dir }, uPl: { value: new THREE.Vector4(0, 0, 0, 0) }, uLamp: U.glow },
    vertexShader: `varying vec3 vW; #include <fog_pars_vertex>
      void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition; #include <fog_vertex>
      }`.replace(/ #include/g, '\n#include').replace(/>\n?\s*void/g, '>\nvoid'),
    fragmentShader: `uniform sampler2D uH; uniform float uTime,uWater,uWind,uFlow,uLamp; uniform vec3 deep,shallow,hor,top,sunC,dir; uniform vec4 uPl; varying vec3 vW;
#include <fog_pars_fragment>
${NOISE}
void main(){
  vec2 uv = (vW.xz + ${HALF.toFixed(1)}) * 2. / ${GRID.toFixed(1)} + .5 / ${GRID.toFixed(1)};
  float h = texture2D(uH, uv).r; vec2 o = abs(vW.xz); float out1 = smoothstep(${(HALF - 4).toFixed(1)}, ${HALF.toFixed(1)}, max(o.x, o.y)); h = mix(h, -3., out1);
  float d = uWater - h; if (d < .004) discard;
  float t = uTime;
  vec3 V = normalize(cameraPosition - vW);
  float w1 = n2(vW.xz * .55 + vec2(t * .22, t * .1)), w2 = n2(vW.xz * 1.6 - vec2(t * .3, -t * .16));
  vec3 N = normalize(vec3((w1 - .5) * .22 + (w2 - .5) * .16, 1., (w2 - .5) * .22 + (w1 - .5) * .1));
  float fr = pow(1. - max(dot(N, V), 0.), 3.);
  float k = 1. - exp(-d * 1.15);
  vec3 c = mix(shallow, deep, k);
  c = mix(c, mix(hor, top, .35), .16 + fr * .75);
  // horizontal brush strokes of light, denser towards the sun
  float st = n2(vec2(vW.x * .55 + t * .12, vW.z * 3.4 - t * .25)) * .65 + n2(vec2(vW.x * 1.5 - t * .2, vW.z * 8. + t * .2)) * .35;
  vec3 H = normalize(dir + V); float sp = pow(max(dot(N, H), 0.), 60.);
  c += mix(hor, sunC, .6) * smoothstep(.66, .7, st) * (.1 + sp * .9);
  c *= 1. - .13 * smoothstep(.34, .3, st);
  // engraved lines following the shore, moving with the level
  float e = d + (w2 - .5) * .1;
  float ln = smoothstep(.75, .95, sin(e * 26. - t * (1.1 + uFlow * 5.) )) * smoothstep(.62, .08, e) * .5;
  float foam = smoothstep(.075, .03, e) + ln;
  c = mix(c, mix(vec3(1.), hor, .35) * (.55 + .45 * clamp(sunC.g, .5, 1.)) , clamp(foam, 0., 1.) * .85);
  // rings around the player
  if (uPl.w > 0.) { float r = length(vW.xz - uPl.xy); c += hor * smoothstep(.8, 1., sin(r * 9. - t * 7.)) * smoothstep(uPl.w, .3, r) * .35 * uPl.z; }
  gl_FragColor = vec4(c, clamp(.38 + k * .62 + foam * .4 + fr * .3, 0., .97) * smoothstep(0., .05, d));
#include <colorspace_fragment>
#include <fog_fragment>
}`
  });
  const geo = new THREE.PlaneGeometry(500, 500, 1, 1).rotateX(-Math.PI / 2), m = new THREE.Mesh(geo, mat); m.renderOrder = 2; m.frustumCulled = false;
  return m;
}

/** Things that never move: buildings, posts, boardwalks. */
export function fixed(geo, group) {
  const scene = new Scenery(), add = (n, x, y, z, r = 0, s = 1, mat = solid) => { const m = new THREE.Mesh(geo[n], mat); m.position.set(x, y, z); m.rotation.y = r; m.scale.setScalar(s); m.castShadow = m.receiveShadow = true; m.updateMatrix(); m.matrixAutoUpdate = false; group.add(m); return scene.single(m); };
  const NAME = { casa: 'casa', chiusa: 'chiusa', ide: 'casaide', posta: 'posta', mirta: 'casamirta', bruna: 'casabruna', forno: 'forno', nives: 'casanives', relitto: 'relitto', pozzo: 'pozzo', lavagna: 'lavagna',
    faro: 'faro', farocasa: 'farocasa', chiesa: 'chiesa', portico: 'portico', capanno: 'capanno', cantiere: 'cantiere', scafo: 'scafo', casone: 'casonevalle', torre: 'torre', rovina1: 'rovinaA', rovina2: 'rovinaB', rovina3: 'rovinaB', rovina4: 'rovinaA', fonte: 'fonte', burcio1: 'burcio', burcio2: 'burcio', burcio3: 'burcio', mulino: 'mulino', baracca: 'baracca', palafitta: 'palafitta', osservatorio: 'osservatorio', terme: 'terme', vasca1: 'vasca', vasca2: 'vasca' };
  const HI = { chiusa: 0.55, relitto: -1.05, casone: 0.1 };
  for (const b of BUILDINGS) { if (!NAME[b.id]) continue; /* the theatre floats: see far.js */ const y = HI[b.id] ?? Math.min(ground(b.x, b.z), b.id === 'osservatorio' ? 3 : 1.75) - 0.06; add(NAME[b.id], b.x, y, b.z, b.r, b.id === 'relitto' ? 0.95 : b.id === 'vasca2' ? 0.84 : 1); }
  add('tavolata', -4.2, ground(-4.2, 0.9), 0.95, 0.06); add('ortosalato', -13, ground(-12, 2.4) - 0.1, 2.6, 0.2, 0.9); add('campana', 1.2, ground(1.2, -6.6), -6.8);
  add('sasso', 13.6, ground(13.6, 1.4), 1.4, 1); add('sasso', -14, ground(-14, -7), -7, 2, 1.3); add('sasso', 26, ground(26, 26), 26.4, 0.4, 1.2); add('sasso', -25.5, ground(-25.5, -21), -21, 3);
  // `far` is how far a copy is still worth drawing, `near` how far from the camera it is drawn in full
  const inst = (n, list, mat = solid, cast = true, far = 110, near = mat === leaf && !cast ? 19 : 24) => { const c = scene.crowd(geo[n], mat, list, { cast, far, near }); group.add(c.group); return [c]; };
  inst('bricola', BRICOLE.map(([x, z], i) => [x, 0.45, z, i * 1.3, 1]));
  const boards = [], posts = [];
  for (const d of DECKS) { const L = Math.hypot(d.b[0] - d.a[0], d.b[1] - d.a[1]) + 0.8, r = Math.atan2(d.b[0] - d.a[0], d.b[1] - d.a[1]), n = Math.round(L); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * L - 0.4, x = d.a[0] + Math.sin(r) * t, z = d.a[1] + Math.cos(r) * t; if (ground(x, z) > DECK_Y - 0.06) continue; boards.push([x, DECK_Y, z, r]); if (i % 2 === 0) for (const s of [-1, 1]) posts.push([x + Math.cos(r) * s * (d.w + 0.02), DECK_Y, z - Math.sin(r) * s * (d.w + 0.02), i]); } }
  inst('passerella', boards, solid, true, 70); inst('palo', posts, solid, false, 60);
  // the dam, the lock, the boards of the salt pans, the landing stages
  const dam = []; for (let k = -40; k < 32; k++) { const x = DAM.gate + (k < 0 ? -5 + (k + 1) * 3 : 5 + k * 3); if (Math.abs(x) < HALF) dam.push([x, Math.max(1.72, Math.min(1.8, ground(x, DAM.z))), DAM.z, hash2(x, 3) > 0.5 ? Math.PI : 0]); }
  inst('diga', dam, solid, true, 110, 20); add('porta', DAM.gate, -0.55, DAM.z);
  const pans = []; for (const x of [18, 23, 28, 33, 38]) for (let z = -16.5; z < -1; z++) if (Math.abs(((z + 17) / 5.333) % 1 - 0.5) < 0.4) pans.push([x, 0.1, z, 0]);
  for (const z of [-17, -11.67, -6.33, -1]) for (let x = 18.5; x < 38; x++) if (Math.abs(((x - 18) / 5) % 1 - 0.5) < 0.41) pans.push([x, 0.1, z, Math.PI / 2]);
  inst('argine', pans, solid, false, 55);
  inst('approdo', DOCKS.map((d) => [d.px, onDeck(d.px, d.pz) ? DECK_Y : ground(d.px, d.pz), d.pz, 0.4]), solid, true, 80);
  const kinds = {}; for (const [n, x, z, r = 0, s = 1] of PROPS) (kinds[n] ||= []).push([x, onDeck(x, z) ? DECK_Y : ground(x, z) - 0.03, z, r, s]);
  for (const [n, l] of Object.entries(kinds)) inst(n, l, ['cespuglio', 'cipresso', 'panni', 'tamerice', 'pioppo', 'ontano', 'maniche'].includes(n) ? leaf : solid, true, ['cipresso', 'pioppo', 'tamerice', 'ontano', 'maniche'].includes(n) ? 110 : 60);
  return { inst, scene };
}

/** Plants. density 0..1 follows the quality level. */
export function plants(geo, group, inst) {
  const spots = (n, x0, z0, x1, z1, ok, seed) => { const out = []; for (let i = 0; i < n * 12 && out.length < n; i++) { const x = x0 + hash2(i, seed) * (x1 - x0), z = z0 + hash2(seed, i + 77) * (z1 - z0), h = ground(x, z); if (ok(h, x, z)) out.push([x, h - 0.02, z, hash2(i, 5) * 6.28, 0.75 + hash2(9, i) * 0.5]); } return out; };
  const clear = (x, z, r = 0.8) => !onDeck(x, z) && !BUILDINGS.some((b) => inBox(b, x, z, r)) && !Object.values(PLACES).some((p) => Math.hypot(p[0] - x, p[1] - z) < 1.3) && !PROPS.some((p) => Math.hypot(p[1] - x, p[2] - z) < 1.1);
  const lane = (x, z) => Math.abs(z - 2 - Math.sin(x * 0.4) * 2) > 1.5 && Math.abs(x + 26.5 - Math.sin(z * 0.35) * 1.6) > 1.3; // paths through the reeds
  const out = {};
  out.canne = [...inst('canne', spots(120, -39, -12, -19, 3, (h, x, z) => h > -0.25 && h < 0.5 && lane(x, z) && clear(x, z), 11), leaf, false, 45), ...inst('canne', spots(90, -39, 3, -19, 15, (h, x, z) => h > -0.3 && h < 0.5 && lane(x, z) && clear(x, z), 12), leaf, false, 45), ...inst('canne', spots(26, -16, -12, 17, 9, (h, x, z) => h > -0.3 && h < 0.7 && clear(x, z, 1.5) && Math.abs(x - 4) > 3, 13), leaf, false, 45)];
  out.erbetta = [...inst('erbetta', spots(420, -16, -15, 16, 8, (h, x, z) => h > 1.12 && clear(x, z, 0.2) && noise2(x * 0.5, z * 0.5) > 0.42, 21), leaf, false, 45), ...inst('erbetta', spots(170, -28, -32, -6, -17, (h, x, z) => h > 1.12 && clear(x, z, 0.2), 22), leaf, false, 45), ...inst('erbetta', spots(120, 22, 15, 39, 29, (h, x, z) => h > 1.12 && clear(x, z, 0.2), 23), leaf, false, 45), ...inst('erbetta', spots(70, -40, 26, -26, 40, (h, x, z) => h > 1.12 && clear(x, z, 0.2), 24), leaf, false, 45)];
  out.salicornia = [...inst('salicornia', spots(64, -16, 19, 18, 39, (h, x, z) => h > 0.1 && h < 0.6, 31), leaf, false, 45)];
  out.limonio = [...inst('limonio', [...spots(46, -15, 20, 17, 38, (h) => h > 0.14 && h < 0.6, 41), [10.4, ground(10.4, 25.4), 25.4, 0, 1.5]], leaf, false, 45)];
  out.astro = [...inst('astro', [...spots(16, -15, 20, 17, 38, (h) => h > 0.14 && h < 0.6, 43), [1.4, ground(1.4, 24.2), 24.2, 0, 1.4]], leaf, false, 45)];
  out.zostera = [...inst('zostera', [...spots(130, -30, 8, 40, 40, (h, x, z) => h < -0.75 && h > -1.7 && noise2(x * 0.2 + 3, z * 0.2) > 0.5, 51), ...[0, 1, 2, 3, 4].map((i) => [-5.5 + Math.sin(i * 2) * 0.5, ground(-5.5, 17.6), 17.6 + Math.cos(i * 2) * 0.5, i, 1.3])], leaf, false, 45)];
  // the outer lagoon
  const dry = (h, x, z) => h > 1.12 && clear(x, z, 0.2), grow = (n, k, list) => { out[n].push(...inst(n, list, leaf, false, k)); };
  grow('erbetta', 45, [...spots(190, 43, -61, 61, -46, dry, 25), ...spots(210, -67, -27, -47, -7, dry, 26), ...spots(170, -66, 12, -50, 32, dry, 27), ...spots(200, -8, 52, 15, 66, dry, 28)]);
  out.pannocchia = inst('pannocchia', [...spots(70, -68, 10, -48, 34, (h, x, z) => h > -0.3 && h < 1.0 && clear(x, z), 61), ...spots(90, 36, 45, 58, 63, (h, x, z) => h > -0.25 && h < 0.6 && clear(x, z), 62), ...spots(24, -10, 50, 16, 67, (h, x, z) => h > -0.2 && h < 0.8 && clear(x, z), 63)], leaf, false, 50);
  grow('canne', 50, [...spots(60, 37, 46, 57, 62, (h, x, z) => h > -0.2 && h < 0.5 && clear(x, z), 64), ...spots(34, -67, 12, -50, 33, (h, x, z) => h > 0 && h < 0.8 && clear(x, z), 65)]);
  grow('salicornia', 45, spots(40, 36, 45, 58, 63, (h) => h > 0 && h < 0.5, 66));
  grow('limonio', 45, [...spots(26, 36, 45, 58, 63, (h) => h > 0.1 && h < 0.6, 67), ...spots(22, 6, -61, 44, -51, (h) => h > 0.45, 68)]);
  grow('zostera', 45, [...spots(70, 46, 0, 69, 30, (h, x, z) => h < -0.9 && noise2(x * 0.25, z * 0.25) > 0.48, 69), ...spots(90, -66, 34, 40, 68, (h, x, z) => h < -0.75 && h > -1.7 && noise2(x * 0.2 + 3, z * 0.2) > 0.52, 70), ...spots(50, -66, -30, -30, 0, (h, x, z) => h < -0.75 && h > -1.7 && noise2(x * 0.2, z * 0.2) > 0.5, 71)]);
  // the far ring
  grow('erbetta', 45, [...spots(190, 71, -32, 93, -11, dry, 81), ...spots(160, -93, -24, -73, -5, dry, 82), ...spots(130, -61, -86, -39, -66, dry, 83), ...spots(190, 67, 68, 92, 90, dry, 84)]);
  grow('canne', 50, [...spots(70, -93, 35, -65, 65, (h, x, z) => h > -0.5 && h < 0.3 && clear(x, z, 1.2) && noise2(x * 0.3, z * 0.3) > 0.5, 85), ...spots(30, 70, -33, 94, -10, (h, x, z) => h > -0.3 && h < 0.7 && clear(x, z), 86), ...spots(26, 66, 67, 93, 91, (h, x, z) => h > -0.3 && h < 0.6 && clear(x, z), 87)]);
  out.pannocchia.push(...inst('pannocchia', [...spots(90, -93, 35, -65, 65, (h, x, z) => h > -0.4 && h < 0.4 && clear(x, z), 88), ...spots(24, -93, -24, -73, -4, (h, x, z) => h > -0.2 && h < 0.8 && clear(x, z), 89)], leaf, false, 50));
  grow('zostera', 45, [...spots(80, 40, 60, 68, 86, (h, x, z) => h < -0.75 && noise2(x * 0.2 + 3, z * 0.2) > 0.5, 90), ...spots(70, -94, -30, -66, 14, (h, x, z) => h < -0.75 && noise2(x * 0.2, z * 0.2) > 0.5, 91), ...spots(50, 66, -34, 94, -8, (h, x, z) => h < -0.75 && noise2(x * 0.2, z * 0.2) > 0.5, 92)]);
  inst('sasso', [...spots(26, -62, -87, -38, -65, (h, x, z) => h > -0.6 && clear(x, z, 1), 93), ...spots(12, 66, 66, 93, 92, (h, x, z) => h > -0.4 && h < 1 && clear(x, z, 1), 94), ...spots(10, -94, -25, -72, -4, (h, x, z) => h > -0.4 && h < 0.9 && clear(x, z, 1), 95)].map((p) => [p[0], p[1], p[2], p[3], p[4] * 1.1]), solid, true, 60);
  const duna = spots(46, 5, -61, 45, -51, (h) => h > 0.5, 72); out.erbetta.push(...inst('erbetta', duna.map((p) => [p[0], p[1], p[2], p[3], p[4] * 1.8]), leaf, false, 45));
  inst('sasso', [...spots(16, 4, -62, 46, -50, (h) => h > -0.4 && h < 0.4, 73), ...spots(14, 47, 2, 69, 28, (h, x, z) => h < -0.8 && clear(x, z), 74), ...spots(12, 42, -62, 63, -44, (h, x, z) => h > -0.3 && h < 0.9 && clear(x, z), 75)].map((p) => [p[0], p[1], p[2], p[3], p[4] * 0.7]), solid, true, 60);
  const T = (list) => list.map(([x, z, s = 1, r = 0]) => [x, ground(x, z) - 0.05, z, r, s]);
  inst('tamerice', T([[-11.6, -21.6, 1.1], [-26.4, -23.4, 1, 0.5], [12.4, 3.4, 0.9, 2.4], [-12.8, -9, 1.1, 0.4], [36, 24, 1, 1], [-29, 34.6, 0.9, 3], [-4.8, -13, 1, 2], [18, -57.6, 0.8, 1], [31.4, -55, 0.9, 3], [58.4, -49.6, 0.9, 2], [-52.6, 17.4, 1, 1], [-62.6, 26.8, 1.1, 4], [-8.4, 62.6, 1, 2], [48.4, -59, 0.8, 4], [75.4, -26.6, 1, 1], [-76.6, -17, 1, 2], [-56, -80.4, 0.8, 1], [71.4, 82, 1, 3], [88.6, 83.4, 0.95, 5]]), leaf);
  inst('pioppo', T([[-23.9, -30, 1.1], [-26.4, -28.4, 0.9, 1], [-6.4, -11.6, 1, 2], [5, -13.6, 1.15, 3], [13.4, -10.4, 0.9, 1], [-14.4, -5.4, 0.95, 4], [27, 17, 0.9], [36.4, 19.4, 1.1, 2], [-36.6, 30.4, 0.85, 1], [-63, 17.6, 1.1, 1], [-54.4, 28.6, 1, 2], [-60.6, 29.4, 0.9, 3], [-55.6, 14.6, 0.95, 4], [-2.4, 63.6, 1, 5], [12.8, 56.4, 0.9, 1], [-52, -25, 0.9, 2], [89.6, -25, 1.1, 1], [78, -27.6, 1, 3], [-88.8, -19.4, 1.05, 2], [-78.4, -20.6, 0.95, 4]]), leaf);
  return out;
}

/** Mainland on the horizon: a painted strip, no more. */
export function horizon() {
  const g = new THREE.BufferGeometry(), p = [], id = []; const N = 160;
  for (let i = 0; i <= N; i++) {
    const a = i / N * Math.PI * 2, r = 150; let h = 1.5 + noise2(i * 0.17, 3) * 4 + noise2(i * 0.6, 8) * 1.6;
    if (i % 23 === 7) h += 7; if (i % 23 === 8) h += 7.4; // bell towers
    p.push(Math.sin(a) * r, -2, Math.cos(a) * r, Math.sin(a) * r, h, Math.cos(a) * r); if (i < N) { const k = i * 2; id.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(id);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#5f7f8a', side: THREE.DoubleSide, fog: false })); m.frustumCulled = false; m.renderOrder = -5; return m;
}
