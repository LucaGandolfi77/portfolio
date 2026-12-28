// Everything that is seen. It reads the night and never changes it, except to say what is in view.
import * as THREE from '../../vendor/three.js';
import { makeShared } from './shade.js';
import { loadModel, lightmap, fetchBin } from './models.js';
import { createPuppets } from './puppets.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), mix = (a, b, k) => a + (b - a) * k, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const FILE = { home: 'home', landing: 'stairs', floor2: 'stairs', floor4: 'stairs', street: 'street' };
const ALIAS = { landing: { doorA: 'home3a', door3b: 'door3b', light: 'light', lift: 'lift', up: 'up', down: 'down' }, floor2: { doorA: 'door2a', light: 'light', notice: 'notice2', up: 'up', down: 'down' }, floor4: { doorA: 'door4a', light: 'light', notice: 'notice4', down: 'down' } };
const LAMPS = { home: [[.75, 1.8, .3], [-.4, 1.7, -2.6], [1.7, 1.1, -1.9]], stairs: [[-2.25, 2.7, 1.35], [-3.4, 1.9, -1], [-4, 3.1, 8]], street: [[2.05, 4.45, 3.15], [0, 2.45, .6], [1.3, 11, .8]] };
const MOVED = { picture: o => { o.rotation.z = .3; }, coat: o => { o.position.x += .3; o.rotation.y += 2.4; }, rug: o => { o.position.x += .35; o.rotation.y += .7; }, lampshade: o => { o.rotation.z = .42; o.position.y -= .03; }, book: o => { o.position.set(-1.55, .02, -.35); o.rotation.y += 1.2; }, mug: o => { o.position.x -= .3; o.position.z += .38; o.rotation.y += 2.5; } };

