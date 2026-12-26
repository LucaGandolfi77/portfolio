// The stage: turns engine frames into pictures. Live play, replays and the
// quiet minutes in between all arrive here in the same frame format:
//   { ball:{x,y,z}, players:[{id,side,x,y,h,vx,vy,...}], events:[] }
// Engine (x, y) maps to world (x, -z).
import * as THREE from 'three';
import { loadFootballers, Footballer, setRim } from './footballers.js';
import { Ground } from './ground.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const V3 = THREE.Vector3;

export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFSoftShadowMap; this.r.toneMapping = THREE.ACESFilmicToneMapping;
    this.r.info.autoReset = false;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(56, 1, 0.3, 900);
    this.ground = new Ground(this.scene, this.r);
    this.men = new Map(); this.ballQ = new THREE.Quaternion(); this.lastBall = new V3();
    this.look = new V3(0, 0, -20); this.pos = new V3(0, 24, 20); this.fov = 56; this.mode = 'wide'; this.t = 0; this.shake = 0; this.calm = false;
    this.quality = 1; this.scale = Math.min(window.devicePixelRatio || 1, 2); this.slowFrames = 0;
    this.#aim(); this.#lens(); this.resize();
  }
  static async create(canvas, base = new URL('../../assets/', import.meta.url).href) { const s = new Stage(canvas); await Promise.all([loadFootballers(base + 'player.glb'), s.ground.build('borgo')]); return s; }
  resize() {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight; if (!w || !h) return;
    this.w = w; this.h = h; this.r.setPixelRatio(this.scale * this.quality); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
  }

  // ------------------------------------------------------------ people
  /** cast: [{ id, look, strip, num, captain, keeper }] */
  cast(list) {
    const want = new Set(list.map((c) => c.key || c.id));
    for (const [id, m] of this.men) if (!want.has(id)) { this.scene.remove(m.root); m.dispose(); this.men.delete(id); }
    for (const c of list) {
      const id = c.key || c.id; if (this.men.has(id)) continue;
      const m = new Footballer(c.look, c.strip, c.num, { captain: c.captain }); m.keeper = c.keeper; m.sideTag = c.side;
      this.scene.add(m.root); this.men.set(id, m);
    }
    if (!this.rings) {
      const g = new THREE.RingGeometry(0.46, 0.56, 28).rotateX(-Math.PI / 2);
      this.rings = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.62, depthWrite: false }), 12); this.rings.frustumCulled = false; this.rings.renderOrder = 2; this.scene.add(this.rings);
      this.mark = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.86, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0.95, depthWrite: false })); this.mark.renderOrder = 2; this.mark.visible = false; this.scene.add(this.mark);
      this.tick = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.42, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: '#ffe27a' })); this.tick.position.y = 2.75; this.mark.add(this.tick);
    }
  }
  clearCast() { this.cast([]); if (this.rings) this.rings.count = 0; if (this.mark) this.mark.visible = false; }
  /** One-shot animations asked for by the engine. */
  react(e, F) {
    const m = e.id && this.men.get(e.id); this.onEvent?.(e, F);
    if (e.type === 'goal') this.ground.netHit(this.flip ? 1 : 1, e.x, e.z, 1);
    if (!m) return;
    if (e.type === 'wind') m.play(e.act === 'shot' ? 'shot' : 'pass', e.dur);
    else if (e.type === 'header') m.play('header', 0);
    else if (e.type === 'tackle') m.play('tackle', 0.08);
    else if (e.type === 'dive' && Math.abs(e.dx) > 0.45) { const h = m.root.rotation.y, left = Math.cos(h) * e.dx; m.play(left > 0 ? 'diveL' : 'diveR', 0.16); }
  }
  put(F, prev, k, dt, ts = 1) {
    const mate = F.userSide; let n = 0; const M = this._m ??= new THREE.Matrix4();
    for (let i = 0; i < F.players.length; i++) {
      const p = F.players[i], q = prev?.players[i] && prev.players[i].id === p.id ? prev.players[i] : p, m = this.men.get(p.id); if (!m) continue;
      const x = lerp(q.x, p.x, k), y = lerp(q.y, p.y, k); let dh = p.h - q.h; if (dh > Math.PI) dh -= 6.2832; if (dh < -Math.PI) dh += 6.2832; const h = q.h + dh * k;
      m.root.position.set(x, 0, -y); m.root.rotation.y = Math.atan2(Math.sin(h), -Math.cos(h));
      const v = Math.hypot(p.vx, p.vy), along = p.vx * Math.sin(h) + p.vy * Math.cos(h);
      m.update(dt * ts, v < 0.25 ? 0 : along < v * 0.35 ? -v : v, m.keeper ? 'ready' : p.side !== mate && v < 0.6 && F.live ? 'ready' : 'idle');
      if (p.side === mate && this.rings && n < 11 && F.live) this.rings.setMatrixAt(n++, M.makeTranslation(x, 0.025, -y));
    }
    if (this.rings) { this.rings.count = n; this.rings.instanceMatrix.needsUpdate = true; }
    const B = F.ball, P = prev?.ball || B, b = this.ground.ball, bx = lerp(P.x, B.x, k), by = lerp(P.y, B.y, k); let bz = lerp(P.z, B.z, k);
    const holder = F.owner && this.men.get(F.owner); if (holder?.keeper && F.held) bz = 0.95;
    const np = this._np ??= new V3(); np.set(bx, bz, -by); const d = np.clone().sub(this.lastBall), L = d.length();
    if (L > 0.0005 && L < 3) { const ax = new V3(d.z, 0, -d.x); if (ax.lengthSq() > 1e-9) { ax.normalize(); this.ballQ.premultiply(new THREE.Quaternion().setFromAxisAngle(ax, L / 0.11)); } }
    this.lastBall.copy(np); b.position.copy(np); b.quaternion.copy(this.ballQ); const s = 1.55; b.scale.setScalar(s); b.position.y = bz + 0.06;
    this.ground.blob.position.set(bx, 0.02, -by); this.ground.blob.scale.setScalar(1 + bz * 0.25); this.ground.blob.material.opacity = 0.4 / (1 + bz * 0.5);
  }
  moods(fn) { for (const [id, m] of this.men) m.mood(fn(id, m) || null); }

  // ------------------------------------------------------------ aiming
  #aim() {
    const N = 40; this.aimN = N; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3)); const uv = new Float32Array(N * 4), ix = [];
    for (let i = 0; i < N; i++) { uv.set([i / (N - 1), 0, i / (N - 1), 1], i * 4); if (i < N - 1) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix);
    this.aimU = { len: { value: 10 }, t: { value: 0 }, c: { value: new THREE.Color('#fff') }, dash: { value: 0 } };
    const mat = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: this.aimU, vertexShader: 'varying vec2 u; void main(){u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 u; uniform float len,t,dash; uniform vec3 c; void main(){ float e=abs(u.y-.5)*2.; float a=smoothstep(1.,.72,e); float d=fract(u.x*len*.55-t*1.6); float k=dash<.5?mix(.72,1.,smoothstep(.3,.5,abs(d-.5))):dash<1.5?smoothstep(.16,.22,abs(d-.5)):smoothstep(.30,.36,abs(d-.5));
        float rim=smoothstep(.55,.8,e); vec3 q=mix(c,vec3(1.),rim*.6); gl_FragColor=vec4(q,a*k*(.55+.45*rim)*smoothstep(0.,.05,u.x)); #include <colorspace_fragment>
      }`.replace(' #include', '\n#include') });
    this.aimLine = new THREE.Mesh(g, mat); this.aimLine.frustumCulled = false; this.aimLine.renderOrder = 6; this.aimLine.visible = false; this.scene.add(this.aimLine);
    const disc = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { c: this.aimU.c, t: this.aimU.t }, vertexShader: 'varying vec2 u; void main(){u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u; uniform vec3 c; uniform float t; void main(){ float r=length(u); float a=smoothstep(1.,.96,r)*(smoothstep(.80,.88,r)*.95+.20)+smoothstep(.12,.08,r); gl_FragColor=vec4(mix(c,vec3(1.),smoothstep(.8,.9,r)*.5),a);\n#include <colorspace_fragment>\n}' });
    this.aimSpot = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), disc); this.aimSpot.renderOrder = 6; this.aimSpot.visible = false; this.scene.add(this.aimSpot);
    this.halo = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.0, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.95, depthTest: false })); this.halo.renderOrder = 6; this.halo.visible = false; this.scene.add(this.halo);
  }
  /** a: { from:[x,y], to:[x,y], z0, z1, curve, loft, sure 0..1, spread, kind, mate } or null */
  aim(a) {
    const L = this.aimLine; L.visible = !!a; this.aimSpot.visible = !!a && a.kind !== 'shot'; this.halo.visible = !!a?.mate; if (!a) return;
    const [x0, y0] = a.from, [x1, y1] = a.to, dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1, nx = dy / len, ny = -dx / len, P = L.geometry.attributes.position, up = this.cam.position, p = new V3(), q = new V3(), s = new V3(), v = new V3();
    const apex = a.loft ? 1.6 + len * 0.13 : a.kind === 'shot' ? 0.6 : 0;
    const at = (t, o) => { const c = 4 * t * (1 - t); return o.set(x0 + dx * t + nx * a.curve * c, 0.06 + apex * c + lerp(0, a.z1 || 0, t), -(y0 + dy * t + ny * a.curve * c)); };
    for (let i = 0; i < this.aimN; i++) { const t = i / (this.aimN - 1); at(t, p); at(Math.min(1, t + 0.02), q); if (t >= 0.99) { at(t - 0.02, s); q.copy(p).add(p).sub(s); } v.copy(q).sub(p); s.copy(up).sub(p).cross(v).normalize(); const w = 0.0062 * p.distanceTo(up) * (0.6 + 0.4 * t); P.setXYZ(i * 2, p.x + s.x * w, p.y + s.y * w, p.z + s.z * w); P.setXYZ(i * 2 + 1, p.x - s.x * w, p.y - s.y * w, p.z - s.z * w); }
    P.needsUpdate = true; this.aimU.len.value = len; const sure = a.sure ?? 1; this.aimU.dash.value = sure > 0.72 ? 0 : sure > 0.45 ? 1 : 2; this.aimU.c.value.set(a.kind === 'carry' ? '#bfe9ff' : sure > 0.72 ? '#8ff0b4' : sure > 0.45 ? '#ffd86b' : '#ff8d7a');
    const R = clamp(a.spread ?? 0.8, 0.5, 5); this.aimSpot.position.set(x1, 0.05, -y1); this.aimSpot.scale.set(R, 1, R); if (a.mate) { const m = this.men.get(a.mate); if (m) this.halo.position.set(m.root.position.x, 0.05, m.root.position.z); }
  }
  // ------------------------------------------------------------ the lens: an enlarged goal seen through drawn glass
  #lens() {
    this.lensRT = new THREE.WebGLRenderTarget(640, 400, { samples: 2 }); this.lensRT.texture.colorSpace = THREE.NoColorSpace; this.lensCam = new THREE.PerspectiveCamera(20, 1.6, 0.5, 700); this.lensOn = 0;
    this.lensU = { m: { value: this.lensRT.texture }, k: { value: 0 }, asp: { value: 1.6 }, aim: { value: new THREE.Vector2() }, rad: { value: 0.1 }, e: { value: 1 } };
    this.lensScene = new THREE.Scene(); this.lensO = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.lensMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthTest: false, uniforms: this.lensU, vertexShader: 'varying vec2 u; void main(){u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 u; uniform sampler2D m; uniform float k,asp,rad; uniform vec2 aim; float rr(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
        void main(){ vec2 p=(u-.5)*vec2(asp,1.); float d=rr(p,vec2(asp*.5-.01,.49),.20); if(d>0.) discard; float edge=smoothstep(-.10,0.,d); vec2 n=normalize(p*vec2(.7,1.)+1e-4);
          vec2 s=u-n*edge*edge*.10/vec2(asp,1.); vec3 c=vec3(texture2D(m,s-n*.004*edge).r,texture2D(m,s).g,texture2D(m,s+n*.004*edge).b); c=mix(c,vec3(1.),.05+edge*.10);
          float w=length((u-aim)*vec2(asp,1.)); float ring=smoothstep(.007,.0,abs(w-rad))+smoothstep(.016,.010,w)+smoothstep(rad,rad-.01,w)*.20; c=mix(c,vec3(1.,.95,.55),clamp(ring,0.,1.));
          float hi=smoothstep(-.022,-.004,d)*(.35+.65*smoothstep(-.6,.9,n.y)); c+=hi*.75; gl_FragColor=vec4(c,k*smoothstep(0.,-.006,d));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }` })); this.lensScene.add(this.lensMesh);
  }
  lens(o) { this.lensWant = o; } // { x, z, r } aim in metres on the goal plane, or null
  #drawLens(dt) {
    const o = this.lensWant; this.lensOn += ((o ? 1 : 0) - this.lensOn) * Math.min(1, dt * 14); if (this.lensOn < 0.02) return; if (o) this.lensLast = o; const a = this.lensLast; if (!a) return;
    const c = this.lensCam; c.position.set(this.cam.position.x * 0.35, 3.4, -52.5 + 23); c.lookAt(0, 1.3, -52.5); c.updateMatrixWorld(); const v = this._lv ??= new V3(); v.set(a.x, a.z, -52.5).project(c); this.lensU.aim.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5); const x0 = v.x; v.set(a.x + a.r, a.z, -52.5).project(c); this.lensU.rad.value = clamp(Math.abs(v.x - x0) * 0.5 * 1.6, 0.03, 0.42);
    const hid = [this.aimLine, this.aimSpot, this.halo, this.rings, this.mark].map((m) => [m, m?.visible]); for (const [m] of hid) if (m) m.visible = false; const tm = this.r.toneMapping;
    this.r.toneMapping = THREE.NoToneMapping; this.r.shadowMap.autoUpdate = false; this.r.setRenderTarget(this.lensRT); this.r.clear(); this.r.render(this.scene, c); this.r.setRenderTarget(null); this.r.shadowMap.autoUpdate = true; this.r.toneMapping = tm; for (const [m, w] of hid) if (m) m.visible = w;
    const W = Math.min(this.w - 28, 380), H = W / 1.6, asp = this.w / this.h; this.lensO.left = -this.w / 2; this.lensO.right = this.w / 2; this.lensO.top = this.h / 2; this.lensO.bottom = -this.h / 2; this.lensO.updateProjectionMatrix();
    const g = 0.86 + 0.14 * this.lensOn; this.lensMesh.scale.set(W * g, H * g, 1); this.lensMesh.position.set(0, this.h / 2 - 96 - H / 2 - (this.safeTop || 0), 0); this.lensRect = { w: W, h: H }; this.lensU.k.value = this.lensOn; this.r.autoClear = false; this.r.render(this.lensScene, this.lensO); this.r.autoClear = true;
  }

  // ------------------------------------------------------------ camera
  camera(mode, o = {}) { if (mode !== this.mode || o.cut) { this.mode = mode; this.modeT = 0; if (o.cut) this.cut = true; } this.opt = { ...o }; }
  /** How much to look along the cross, and in which direction. It holds still while a finger is drawing, so the aim does not slide under it. */
  #cross(b, y, to, near, held) {
    const c = this._cross ??= { e: 0, ux: 0, uy: 1 }; if (held && c.held && !this.cut) return c; const w = clamp((Math.abs(b.x) - 13) / 11, 0, 1) * near, l = Math.hypot(b.x, y - to) || 1;
    c.held = held; c.e = w * w * (3 - 2 * w); c.ux = -b.x / l; c.uy = (to - y) / l; return c;
  }
  #camera(dt, F) {
    this.modeT = (this.modeT || 0) + dt; const o = this.opt || {}, b = this.lastBall, P = this._cp ??= new V3(), L = this._cl ??= new V3(); let fov = 56, k = 3.2; const tall = clamp(1.25 - this.w / this.h, 0, 0.8) / 0.8, T = this.t;
    if (this.mode === 'attack') { // behind the play, high enough to read lanes, always with the goal in view
      // The ball stays low in the middle, under the thumb; the goal stays at the top.
      const lift = o.lift || 0, y = -b.z, far = clamp(52.5 - y, 0, 62), a = clamp(Math.atan2(-b.x, Math.max(4, 52.5 - y)), -1.12, 1.12) * lerp(0.75, 0.94, tall), sx = Math.sin(a), sz = -Math.cos(a);
      const back = lerp(12, 10.5, tall) + lift * 6 + clamp(far - 26, 0, 30) * 0.10, h = lerp(9.5, 13.5, tall) + lift * 7 + clamp(far - 24, 0, 40) * 0.08, ahead = clamp(far * lerp(0.46, 0.36, tall), 5, 17) + lift * 2;
      P.set(b.x - sx * back, h, b.z - sz * back); L.set(b.x + sx * ahead, 0, b.z + sz * ahead); fov = lerp(46, 62, tall); k = 3.4;
      // Near the goal line and wide, looking at the goal would hide the box: look along the cross instead.
      const c = this.#cross(b, y, 44, clamp((20 - far) / 12, 0, 1), lift > 0); if (c.e > 0) { const { e, ux, uy } = c, q = this._q ??= new V3(), B = 12 + lift * 5, A = 10.5 + lift * 2; P.lerp(q.set(b.x - ux * B, 14 + lift * 5, -(y - uy * B)), e); L.lerp(q.set(b.x + ux * A, 0, -(y + uy * A)), e); }
    } else if (this.mode === 'defend' && tall > 0.35) { // the mirror of the attack view: they come down the screen towards our goal
      const q = this._q ??= new V3(); q.copy(b); if (o.with) { q.x = lerp(b.x, clamp(o.with.x, b.x - 14, b.x + 14), 0.5); } const y = -b.z, far = clamp(52.5 - y, 0, 62), a = clamp(Math.atan2(-q.x, Math.max(6, 52.5 - y)), -1.0, 1.0) * 0.85, sx = Math.sin(a), sz = -Math.cos(a), D = Math.min(19, far + 10) + (o.lift || 0) * 5;
      P.set(q.x + sx * D, 13.5 + (o.lift || 0) * 5, b.z + sz * D); L.set(q.x + sx * 5.5, 0, b.z + sz * 5.5); fov = 60; k = 3.2;
      // From the wing or the corner flag the danger is in the box: look along the cross, with the ball at the top and our goal area below.
      const c = this.#cross(b, y, 45, clamp((24 - far) / 13, 0, 1), o.lift > 0); if (c.e > 0) { const { e, ux, uy } = c, C = 13 + (o.lift || 0) * 4; P.lerp(q.set(ux * C, 16.5 + (o.lift || 0) * 4, -(45 + uy * C)), e); L.lerp(q.set(b.x * 0.34, 0, -(45 + (y - 45) * 0.34)), e); }
    } else if (this.mode === 'defend') { // behind our goal, the attack comes towards us
      const y = -b.z, dist = 52.5 - y, lift = o.lift || 0; P.set(b.x * 0.78, lerp(10, 13.5, tall) + clamp(dist, 0, 50) * 0.17 + lift * 6, Math.min(-52.5 - 9, b.z - 26) - lift * 3); if (P.z > -61.5) P.z = -61.5; if (dist > 34) P.z = b.z - 40; L.set(b.x * 0.8, 0, b.z + lerp(-7, -3, tall) + 3); fov = lerp(46, 62, tall); k = 3;
    } else if (this.mode === 'save') { P.set((o.x || 0) * 0.15, 3.6, -52.5 - 13.6); L.set(b.x * 0.10, lerp(1.2, 3.3, tall), -46); fov = lerp(34, 58, tall); k = 7;
    } else if (this.mode === 'celebrate') { const m = this.men.get(o.id)?.root.position || b, a = this.modeT * 0.35 + (o.a || 0.6); P.set(m.x + Math.sin(a) * 5.6, 1.7 + this.modeT * 0.16, m.z + Math.cos(a) * 5.6); L.set(m.x, lerp(1.25, 1.85, tall), m.z); fov = lerp(38, 48, tall); k = 5;
    } else if (this.mode === 'replay') { const v = o.v || 0, m = b; if (v === 0) { P.set(Math.sign(o.x || 1) * -15, 3.4, -40); L.set(m.x, 0.9, m.z); fov = 36; } else if (v === 1) { P.set(m.x * 0.5 + 1, 1.6, -52.5 - 6.5); L.set(m.x, 1.2, m.z); fov = 50; } else { P.set(m.x + 7, 8, m.z + 14); L.set(m.x * 0.6, 0.4, Math.max(-50, m.z - 7)); fov = 46; } k = 6;
    } else if (this.mode === 'wide' && tall > 0.5) { const a = Math.sin(T * 0.07) * 5; P.set(b.x * 0.5 + a, 27, b.z * 0.72 + 30); L.set(b.x * 0.62, 0, b.z * 0.72 - 5); fov = 58; k = 1.5;
    } else if (this.mode === 'wide') { const a = 0.5 + Math.sin(T * 0.045) * 0.42; P.set(Math.sin(a) * 62, lerp(27, 34, tall), Math.cos(a) * 58 + b.z * 0.25); L.set(b.x * 0.35, 0, b.z * 0.5 - 9); fov = lerp(40, 54, tall); k = 1.4;
    } else if (this.mode === 'intro') { const a = clamp(this.modeT / 7, 0, 1), e = a * a * (3 - 2 * a); P.set(lerp(38, 5, e), lerp(30, 9, e), lerp(30, 14, e)); L.set(0, lerp(12, 5, e), lerp(-62, -50, e)); fov = lerp(44, 58, tall); k = 30;
    } else if (this.mode === 'lineup') { const s = o.s || 0; P.set(Math.sin(T * 0.12) * 1.2 + s, 1.55, 6.6); L.set(s * 0.8, 1.02, 0); fov = lerp(34, 46, tall); k = 4;
    } else if (this.mode === 'free') { P.set(...o.p); L.set(...o.l); fov = o.f || 45; k = o.k || 8; }
    // Seen from behind the goal, the stand we would be looking through is cut away.
    this.ground.clip.constant = this.mode === 'save' || (this.mode === 'defend' && P.z < -56) ? 56.6 : 1e4;
    const s = this.cut ? 1 : 1 - Math.exp(-dt * k * (this.calm ? 0.8 : 1)); this.cut = false; this.pos.lerp(P, s); this.look.lerp(L, s); this.fov += (fov - this.fov) * s; const c = this.cam; c.position.copy(this.pos);
    if (this.shake > 0.002 && !this.calm) { c.position.x += Math.sin(T * 61) * this.shake * 0.16; c.position.y += Math.sin(T * 47 + 1) * this.shake * 0.12; this.shake *= Math.exp(-dt * 6); }
    c.lookAt(this.look); if (Math.abs(c.fov - this.fov) > 0.01) { c.fov = this.fov; c.updateProjectionMatrix(); } c.updateMatrixWorld();
    const f = this.look; const close = this.mode === 'celebrate' || this.mode === 'replay' || this.mode === 'lineup' || this.mode === 'save'; this.ground.aim(lerp(this.pos.x, f.x, close ? 0.9 : 0.8), lerp(this.pos.z, f.z, close ? 0.9 : 0.8), close ? 12 : this.mode === 'wide' ? 46 : 27);
  }
  ray(px, py) { const r = this._ray ??= new THREE.Raycaster(); r.setFromCamera({ x: (px / this.w) * 2 - 1, y: -(py / this.h) * 2 + 1 }, this.cam); return r.ray; }
  /** Screen point to engine metres on the grass. */
  toPitch(px, py) { const r = this.ray(px, py), d = r.direction; if (d.y > -0.004) return { x: r.origin.x + d.x * 200, y: 90, far: true }; const t = -r.origin.y / d.y; return { x: r.origin.x + d.x * t, y: -(r.origin.z + d.z * t) }; }
  toGoal(px, py) { const r = this.ray(px, py), t = (-52.5 - r.origin.z) / r.direction.z; return { x: r.origin.x + r.direction.x * t, z: r.origin.y + r.direction.y * t }; }
  toScreen(x, z, y) { const v = this._sv ??= new V3(); v.set(x, z, -y).project(this.cam); return { x: (v.x * 0.5 + 0.5) * this.w, y: (0.5 - v.y * 0.5) * this.h, on: v.z < 1 }; }

  render(dt, F, real = dt) {
    this.t += dt; this.aimU.t.value += dt; this.ground.update(dt, this.cam); this.#camera(dt, F); this.ground.sky.position.copy(this.cam.position); this.r.info.reset(); this.r.render(this.scene, this.cam); this.#drawLens(dt); this.#watch(real);
  }
  // Resolution gives way before smoothness does.
  #watch(dt) { if (this.locked || document.hidden) return; this.avg = (this.avg ?? 0.0167) * 0.97 + Math.min(dt, 0.1) * 0.03; this.since = (this.since || 0) + dt; if (this.since < 2.5) return; if (this.avg > 0.0222 && this.quality > 0.55) { this.quality = Math.max(0.55, this.quality - 0.15); this.since = 0; this.resize(); } }
  weather(id) { this.ground.weather(id); setRim(this.ground.w.rim); }
}
