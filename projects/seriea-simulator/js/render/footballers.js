// Footballers: one Blender mesh and one draw call each. Kit, skin, hair, face
// and number are painted by the shader from the pose the mesh was built in, so
// twenty-two different men cost no textures besides two small atlases.
import * as THREE from 'three';
import { GLTFLoader } from '../../../../games/_vendor/three-addons/GLTFLoader.js';

export const HAIR_STYLES = ['h_short', 'h_side', 'h_quiff', 'h_curly', 'h_afro', 'h_long', 'h_bun', 'h_crest'];
export const PATTERNS = ['solid', 'stripes', 'hoops', 'halves', 'sash', 'band', 'chevron', 'pinstripes', 'sleeves', 'check'];
export const SKINS = ['#f3cbae', '#e6b48f', '#d69d74', '#b97a50', '#8d5734', '#5f3a24'];
export const HAIRS = ['#17120f', '#33211a', '#5a3a22', '#8a5a2c', '#c99a4f', '#a3401f', '#9b9a98'];

const SIZE = 1.14; // a touch larger than life: they must read on a phone
const ATLAS = 8, CELL = 128; // 64 faces
let kit = null;

// ---------------------------------------------------------------- faces
function drawFace(g, f) {
  const c = CELL; g.clearRect(0, 0, c, c);
  g.lineCap = 'round'; g.lineJoin = 'round';
  // The cell covers x -0.105..0.105 and z -0.14..0.09 around the head centre.
  const X = (m) => (m / 0.21 + 0.5) * c, Y = (m) => (0.09 - m) / 0.23 * c;
  const hair = f.hairColor, dark = '#1c1310';
  const beard = f.beard;
  if (beard) { // 1 stubble 2 beard 3 goatee 4 moustache
    g.fillStyle = hair; g.globalAlpha = beard === 1 ? 0.3 : 0.92;
    g.beginPath();
    if (beard <= 2) {
      g.moveTo(X(-0.098), Y(0)); g.quadraticCurveTo(X(-0.078), Y(-0.05), X(-0.034), Y(-0.047)); g.quadraticCurveTo(X(0), Y(-0.036), X(0.034), Y(-0.047));
      g.quadraticCurveTo(X(0.078), Y(-0.05), X(0.098), Y(0)); g.lineTo(X(0.105), Y(-0.14)); g.lineTo(X(-0.105), Y(-0.14)); g.closePath(); g.fill();
    } else if (beard === 3) { g.ellipse(X(0), Y(-0.093), c * 0.13, c * 0.14, 0, 0, 7); g.fill(); }
    if (beard === 4) { g.lineWidth = c * 0.05; g.strokeStyle = hair; g.beginPath(); g.moveTo(X(-0.03), Y(-0.052)); g.quadraticCurveTo(X(0), Y(-0.036), X(0.03), Y(-0.052)); g.stroke(); }
    g.globalAlpha = 1;
  }
  const ex = 0.039 + f.eyeGap * 0.004, ey = 0.006;
  for (const s of [-1, 1]) {
    g.fillStyle = '#fbf7f2'; g.beginPath(); g.ellipse(X(s * ex), Y(ey), c * 0.072, c * (0.043 + f.eyeOpen * 0.009), 0, 0, 7); g.fill();
    g.fillStyle = f.eye; g.beginPath(); g.ellipse(X(s * ex * 0.97), Y(ey - 0.001), c * 0.036, c * 0.041, 0, 0, 7); g.fill();
    g.fillStyle = dark; g.beginPath(); g.ellipse(X(s * ex * 0.97), Y(ey - 0.001), c * 0.022, c * 0.028, 0, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(X(s * ex * 0.97 + 0.004), Y(ey + 0.005), c * 0.011, 0, 7); g.fill();
    g.strokeStyle = dark; g.lineWidth = c * 0.018; g.beginPath(); g.ellipse(X(s * ex), Y(ey), c * 0.074, c * (0.045 + f.eyeOpen * 0.009), 0, Math.PI * 1.08, Math.PI * 1.92); g.stroke();
    g.strokeStyle = hair; g.lineWidth = c * (0.026 + f.brow * 0.022);
    g.beginPath(); g.moveTo(X(s * (ex - 0.018)), Y(0.030 - f.stern * 0.006)); g.quadraticCurveTo(X(s * ex), Y(0.041), X(s * (ex + 0.022)), Y(0.032)); g.stroke();
  }
  g.strokeStyle = '#7a3b2c'; g.lineWidth = c * 0.024;
  g.beginPath(); g.moveTo(X(-0.024), Y(-0.067 + f.smile * 0.003)); g.quadraticCurveTo(X(0), Y(-0.069 - f.smile * 0.008), X(0.024), Y(-0.067 + f.smile * 0.003)); g.stroke();
  if (f.age > 31) { g.strokeStyle = 'rgba(80,40,25,.35)'; g.lineWidth = c * 0.012; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(X(s * 0.034), Y(-0.026)); g.quadraticCurveTo(X(s * 0.044), Y(-0.045), X(s * 0.040), Y(-0.062)); g.stroke(); } }
  if (f.freckles) { g.fillStyle = 'rgba(140,70,40,.45)'; for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1; g.beginPath(); g.arc(X(s * (0.03 + ((i * 37) % 30) / 1000)), Y(-0.018 - ((i * 53) % 16) / 1000), c * 0.008, 0, 7); g.fill(); } }
}
function makeAtlas() {
  const cv = document.createElement('canvas'); cv.width = cv.height = ATLAS * CELL;
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4;
  return { cv, g: cv.getContext('2d'), t, used: new Map(), next: 0 };
}
function faceCell(look) {
  const A = kit.faces, key = JSON.stringify(look);
  if (A.used.has(key)) return A.used.get(key);
  const i = A.next++ % (ATLAS * ATLAS);
  for (const [k, v] of A.used) if (v === i) A.used.delete(k);
  A.used.set(key, i);
  const cell = document.createElement('canvas'); cell.width = cell.height = CELL;
  drawFace(cell.getContext('2d'), look);
  const x = (i % ATLAS) * CELL, y = Math.floor(i / ATLAS) * CELL;
  A.g.clearRect(x, y, CELL, CELL); A.g.drawImage(cell, x, y); A.t.needsUpdate = true;
  return i;
}
function digitsTexture() {
  const cv = document.createElement('canvas'); cv.width = 640; cv.height = 96;
  const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.font = '900 92px "Arial Black", Impact, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i < 10; i++) g.fillText(String(i), i * 64 + 32, 52, 58);
  const t = new THREE.CanvasTexture(cv); t.flipY = false; t.anisotropy = 4; return t;
}