export async function createStage(canvas, opts = {}) {
  THREE.ColorManagement.enabled = false;
  const R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); R.outputColorSpace = THREE.LinearSRGBColorSpace; R.setClearColor(0x05060c);
  const cam = new THREE.PerspectiveCamera(70, 1, .03, 70), u = makeShared(), lms = {}, places = {}, G = u.uG.value, tg = [V(), V(), V()], ta = V(.02, .024, .05);
  let W = 1, Hh = 1, place = null, loc = 'home', night = null, quality = 0, frames = 0, spent = 0, clock = 0, ppl = null, shift = 0, shiftTo = 0, fear = 0, peep = null, inside = false, beam = 0, fridge = 0, actor = null, doorTo = 0, pend = null, driftSeen = null, glideT = 0, calm = !!opts.calm, idle = false, headT = 0;
  const S = { pos: V(-.35, 1.55, .25), to: V(-.35, 1.55, .25), yaw: 0, pitch: 0, ty: 0, tp: 0, focus: null, hold: 0 }, tmp = V(), tmp2 = V();
  const dprs = [2, 1.6, 1.25, 1, .8];

  async function get(file) {
    if (places[file]) return places[file];
    return places[file] = (async () => {
      const [m, lm] = await Promise.all([loadModel(`./assets/${file}.bin`, u), lightmap(`./assets/${file}.webp`)]), sc = new THREE.Scene(); sc.add(m.root); lms[file] = lm;
      const p = { file, sc, m, n: m.nodes, spots: Object.fromEntries(m.spots.map(s => [s.id, s])), home: V(...m.head.home) };
      if (file === 'home') dressHome(p); if (file === 'street') { sc.add(p.rain = rain(520, 8)); dressStreet(p); p.n.moped.visible = p.n.backpack.visible = false; p.n.moped.position.set(1.95, 0, 3.1); p.n.moped.rotation.y = 1.9; } if (file === 'stairs') { p.n.bagmat.visible = false; }
      return places[file] = p;
    })();
  }
  // ---- small moving things
  function rain(n, r) {
    const a = new Float32Array(n * 6), g = new THREE.BufferGeometry(); for (let i = 0; i < n; i++) { const x = Math.random(), y = Math.random(), z = Math.random(); a.set([x, y, z, x, y, z], i * 6); }
    const e = new Float32Array(n * 2).map((_, i) => i % 2); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 1));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: u.uTime, uR: { value: r }, uC: { value: V() } }, vertexShader: 'attribute float e; uniform float uTime,uR; uniform vec3 uC; varying float vA; void main(){ vec3 p=position; p.y=fract(p.y-uTime*(1.1+.4*p.x)); vec3 w=(p-.5)*vec3(uR*2.,9.,uR*2.); w.xz+=uC.xz; w.y+=4.; w.y+=e*.34; w.x+=e*.03; vA=(1.-e)*.72*smoothstep(uR,uR*.3,length(w.xz-uC.xz))*step(.9,w.z+.1); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }', fragmentShader: 'varying float vA; void main(){ gl_FragColor=vec4(.72,.76,.95,vA); }' });
    const l = new THREE.LineSegments(g, m); l.frustumCulled = false; return l;
  }
  function dressHome(p) {
    p.view = new THREE.Mesh(new THREE.PlaneGeometry(9, 6), new THREE.ShaderMaterial({ uniforms: { uTime: u.uTime, uBeam: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 v; uniform float uTime,uBeam; float h(vec2 p){p=fract(p*vec2(123.3,456.2));p+=dot(p,p+45.3);return fract(p.x*p.y);} void main(){ vec2 p=v*vec2(9.,6.); vec3 c=mix(vec3(.075,.07,.11),vec3(.03,.035,.075),v.y); float roof=4.3+.25*step(4.,p.x); if(p.y<roof){ c=vec3(.085,.062,.07)*(1.2-.12*p.y); vec2 g=vec2(p.x/1.15,p.y/1.3),f=fract(g),i=floor(g); float w=step(.3,f.x)*step(f.x,.7)*step(.22,f.y)*step(f.y,.78); float on=step(.86,h(i+3.)); vec3 wc=mix(vec3(.03,.035,.055),vec3(.95,.62,.3)*(.65+.35*f.y),on); wc*=1.-.7*step(abs(f.x-.5),.012); c=mix(c,wc,w);} vec2 l=p-vec2(6.1,1.35); c+=vec3(1.,.62,.28)*(.05/(.05+dot(l,l))); float s=(uBeam-.5)*14.+4.5; c+=vec3(.9,.85,.7)*exp(-pow(p.x-s,2.)*1.6)*step(.001,uBeam)*.55; vec2 q=vec2(p.x*26.+p.y*1.2,p.y*1.3+uTime*7.); float r=step(.93,h(floor(vec2(q.x,q.y+h(vec2(floor(q.x),1.))*9.)))); c+=vec3(.09,.1,.14)*r; gl_FragColor=vec4(c,1.); }` }));
    p.view.position.set(-.4, 1.9, -4.6); p.sc.add(p.view);
    const c = p.fogC = document.createElement('canvas'); c.width = 256; c.height = 236; p.fogT = new THREE.CanvasTexture(c); p.fog = new THREE.Mesh(new THREE.PlaneGeometry(1.44, 1.3), new THREE.MeshBasicMaterial({ map: p.fogT, transparent: true, depthWrite: false })); p.fog.position.set(-.4, 1.625, -2.42); p.sc.add(p.fog); p.fogV = -1;
    const w = document.createElement('canvas'); w.width = 64; w.height = 128; const x = w.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#5b523f'); gr.addColorStop(.52, '#7d7257'); gr.addColorStop(.53, '#22382a'); gr.addColorStop(1, '#16241b'); x.fillStyle = gr; x.fillRect(0, 0, 64, 128);
    p.hall = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(w) })); p.hall.position.set(-1.1, 1.5, 3.9); p.hall.rotation.y = Math.PI; p.sc.add(p.hall); const fl = p.hallFloor = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.5), new THREE.MeshBasicMaterial({ color: '#4a4234' })); fl.rotation.x = -Math.PI / 2; fl.position.set(-1.1, 0, 3.2); p.sc.add(fl);
    const s = document.createElement('canvas'); s.width = s.height = 64; const y = s.getContext('2d'), rg = y.createRadialGradient(32, 32, 2, 32, 32, 31); rg.addColorStop(0, 'rgba(255,240,220,.5)'); rg.addColorStop(1, 'rgba(255,240,220,0)'); y.fillStyle = rg; y.fillRect(0, 0, 64, 64); const st = new THREE.CanvasTexture(s);
    p.steam = Array.from({ length: 7 }, (_, i) => { const k = new THREE.Sprite(new THREE.SpriteMaterial({ map: st, transparent: true, depthWrite: false, opacity: 0 })); k.userData.o = i / 7; p.sc.add(k); return k; });
    p.n.phone3d.visible = false; p.n.pasta.visible = false;
  }
  // the far side of the street: two more lamps in the wet
  function dressStreet(p) {
    const glow = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), r = x.createRadialGradient(32, 32, 1, 32, 32, 32); r.addColorStop(0, 'rgba(255,214,150,1)'); r.addColorStop(.12, 'rgba(255,180,100,.55)'); r.addColorStop(1, 'rgba(255,150,70,0)'); x.fillStyle = r; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
    for (const [x, y, z, k] of [[-13.5, 4.2, 3, 5], [13.5, 4.2, 3, 5], [2.05, 4.45, 3.15, 2.2]]) { const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .7 })); q.position.set(x, y, z); q.scale.setScalar(k); p.sc.add(q); if (k < 3) p.halo = q; }
  }
  function drawFog(p, v) {
    if (Math.abs(v - p.fogV) < .035 && !(v === 0 && p.fogV)) return; p.fogV = v; const x = p.fogC.getContext('2d'), w = 256, h = 236; x.clearRect(0, 0, w, h); if (v > .02) {
      const g = x.createLinearGradient(0, h, 0, 0); g.addColorStop(0, `rgba(168,176,200,${.62 * v})`); g.addColorStop(1, `rgba(150,160,190,${.3 * v})`); x.fillStyle = g; x.fillRect(0, 0, w, h);
      if (v > .82) { x.globalCompositeOperation = 'destination-out'; x.strokeStyle = `rgba(0,0,0,${(v - .82) * 5})`; x.lineCap = x.lineJoin = 'round'; const P = d => x.stroke(new Path2D(d)); x.lineWidth = 5.5; P('M143 62q9-14 18-5t-17 33h20'); P('M176 90v-21M176 74q7-9 11 0v16M187 74q7-9 11 0v16'); P('M207 90v-19M207 60v-1'); P('M217 90v-21M217 75q7-10 13 0v15'); x.globalCompositeOperation = 'source-over'; } }
    p.fogT.needsUpdate = true;
  }
  // ---- places
  async function enter(where, from) {
    loc = where; place = await get(FILE[where]); ppl?.clear(); actor = null; doorTo = 0; u.uLm.value = lms[place.file]; LAMPS[place.file].forEach((l, i) => u.uL.value[i].fromArray(l)); u.uWet.value = where === 'street' ? 1 : 0;
    S.focus = null; fixed = false; S.to.copy(place.home); S.pos.copy(place.home); S.pitch = S.tp = 0; const y0 = { home: from ? Math.PI * .02 : 0, street: 0 }[where] ?? 0; S.yaw = S.ty = y0; if (place.file === 'stairs') { stand(0, S.to); S.pos.copy(S.to); S.pitch = S.tp = -.06; } if (where === 'street') { place.n.moped.visible = place.n.backpack.visible = false; }
    light(1); if (where === 'home') get('stairs').catch(() => {}); return place;
  }
  // On the narrow landing you step back from whatever you look at: towards the lift for the doors, towards the doors for the stairs.
  const STAIRS = { up: [-3.7, 1.35, 2.9], down: [.05, 1.15, 2.9] };
  const stand = (yaw, o = V()) => place.file === 'stairs' ? o.set(-1.8, 1.55, 1.4 + .85 * Math.cos(yaw)) : o.copy(place.home);
  /** Where to stand and how to turn to have a point in the middle of the view. */
  function solve(a, from) { let yaw = S.yaw, pitch = 0, p = from || stand(S.yaw); for (let i = 0; i < (from ? 1 : 5); i++) { const dx = a[0] - p.x, dy = a[1] - p.y, dz = a[2] - p.z; yaw = Math.atan2(-dx, -dz); pitch = clamp(Math.atan2(dy, Math.hypot(dx, dz)), -1.25, 1.35); if (!from) p = stand(yaw); } return { yaw, pitch, p }; }
  const alias = id => { if (peep) return null; const a = ALIAS[loc]; return a ? a[id] : id; };
  /** Spots that exist here, in the names used by the rules. */
  function spots() {
    const l = []; if (!place) return l; for (const s of place.m.spots) { const id = alias(s.id); if (id) l.push({ id, at: place.file === 'stairs' && STAIRS[id] || s.at, st: s.st, r: s.r }); }
    if (place.file === 'home' && night?.drift && driftSeen === night.drift) { const o = place.n[night.drift]; o.getWorldPosition(tmp); const a = night.drift === 'coat' ? [tmp.x, 1.2, tmp.z] : [tmp.x, tmp.y + .05, tmp.z]; l.push({ id: 'drift', at: a, st: [mix(a[0], place.home.x, .55), 1.45, mix(a[2], place.home.z, .55)], r: .3 }); } return l;
  }
  const at = id => id === 'actor' ? (actor ? headOf() : null) : id === 'backpack' ? [.95, .5, 1] : spots().find(s => s.id === id)?.at;
  function headOf() { const c = actor.c, j = c.j?.head; if (!j) return [c.root.position.x, 1, c.root.position.z]; j.getWorldPosition(tmp2); return [tmp2.x, tmp2.y + .02, tmp2.z]; }
  function aim(a, from = S.to) { const v = solve(a, from); S.ty = S.yaw + wrap(v.yaw - S.yaw); S.tp = v.pitch; glideT = .7; }
  let fixed = false;
  /** The arrows go from one thing to the next, so that everything can be reached with one thumb. dir: 1 left, -1 right. */
  function next(dir, cur) {
    if (inside || peep) return; free(); const T = Math.PI * 2, l = spots().map(s => ({ id: s.id, ...solve(s.at) })).sort((a, b) => a.yaw - b.yaw || a.pitch - b.pitch), i = l.findIndex(x => x.id === cur && Math.abs(wrap(x.yaw - S.ty)) < .4), far = x => ((dir * (x.yaw - S.ty)) % T + T) % T;
    const to = i >= 0 ? l[(i + dir + l.length) % l.length] : l.slice().sort((a, b) => far(a) - far(b))[0]; if (!to) return; const d = i >= 0 ? ((dir * (to.yaw - l[i].yaw)) % T + T) % T : far(to);
    if (d > 1.25) { S.ty += dir * .85; S.tp *= .3; } else { S.ty += wrap(to.yaw - S.ty); S.tp = to.pitch; } glideT = .5;
  }
  function focus(id) { const s = spots().find(x => x.id === id); if (!s) return; S.focus = id; S.hold = 2.4; S.to.fromArray(s.st); aim(s.at); }
  function lookAt(id) { const a = at(id); if (!a) return; if (S.focus !== id) { S.focus = null; fixed = false; S.to.copy(solve(a).p); } aim(a); }
  function lookFrom(to, pos) { const a = Array.isArray(to) ? to : at(to); S.focus = null; fixed = true; S.to.fromArray(pos); if (a) aim(a); }
  function free() { fixed = false; if (!S.focus) return; S.focus = null; stand(S.ty, S.to); }
  function project(a) { tmp.set(a[0], a[1], a[2]).applyMatrix4(cam.matrixWorldInverse); const z = tmp.z; tmp.applyMatrix4(cam.projectionMatrix); return { x: (tmp.x * .5 + .5) * W, y: (.5 - tmp.y * .5) * Hh, front: z < -.05, d: -z }; }
  function visible() { const o = []; for (const s of spots()) { const p = project(s.at); if (p.front && p.x > -8 && p.x < W + 8 && p.y > 40 && p.y < Hh - 40) o.push({ id: s.id, x: p.x, y: p.y, r: Math.max(30, s.r * Hh * .62 / p.d), d: p.d }); } return o; }
  function gaze() { const g = new Set(); if (!place || peep) return g; for (const s of spots()) { const p = project(s.at), m = s.r * Hh * .45 / Math.max(.3, p.d); if (p.front && p.x > -m && p.x < W + m && p.y > -m && p.y < Hh + m) g.add(s.id); } return g; }
  /** -1 left … 1 right, and whether it is behind */
  function side(id) { const a = at(id === 'phone' ? null : id); if (!a) return { pan: 0, back: false, angle: 0 }; const y = wrap(Math.atan2(-(a[0] - S.pos.x), -(a[2] - S.pos.z)) - S.yaw); return { pan: clamp(-Math.sin(y), -1, 1), back: Math.abs(y) > 1.9, angle: -y }; }

  // ---- light
  function light(k) {
    if (!place) return; const n = night, f = place.file; let a = [0, 0, 0], b = [0, 0, 0], c = [0, 0, 0], torch = 0; ta.set(.018, .021, .042);
    if (f === 'home') { const on = !n || n.lamp && n.power; a = on ? [1.55, .9, .41] : a; b = on ? [.36, .46, .9] : [.62, .8, 1.5]; if (fridge > 0 && (!n || n.power)) c = [1.5, 1.65, 1.7]; if (n && !on && (n.flags.has('torch') && !n.power || n.phone)) torch = 1; if (actor) torch = .42; if (inside) { a = a.map(x => x * .35); } }
    if (f === 'stairs') { const lit = peep ? peep.kind !== 'dark' && peep.kind !== 'eye' : !n || n.stair > 0, dim = peep?.kind === 'sleepwalk' ? .35 : 1; a = lit ? [1.45 * dim, 1.12 * dim, .62 * dim] : a; b = loc === 'landing' || peep ? [1.5, .92, .42] : [.5, .34, .18]; if (actor) b = [1.9, 1.25, .66]; c = [.22, .27, .5]; if (actor) torch = .4; if (!lit && n && !n.dead && !peep) torch = .7; }
    if (f === 'street') { const shy = gazeLamp ? .42 : 1; a = [2.3 * shy, 1.42 * shy, .66 * shy]; b = [1.25, .84, .42]; c = [.42, .46, .78]; ta.set(.04, .047, .085); if (actor) torch = .62; }
    [a, b, c].forEach((x, i) => { tg[i].fromArray(x); G[i].lerp(tg[i], k); }); u.uA.value.lerp(ta, k); u.uTorch.value = mix(u.uTorch.value, torch, k); u.uF.value.y = mix(1, .74, Math.max(0, (fear - 40) / 60)); u.uF.value.x = f === 'street' ? .0012 : .0004;
  }
  let gazeLamp = false;

  // ---- things in the flat follow the rules' numbers
  function furnish(dt, g) {
    if (place.file !== 'home' || !night) return; const p = place, n = night, N = p.n, e = 1 - Math.exp(-dt * 7);
    const c = N.chair, k = Math.floor(n.proc.chair * 5) / 5; if (!g.has('chair') || n.proc.chair === 0) { const q = n.proc.chair === 0 ? e : 1; c.position.x = mix(c.position.x, mix(.75, .12, k), q); c.position.z = mix(c.position.z, mix(.92, 1.12, k), q); c.rotation.y = mix(c.rotation.y, mix(0, -2.15, k), q); }
    const w = inside ? .1 : n.proc.ward >= 1 ? 1.15 : n.proc.ward * .16, qw = !g.has('wardrobe') || n.proc.ward === 0 || inside ? e : 0; N.wardL.rotation.y = mix(N.wardL.rotation.y, w, qw); N.wardR.rotation.y = mix(N.wardR.rotation.y, -w * .55, qw);
    drawFog(p, n.proc.fog); N.keys.visible = !n.flags.has('keys'); N.phone3d.visible = n.plugged; N.breaker.rotation.x = mix(N.breaker.rotation.x, n.power ? 0 : .9, e);
    N.micro.material.uniforms.uGlow.value = N.plugphone.material.uniforms.uGlow.value = n.power ? 1 : 0; N.lampshade.material.uniforms.uGlow.value = n.power && n.lamp ? .5 : 0;
    N.pasta.visible = n.pot === 'pasta'; const hot = (n.pot === 'water' || n.pot === 'pasta') && n.power ? Math.min(1, n.proc.pot * 1.1) : 0; p.steam.forEach(s => { const t = (clock * .28 + s.userData.o) % 1; s.position.set(2.26 + Math.sin(clock + s.userData.o * 9) * .05 * t, 1.12 + t * .75, -.63); s.scale.setScalar(.14 + t * .42); s.material.opacity = hot * .55 * Math.sin(t * Math.PI); });
    fridge = Math.max(0, fridge - dt); N.fridgedoor.rotation.y = mix(N.fridgedoor.rotation.y, fridge > .3 ? -1.25 : 0, e); N.handset.position.y = mix(N.handset.position.y, S.focus === 'intercom' ? 1.52 : 1.42, e);
    N.doorleaf.rotation.y = mix(N.doorleaf.rotation.y, doorTo, 1 - Math.exp(-dt * 4)); p.hall.visible = p.hallFloor.visible = N.doorleaf.rotation.y > .02; p.view.material.uniforms.uBeam.value = beam; beam = beam > 0 ? Math.max(0, beam - dt * .28) : 0;
    // a thing is only ever moved while nobody looks
    if (n.drift && driftSeen !== n.drift && !peep) { const o = N[n.drift]; o.getWorldPosition(tmp); const q = project([tmp.x, tmp.y, tmp.z]); if (!q.front || q.x < -70 || q.x > W + 70 || q.y < -70 || q.y > Hh + 70 || n.phone) { reset(o); MOVED[n.drift](o); driftSeen = n.drift; } }
    if (!n.drift && driftSeen) { const o = N[driftSeen], h = o.userData.home; o.position.lerp(h.p, e); o.quaternion.slerp(h.q, e); if (o.position.distanceTo(h.p) < .004) { reset(o); driftSeen = null; } }
    if (n.flags.has('cat_in') && ppl && !ppl.cast.cat.root.parent) { reset(c); c.position.set(.75, 0, .92); ppl.place('cat', c, [0, .47, 0], -2.3); }
  }
  const reset = o => { o.position.copy(o.userData.home.p); o.quaternion.copy(o.userData.home.q); };

  // ---- people
  const DOOR = { ines: ['ines', [-.98, 0, -.42], 0, 'peek', 'leafA', .62], palmieri: ['palmieri', [-1.0, 0, -.36], 0, 'talk', 'leafA', 1.5], gennaro: ['gennaro', [-3.32, 0, -.34], 0, 'stand', 'leafB', 1.5] };
  let bag = null;
  async function people() { return ppl ||= createPuppets(await loadModel('./assets/people.bin', u)); }
  async function npc(id) {
    if (!id) { if (actor?.c) ppl.drop(actor.id); actor = null; doorTo = 0; if (loc === 'street') { place.n.moped.visible = false; } bag?.removeFromParent(); return; }
    if (id === 'bag') { place.n.backpack.visible = true; actor = null; return; } await people(); const who = id === 'helmet' ? 'rider' : id; if (actor) ppl.drop(actor.id); let c;
    if (loc === 'home') { c = ppl.place(who, place.sc, [-1.02, 0, 2.86], Math.PI, who === 'gennaro' ? 'stand' : 'give'); doorTo = 1.45; }
    else if (loc === 'street') { if (who === 'gennaro') c = ppl.place(who, place.sc, [-.62, .16, .72], .12, 'sit'); else { place.n.moped.visible = who !== 'ines'; const p = [.75, 0, 3.1]; c = ppl.place(who, place.sc, p, Math.atan2(S.to.x - p[0], S.to.z - p[2]), who === 'dalia' ? 'talk' : 'stand'); } }
    else { const d = DOOR[who] || ['', [-1.6, 0, 1], 0, 'give']; let [, p, ry, how, leaf, open] = d; if (!DOOR[who] || who === 'gennaro' && loc !== 'landing') { p = [-1.7, 0, .5]; ry = .3; } else actorLeaf = [leaf, open]; c = ppl.place(who, place.sc, p, ry, how); }
    actor = { id: who, c }; return c;
  }
  let actorLeaf = null;
  async function carry() { const p = await get('stairs'); bag ||= p.n.bagmat.clone(); bag.visible = true; bag.position.set(0, .12, .36); bag.rotation.set(0, 0, 0); actor?.c.j.torso.add(bag); }

  // ---- the peephole
  async function look(kind) {
    ppl?.clear(); if (!kind) { const b = places.stairs; if (b?.n) { b.n.bagmat.visible = false; b.n.leafA.visible = true; b.n.leafB.rotation.y = 0; } peep = null; await enter(loc, 1).then(() => { S.yaw = S.ty = Math.PI; }); return; }
    const p = await get('stairs'); if (kind === 'palmieri' || kind === 'sleepwalk') await people(); peep = { kind, t: 0 }; place = p; u.uLm.value = lms.stairs; LAMPS.stairs.forEach((l, i) => u.uL.value[i].fromArray(l)); p.n.leafA.visible = false; p.n.bagmat.visible = kind === 'bag'; p.n.leafB.rotation.y = 0;
    if (kind === 'palmieri') peep.c = ppl.place('palmieri', p.sc, [-2.3, 0, 1.6], -2.6 + Math.PI, 'tiptoe'); if (kind === 'sleepwalk') peep.c = ppl.place('palmieri', p.sc, [-1.2, 0, 2.1], -1.45, 'sleep'); light(1);
  }
  function peepFrame(dt) {
    peep.t += dt; const k = peep.kind, c = peep.c; if (c) { const f = Math.floor(peep.t * 12) / 12; if (k === 'palmieri') { c.root.position.set(-2.1 - f * .32, 0, 1.75 + Math.min(1.6, f * .3)); c.root.rotation.y = -.78; } else { c.root.position.x = -1.0 - Math.min(2.4, f * .34); c.root.rotation.y = -Math.PI / 2 + .2; } c.root.visible = peep.t < 9; }
    if (k === 'ajar') places.stairs.n.leafB.rotation.y = peep.t < 2.2 ? .26 : 0;
    const to = k === 'bag' ? [-1.12, .12, .62] : k === 'ajar' ? [-3.3, 1.2, .1] : [-1.95, 1.1, 2.6]; cam.position.set(-1.1, 1.55, k === 'ajar' ? .62 : k === 'bag' ? .12 : .1); cam.lookAt(...to); const hf = Math.tan((k === 'ajar' ? 34 : 46) * Math.PI / 180); cam.fov = 2 * Math.atan(hf / Math.min(1, cam.aspect)) * 180 / Math.PI; cam.clearViewOffset(); cam.updateProjectionMatrix();
  }

  // ---- frame
  function resize() { const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight; W = w; Hh = h; R.setPixelRatio(Math.min(devicePixelRatio || 1, dprs[quality])); R.setSize(w, h, false); cam.aspect = w / h; }
  function frame(dt) {
    clock += dt; u.uTime.value = clock; u.uF.value.z = calm ? 0 : Math.floor(clock * 12) % 61; if (!place) return; let g = new Set(); fear = mix(fear, night?.fear ?? 6, Math.min(1, dt * 2)); shift = mix(shift, shiftTo, calm ? 1 : 1 - Math.exp(-dt * 8));
    if (peep) { peepFrame(dt); }
    else {
      if (idle) { headT += dt; S.ty = Math.sin(headT * .09) * .55 - .25; S.tp = -.05 + Math.sin(headT * .13) * .05; }
      if (place.file === 'stairs' && !S.focus && !fixed) stand(S.ty, S.to); if (S.focus && !shiftTo && (S.hold -= dt) < 0) free();
      const e = calm ? 1 : 1 - Math.exp(-dt * (glideT > 0 ? 6.5 : idle ? 2 : 22)); glideT -= dt; if (inside && loc === 'home') { S.pos.set(-2.42, 1.5, .95); S.yaw = S.ty = -Math.PI / 2 + Math.sin(clock * .5) * .03; S.pitch = S.tp = -.02; } else S.pos.lerp(S.to, calm ? 1 : 1 - Math.exp(-dt * 5.5));
      S.yaw = mix(S.yaw, S.ty, e); S.pitch = mix(S.pitch, S.tp, e); const br = calm ? 0 : Math.sin(clock * (1.3 + fear * .02)) * (.004 + fear * .00009);
      cam.position.copy(S.pos); cam.position.y += br; cam.rotation.set(S.pitch, S.yaw, 0, 'YXZ'); const a = cam.aspect; cam.fov = (a < .7 ? 74 : a < 1.1 ? 66 : 56) - (calm ? 0 : Math.max(0, fear - 50) * .1); if (inside) cam.fov = 60; if (shift > .002) cam.setViewOffset(W, Hh, 0, shift * Hh, W, Hh); else cam.clearViewOffset(); cam.updateProjectionMatrix();
    }
    cam.updateMatrixWorld(); cam.getWorldDirection(u.uFwd.value); g = gaze(); gazeLamp = g.has('lamp');
    furnish(dt, g); if (place.file === 'stairs' && !peep) { const e = 1 - Math.exp(-dt * 4); for (const l of ['leafA', 'leafB']) place.n[l].rotation.y = mix(place.n[l].rotation.y, actor && actorLeaf?.[0] === l ? actorLeaf[1] : l === 'leafB' && loc === 'landing' && night?.proc.ajar >= 1 ? .22 : 0, e); }
    if (loc === 'street' && place.rain) { place.halo.material.opacity = gazeLamp ? .28 : .7; place.rain.material.uniforms.uC.value.copy(S.pos); const N = place.n; if (actor?.id === 'dalia') { } N.binlid.rotation.x = mix(N.binlid.rotation.x, S.focus === 'bins' || night?.menu?.id === 'bins' ? -.8 : 0, 1 - Math.exp(-dt * 3)); }
    ppl?.step(dt, cam.position); light(1 - Math.exp(-dt * 9)); R.render(place.sc, cam); return g;
  }
  function pace(ms) { spent += ms; if (++frames < 90) return; const m = spent / frames; frames = spent = 0; if (opts.quality === 'auto' && m > 21 && quality < dprs.length - 1) { quality++; resize(); } }
  function setQuality(q) { opts.quality = q; quality = q === 'low' ? 3 : 0; resize(); }
  setQuality(opts.quality || 'auto');
  return {
    enter, frame, resize, pace, setQuality, spots, visible, gaze, focus, lookAt, lookFrom, free, side, npc, look, carry, project, at, R, cam, S,
    cast: () => actor?.c,
    ready: () => fetchBin('./assets/people.bin').then(people), preload: f => get(f),
    set night(n) { night = n; driftSeen = null; fridge = 0; if (places.home?.n) for (const k of ['chair', 'wardL', 'wardR', 'doorleaf', ...Object.keys(MOVED)]) reset(places.home.n[k]); ppl?.clear(); actor = null; doorTo = 0; },
    set idle(v) { idle = v; headT = 0; }, set calm(v) { calm = v; }, set inside(v) { if (inside && !v) { S.to.copy(place.home); S.focus = null; } inside = v; }, get inside() { return inside; }, set shift(v) { shiftTo = v; }, get loc() { return loc; }, get actor() { return actor?.id; },
    openFridge() { fridge = 2.6; }, sweep() { beam = 1; }, door(v) { doorTo = v; }, talk(id, s) { ppl?.talk(id, s); },
    drag(dx, dy) { if (inside || peep) return; free(); glideT = 0; const k = cam.fov * Math.PI / 180 / Hh; S.ty += dx * k * 1.25; S.tp = clamp(S.tp + dy * k * 1.1, -1.1, 1.3); }, next,
    info: () => ({ calls: R.info.render.calls, tris: R.info.render.triangles, tex: R.info.memory.textures, geo: R.info.memory.geometries, dpr: dprs[quality], yaw: S.yaw, loc }),
  };
}