// ---------------------------------------------------------------- shader
const VERT_HEAD = `
attribute vec4 color; varying vec4 vReg; varying vec3 vBind; varying vec3 vBindN;
`;
const FRAG_HEAD = `
varying vec4 vReg; varying vec3 vBind; varying vec3 vBindN;
uniform vec3 uSkin,uHair,uA,uB,uC,uShorts,uSocks,uBoots,uGlove; uniform float uPattern,uFace,uNum,uCaptain,uScalp,uFlash;
uniform sampler2D tFace,tDigits;
float stripe(float v,float w){ float f=fract(v/w); float a=fwidth(v/w); return smoothstep(.5-a,.5+a,abs(f-.5)*2.); }
float edge(float v){ float a=fwidth(v); return smoothstep(-a,a,v); }
vec3 kitColor(vec3 p,vec3 n){
  float k=0.; float al=dot(vec2(abs(p.x)-.172,p.y-1.43),vec2(.4528,-.8916)); bool sl=abs(p.x)>.150+(1.43-p.y)*.42&&al>-.02;
  if(uPattern<.5) k=0.;
  else if(uPattern<1.5) k=sl?0.:stripe(p.x+.0,.112);
  else if(uPattern<2.5) k=stripe(p.y+.03,.19);
  else if(uPattern<3.5) k=edge(p.x);
  else if(uPattern<4.5) k=sl?0.:edge(.062-abs((p.x+(p.y-1.2)*.62)*.85));
  else if(uPattern<5.5) k=sl?0.:edge(.062-abs(p.y-1.23));
  else if(uPattern<6.5) k=sl?0.:edge(.040-abs(p.y-1.20-abs(p.x)*.62));
  else if(uPattern<7.5) k=sl?0.:1.-stripe(p.x+.022,.044)*1.; 
  else if(uPattern<8.5) k=sl?1.:edge(p.y-1.44+abs(p.x)*.2);
  else k=(sl?0.:1.)*abs(edge(p.x)-edge(p.y-1.2));
  if(uPattern>6.5&&uPattern<7.5) k=sl?0.:1.-smoothstep(.10,.16,abs(fract(p.x/.05)-.5));
  vec3 c=mix(uA,uB,k);
  float cuff=sl?edge(al-.196):0.; float collar=abs(p.x)<.11?edge(p.y-1.484):0.;
  c=mix(c,uC,max(cuff,collar));
  if(uCaptain>.5&&sl&&p.x>0.&&al>.10&&al<.155) c=mix(vec3(1.,.82,.2),vec3(.1),step(.8,fract(p.y*40.))*.0);
  if(uNum>.5&&!sl){ // number: back, and small on the chest
    bool bk=n.z<-.12; vec2 q=bk?vec2(-p.x,p.y-1.255)/vec2(.115,.20):vec2(p.x-.075,p.y-1.33)/vec2(.040,.066);
    if(bk||n.z>.2){ float two=step(9.5,uNum); float t=floor(uNum/10.+.001),u=uNum-10.*t;
      float x=two>.5?q.x+.5:q.x*1.; float d=two>.5?(q.x<0.?t:u):u; vec2 c2=two>.5?vec2(fract(q.x+1.),q.y+.5):vec2(q.x+.5,q.y+.5);
      bool in1=two>.5?abs(q.x)<1.:abs(q.x)<.5; 
      if(in1&&c2.y>0.&&c2.y<1.){ float a=texture2D(tDigits,vec2((d+c2.x)/10.,1.-c2.y)).a; vec3 lum=vec3(.2126,.7152,.0722); 
        float la=dot(uA,lum),lb=uPattern<.5?la:dot(uB,lum),li=dot(uC,lum); vec3 ink=min(abs(li-la),abs(li-lb))>.16?uC:(la+lb)*.5>.24?vec3(.02):vec3(1.); c=mix(c,ink,a); } } }
  return c;
}
`;
const FRAG_COLOR = `
{ float r=floor(vReg.r*8.+.5); vec3 c=uSkin; vec3 bn=normalize(vBindN);
  if(r<.5) c=uSkin; else if(r<1.5) c=kitColor(vBind,bn);
  else if(r<2.5){ if(vBind.y>.868) discard; c=uShorts; c=mix(c,uC,edge(abs(vBind.x)-.196)*.9); }
  else if(r<3.5){ c=uSocks; c=mix(c,uC,edge(vBind.y-.385)*(1.-edge(vBind.y-.415))); }
  else if(r<4.5){ c=uBoots; c=mix(c,vec3(.93),edge(.022-vBind.y)); c=mix(c,vec3(.95),step(.5,fract((vBind.z-vBind.y)*14.))*edge(vBind.y-.045)*edge(vBind.z-.0)*edge(.09-vBind.z)*.0);}
  else if(r<5.5) c=uGlove;
  else if(r<6.5){ c=uSkin; vec3 h=vBind-vec3(0.,1.675,0.);
    if(h.z>.02&&bn.z>.05&&h.y>-.139){ vec2 uv=vec2(h.x/.21+.5,(.09-h.y)/.23); if(uv.x>.01&&uv.x<.99&&uv.y>.01&&uv.y<.99){ float cx=mod(uFace,8.),cy=floor(uFace/8.); vec4 t=texture2D(tFace,(vec2(cx,cy)+uv)/8.); c=mix(c,t.rgb,t.a*smoothstep(.05,.25,bn.z)); } }
    float line=.075+smoothstep(-.06,.02,-h.z)*-.09; c=mix(c,uHair,uScalp*edge(h.y-line)*step(-.04,h.y));
    c=mix(c,c*vec3(1.04,.86,.82),(1.-smoothstep(0.,.05,distance(abs(h.xy),vec2(.058,-.028))))*step(.05,h.z)*.55);
  } else c=uHair*(.82+.3*fract(sin(dot(floor(vBind*70.),vec3(12.9,78.2,37.7)))*43758.5)*.6);
  diffuseColor.rgb=c*mix(.52,1.,vReg.g); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.),uFlash); }
`;
const FRAG_RIM = `
{ float f=pow(1.-saturate(dot(normalize(vViewPosition),normal)),3.); outgoingLight+=diffuseColor.rgb*f*uRim; }
#include <opaque_fragment>`;

function material(u) {
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VERT_HEAD}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vReg=color; vBind=position; vBindN=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uRim;\n${FRAG_HEAD}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${FRAG_COLOR}`)
      .replace('#include <opaque_fragment>', FRAG_RIM);
  };
  m.customProgramCacheKey = () => 'footballer';
  return m;
}

// ---------------------------------------------------------------- loading
function mergeHair(body, hair) {
  const out = new THREE.BufferGeometry();
  const names = ['position', 'normal', 'color', 'skinIndex', 'skinWeight'];
  const get = (g, n) => g.attributes[n] || g.attributes[n + '_1'];
  for (const n of names) {
    const a = get(body, n), b = hair && get(hair, n), size = a.itemSize, count = a.count + (b?.count || 0);
    const arr = n === 'skinIndex' ? new Uint8Array(count * size) : new Float32Array(count * size);
    let o = 0;
    for (const s of b ? [a, b] : [a]) for (let i = 0; i < s.count; i++) for (let k = 0; k < size; k++) arr[o++] = s.getComponent(i, k);
    out.setAttribute(n, new THREE.BufferAttribute(arr, size));
  }
  const ia = body.index.array, ib = hair?.index.array || [], idx = new Uint16Array(ia.length + ib.length);
  idx.set(ia); for (let i = 0; i < ib.length; i++) idx[ia.length + i] = ib[i] + body.attributes.position.count;
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  out.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.6);
  return out;
}
export async function loadFootballers(url) {
  if (kit) return kit;
  const gltf = await new GLTFLoader().loadAsync(url);
  const meshes = {}; let root;
  gltf.scene.traverse((o) => { if (o.isSkinnedMesh) meshes[o.name] = o; if (o.userData?.clips) root = o; });
  const info = JSON.parse(root.userData.clips);
  const geos = { bald: mergeHair(meshes.body.geometry, null) };
  for (const h of HAIR_STYLES) if (meshes[h]) geos[h] = mergeHair(meshes.body.geometry, meshes[h].geometry);
  const bones = meshes.body.skeleton.bones.map((b) => b.name);
  for (const c of gltf.animations) { c.tracks = c.tracks.filter((t) => !t.name.endsWith('.scale') && (!t.name.endsWith('.position') || t.name.startsWith('hips'))); }
  // The rig without meshes, to be cloned per player.
  const rig = root; for (const m of Object.values(meshes)) m.parent.remove(m);
  kit = { geos, rig, bones, inv: meshes.body.skeleton.boneInverses, clips: Object.fromEntries(gltf.animations.map((c) => [c.name, c])), info, faces: makeAtlas(), digits: digitsTexture(), rim: { value: 0.35 } };
  return kit;
}
const col = (c) => new THREE.Color(c);

/** One animated player. `look` = appearance, `strip` = colours for this match. */
export class Footballer {
  constructor(look, strip, number = 0, opts = {}) {
    const f = look;
    this.u = {
      uSkin: { value: col(SKINS[f.skin]) }, uHair: { value: col(HAIRS[f.hairTone]) }, uScalp: { value: f.hair === 'bald' ? (f.beard ? 0.25 : 0) : 1 },
      uA: { value: col(strip.a) }, uB: { value: col(strip.b) }, uC: { value: col(strip.c) }, uShorts: { value: col(strip.shorts) }, uSocks: { value: col(strip.socks) },
      uBoots: { value: col(f.boots) }, uGlove: { value: col(strip.gloves || SKINS[f.skin]) }, uPattern: { value: Math.max(0, PATTERNS.indexOf(strip.pattern)) },
      uNum: { value: number }, uCaptain: { value: opts.captain ? 1 : 0 }, uFlash: { value: 0 }, uRim: kit.rim, tFace: { value: kit.faces.t }, tDigits: { value: kit.digits },
      uFace: { value: faceCell({ hairColor: HAIRS[f.hairTone], beard: f.beard, eyeGap: f.eyeGap, eyeOpen: f.eyeOpen, eye: f.eye, brow: f.brow, stern: f.stern, smile: f.smile, age: f.age, freckles: f.freckles }) },
    };
    this.root = new THREE.Group();
    this.rig = kit.rig.clone(true); this.root.add(this.rig);
    const byName = {}; this.rig.traverse((o) => { byName[o.name] = o; });
    this.bones = byName;
    const skeleton = new THREE.Skeleton(kit.bones.map((n) => byName[n]), kit.inv);
    this.mesh = new THREE.SkinnedMesh(kit.geos[f.hair] || kit.geos.bald, material(this.u));
    this.mesh.bind(skeleton, new THREE.Matrix4()); this.mesh.castShadow = true; this.mesh.receiveShadow = false; this.mesh.frustumCulled = true;
    this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.7);
    this.rig.add(this.mesh);
    // Build: height and breadth, the same rig.
    const h = f.height / 1.82, w = h * f.build; this.scale = h * SIZE; this.root.scale.set(w * SIZE, h * SIZE, w * SIZE);
    this.mixer = new THREE.AnimationMixer(this.rig); this.act = {};
    for (const [n, c] of Object.entries(kit.clips)) { const a = this.mixer.clipAction(c); this.act[n] = a; a.enabled = true; if (!kit.info[n].loop) { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; } }
    this.phase = Math.random(); this.w = { idle: 1, jog: 0, run: 0, back: 0 }; this.once = null; this.base = 'idle'; this.speed = 0;
    for (const n of ['idle', 'jog', 'run', 'back', 'ready']) { const a = this.act[n]; a.play(); a.setEffectiveWeight(n === 'idle' ? 1 : 0); a.time = this.phase * a.getClip().duration; }
  }
  /** Fires a one-shot clip. `lead` seconds until the contact frame. */
  play(name, lead = null, rate = 1) {
    const a = this.act[name]; if (!a) return;
    if (this.once && this.once !== a) this.once.fadeOut(0.08);
    const c = kit.info[name].contact; a.reset(); a.timeScale = rate; a.setEffectiveWeight(1); a.fadeIn(0.06);
    if (lead != null && c != null) a.time = Math.max(0, c - lead * rate);
    a.play(); this.once = a; this.onceName = name; this.onceEnd = a.getClip().duration - 0.14;
  }
  /** Loops an emotion until released. */
  mood(name) {
    if (this.moodName === name) return; const old = this.moodName && this.act[this.moodName];
    old?.fadeOut(0.25); this.moodName = name; if (name) { const a = this.act[name]; a.reset(); a.time = Math.random() * a.getClip().duration; a.fadeIn(0.25).play(); a.setEffectiveWeight(1); }
  }
  /** speed in m/s along the way he faces; negative = backing off. */
  update(dt, speed, stance = 'idle') {
    const k = 1 - Math.exp(-dt * 12); this.speed += (speed - this.speed) * k;
    const s = Math.abs(this.speed) / this.scale, w = { idle: 0, ready: 0, jog: 0, run: 0, back: 0 };
    if (this.speed < -0.3) { w.back = Math.min(1, s / 1.2); w[stance] = 1 - w.back; this.phase += (dt * s) / (2.4 * 0.6); }
    else {
      const m = Math.min(1, s / 1.6), r = Math.max(0, Math.min(1, (s - 3.4) / 3.2));
      w[stance] = 1 - m; w.jog = m * (1 - r); w.run = m * r;
      // Stride length belongs to the blend, so planted feet match the ground.
      const stride = 2.24 * (1 - r) + 3.5 * r; this.phase += (dt * s) / stride;
    }
    this.phase %= 1;
    let hold = 0;
    if (this.once) { hold = this.once.getEffectiveWeight(); if (this.once.time > this.onceEnd && !this.keep) { this.once.fadeOut(0.14); this.once = null; } }
    const mood = this.moodName ? Math.min(1, this.act[this.moodName].getEffectiveWeight()) : 0;
    const free = Math.max(0, 1 - Math.max(hold, mood));
    for (const n of Object.keys(w)) {
      const a = this.act[n]; this.w[n] = (this.w[n] ?? 0) + (w[n] - (this.w[n] ?? 0)) * Math.min(1, dt * 14);
      a.setEffectiveWeight(this.w[n] * free + 1e-4);
      if (n === 'jog' || n === 'run' || n === 'back') { a.timeScale = 0; a.time = this.phase * a.getClip().duration; }
    }
    this.mixer.update(dt);
  }
  dispose() { this.mixer.stopAllAction(); this.mesh.material.dispose(); this.mesh.skeleton.dispose(); }
}
export const clipInfo = () => kit?.info;
export const setRim = (v) => { if (kit) kit.rim.value = v; };
