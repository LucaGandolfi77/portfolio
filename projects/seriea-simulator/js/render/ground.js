// The ground: stadium, pitch, goals with moving nets, sky, weather and crowd.
// Everything static is one mesh; the crowd is one instanced mesh whose people
// move in the vertex shader. Pitch lines are drawn by distance, never blurred.
import * as THREE from 'three';
import { GLTFLoader } from '../../../../games/_vendor/three-addons/GLTFLoader.js';

const col = (c) => new THREE.Color(c);
export const WEATHER = {
  day: { sky: ['#3f8fd6', '#a9d6f0', '#e9f3ee'], sun: '#fff0d2', power: 3.0, hemi: ['#cfe8ff', '#7f9468', 1.55], dir: [46, 62, 26], fog: ['#cfe3ea', 190, 560], lamp: 0, expo: 1.0, wet: 0, rim: 0.3 },
  evening: { sky: ['#1c2c63', '#e07a5f', '#ffc98a'], sun: '#ffd2a6', power: 2.9, hemi: ['#b3bdf0', '#6a6a55', 2.3], dir: [-58, 26, 34], fog: ['#d99a86', 130, 520], lamp: 1, expo: 1.05, wet: 0, rim: 0.55 },
  rain: { sky: ['#5f7183', '#93a3ad', '#b9c3c4'], sun: '#dfe8f0', power: 1.25, hemi: ['#c9d6e0', '#5f6b5c', 1.9], dir: [20, 70, 20], fog: ['#a3b0b6', 70, 330], lamp: 0.85, expo: 0.98, wet: 1, rim: 0.4 },
  fog: { sky: ['#c3c9c9', '#d3d6d1', '#dcdcd4'], sun: '#fff3df', power: 1.2, hemi: ['#e6eaea', '#8b917f', 1.9], dir: [30, 60, 20], fog: ['#cfd3ce', 26, 125], lamp: 0.7, expo: 1.0, wet: 0.3, rim: 0.25 },
};

const PITCH_FRAG = `
uniform vec3 uG1,uG2; uniform float uWet; varying vec2 vP;
float ln(float d){ float a=max(fwidth(d),.012); return 1.-smoothstep(.06,.06+a*1.4,abs(d)); }
float seg(vec2 p,vec2 a,vec2 b){ vec2 q=p-a,r=b-a; float h=clamp(dot(q,r)/dot(r,r),0.,1.); return length(q-r*h); }
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
vec3 pitch(vec2 p){
  float w=fwidth(p.y); float s=smoothstep(.5-w*.2,.5+w*.2,abs(fract(p.y/11.667+.25)-.5)*2.);
  float s2=smoothstep(.45,.55,abs(fract(p.x/11.333+.25)-.5)*2.);
  vec3 g=mix(uG1,uG2,s*.8+s2*.2);
  float fade=(1.-smoothstep(8.,60.,length(vViewPosition)));
  float n=vn(p*.35)*.5+vn(p*1.7)*.3+vn(p*9.)*.2*fade+vn(p*vec2(38.,17.))*.24*fade; g*=.84+n*.30;
  vec2 a=abs(p); float worn=(1.-smoothstep(1.,7.,length(vec2(p.x,a.y-49.5)*vec2(.8,1.5))))*.5+(1.-smoothstep(0.,5.,length(p)))*.16; g=mix(g,vec3(.33,.25,.13),worn*(.4+.6*vn(p*2.3)));
  float L=0.;
  if(a.x<34.1&&a.y<52.6){
    L=max(L,ln(a.x-34.)); L=max(L,ln(a.y-52.5)); L=max(L,ln(p.y)); L=max(L,ln(length(p)-9.15)); L=max(L,1.-smoothstep(.16,.2,length(p)));
    float bx=max(a.x-20.16,36.-a.y); L=max(L,ln(bx)); float sb=max(a.x-9.16,47.-a.y); L=max(L,ln(sb));
    vec2 sp=vec2(p.x,a.y-41.5); L=max(L,.6*(1.-smoothstep(.09,.14,length(sp)))); if(a.y<36.) L=max(L,ln(length(sp)-9.15));
    L=max(L,ln(length(vec2(a.x-34.,a.y-52.5))-1.));
  }
  g=mix(g,vec3(.93,.95,.9),L*(.80+.14*vn(p*6.)));
  return g;
}`;

export class Ground {
  constructor(scene, renderer) { renderer.localClippingEnabled = true; this.clip = new THREE.Plane(new THREE.Vector3(0, 0, 1), 1e4); this.scene = scene; this.r = renderer; this.cache = {}; this.u = { uT: { value: 0 }, uHype: { value: 0.2 }, uA: { value: col('#c33') }, uB: { value: col('#fff') }, uLamp: { value: 0 }, uWet: { value: 0 }, uG1: { value: col('#4d8a3c') }, uG2: { value: col('#5d9c47') }, uWave: { value: -999 } }; this.group = new THREE.Group(); scene.add(this.group); this.#lights(); this.#sky(); }

  #lights() {
    this.sun = new THREE.DirectionalLight('#fff', 3); this.sun.castShadow = true; this.sun.shadow.mapSize.set(1024, 1024); this.sun.shadow.bias = -0.0008; this.sun.shadow.normalBias = 0.03;
    this.hemi = new THREE.HemisphereLight('#fff', '#888', 1.5); this.scene.add(this.sun, this.sun.target, this.hemi);
  }
  /** Shadows only where the camera looks: sharp and cheap. */
  aim(x, z, r = 24) {
    const c = this.sun.shadow.camera; if (c.right !== r) { c.left = c.bottom = -r; c.right = c.top = r; c.near = 20; c.far = 190; c.updateProjectionMatrix(); }
    const step = (r * 2) / 1024 * 4; x = Math.round(x / step) * step; z = Math.round(z / step) * step;
    const d = this.dir || [46, 62, 26], k = 90 / Math.hypot(...d);
    this.sun.target.position.set(x, 0, z); this.sun.position.set(x + d[0] * k, d[1] * k, z + d[2] * k);
  }
  #sky() {
    this.skyU = { a: { value: col('#38f') }, b: { value: col('#acf') }, c: { value: col('#fff') }, s: { value: new THREE.Vector3(0, 1, 0) }, sc: { value: col('#fff') }, cl: { value: 1 }, t: this.u.uT };
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.skyU,
      vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
      fragmentShader: `varying vec3 d; uniform vec3 a,b,c,s,sc; uniform float cl,t;
        float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        void main(){ vec3 q=normalize(d); float y=max(q.y,0.); vec3 k=mix(c,b,smoothstep(0.,.22,y)); k=mix(k,a,smoothstep(.12,.75,y));
          float sd=max(dot(q,normalize(s)),0.); k+=sc*(pow(sd,260.)*1.4+pow(sd,10.)*.16)*cl;
          vec2 p=q.xz/(y+.16)*1.5+t*.004; float f=n(p)*.55+n(p*2.1)*.28+n(p*4.3)*.17; k=mix(k,mix(vec3(1.),sc,.35)*.97,smoothstep(.52,.80,f)*smoothstep(.02,.2,y)*.75*cl);
          k=mix(k,mix(c*.4,vec3(.12,.31,.06),.9),(1.-smoothstep(-.06,-.01,q.y))); gl_FragColor=vec4(k,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 14), m); this.sky.frustumCulled = false; this.sky.renderOrder = -10; this.scene.add(this.sky);
  }
  #pitch() {
    const m = new THREE.MeshLambertMaterial(); const u = this.u;
    m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vP=vec2(position.x,-position.z);');
      s.fragmentShader = s.fragmentShader.replace('#include <lights_lambert_pars_fragment>', `#include <lights_lambert_pars_fragment>\n${PITCH_FRAG}`)
        .replace('#include <color_fragment>', 'diffuseColor.rgb=pitch(vP);')
        .replace('#include <opaque_fragment>', 'float fr=pow(1.-saturate(dot(normalize(vViewPosition),normal)),4.); outgoingLight+=vec3(.62,.7,.76)*fr*uWet*.55;\n#include <opaque_fragment>'); };
    const g = new THREE.PlaneGeometry(82, 138).rotateX(-Math.PI / 2); const p = new THREE.Mesh(g, m); p.receiveShadow = true; return p;
  }
  #stadiumMaterial() {
    const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, flatShading: true }); const u = this.u;
    m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 color; varying vec4 vC;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vC=color;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vC; uniform vec3 uA,uB; uniform float uLamp;')
        .replace('#include <color_fragment>', 'vec3 cc=vC.rgb; float al=vC.a; if(al<.9){ if(al>.62) cc*=uA; else if(al>.4) cc*=uB; } diffuseColor.rgb=cc;')
        .replace('#include <opaque_fragment>', 'if(vC.a<.37) outgoingLight+=mix(vec3(1.,.72,.34),vec3(1.,.95,.8),step(.8,vC.g))*uLamp*(vC.g>.8?2.2:.85);\n#include <opaque_fragment>'); };
    return m;
  }
  async #load(name) { return this.cache[name] ??= new GLTFLoader().loadAsync(new URL(`../../assets/${name}.glb`, import.meta.url).href); }

  async build(name) {
    if (!this.kit) {
      this.kit = true; const g = await this.#load('kit'); const get = (n) => g.scene.getObjectByName(n);
      this.pitch = this.#pitch(); this.scene.add(this.pitch);
      const bm = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ffffff', emissiveIntensity: 0.10 }); const bg = get('ball').geometry; bg.computeVertexNormals();
      this.ball = new THREE.Mesh(bg, bm); this.ball.castShadow = true; this.scene.add(this.ball);
      const fm = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#fff', emissiveIntensity: 0.12, side: THREE.DoubleSide }); const fg = get('goal').geometry; fg.computeVertexNormals();
      this.nets = [];
      for (const s of [1, -1]) {
        const grp = new THREE.Group(); grp.position.z = -52.5 * s; grp.rotation.y = s > 0 ? 0 : Math.PI;
        const f = new THREE.Mesh(fg, fm); f.castShadow = true; const nu = { uHit: { value: new THREE.Vector4(0, 1, -1.5, 0) }, uAge: { value: 9 } };
        const nm = new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, color: '#ffffff' });
        nm.onBeforeCompile = (q) => { Object.assign(q.uniforms, nu, { uT: this.u.uT });
          q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uHit; uniform float uAge,uT; varying vec2 vU;').replace('#include <begin_vertex>', `#include <begin_vertex>
            vU=uv; float free=smoothstep(0.,.5,2.45-position.y+step(position.z,-.1)*.4)*smoothstep(0.,.35,position.y); float dd=distance(position,uHit.xyz);
            float k=exp(-uAge*2.6)*uHit.w; float push=exp(-dd*dd*.55)*k*(cos(max(0.,uAge*13.-dd*1.6))*.5+.62)+sin(dd*5.-uAge*22.)*.05*k; transformed.z-=push*free*1.15; transformed.y+=push*free*.18; transformed.z+=sin(uT*1.3+position.x*1.7+position.y)*.018*free;`);
          q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vU;').replace('#include <color_fragment>', 'vec2 g=abs(fract(vU*6.)-.5); vec2 w=fwidth(vU*6.); float l=max(smoothstep(.5-w.x*1.1-.03,.5,g.x),smoothstep(.5-w.y*1.1-.03,.5,g.y)); float far=clamp(max(w.x,w.y)*1.4,0.,1.); diffuseColor.a=mix(l*.72,.20,far); if(diffuseColor.a<.03) discard;'); };
        const n = new THREE.Mesh(get('net').geometry, nm); n.renderOrder = 3; grp.add(f, n); this.scene.add(grp); this.nets.push(nu);
      }
      this.blob = new THREE.Mesh(new THREE.CircleGeometry(0.2, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#0a1a08', transparent: true, opacity: 0.38, depthWrite: false })); this.blob.position.y = 0.02; this.scene.add(this.blob);
    }
    if (this.name === name) return; this.name = name;
    const g = await this.#load(name); this.group.clear();
    let mesh; g.scene.traverse((o) => { if (o.isMesh) mesh = o; });
    this.mat ??= this.#stadiumMaterial(); this.mat.clippingPlanes = [this.clip];
    const st = new THREE.Mesh(mesh.geometry, this.mat); st.matrixAutoUpdate = false; this.group.add(st);
    this.rows = JSON.parse(mesh.userData.rows);
  }

  /** People: a handful of triangles each, hopping in the shader when it matters. */
  crowd(fill = 0.8, seed = 1, max = 3400) {
    this.people?.geometry.dispose(); if (this.people) this.group.remove(this.people);
    const seats = []; let s = seed * 9301 + 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (const [x0, y0, z0, x1, y1] of this.rows) { const L = Math.hypot(x1 - x0, y1 - y0), n = Math.floor(L / 0.7); for (let i = 0; i < n; i++) if (rnd() < fill) { const t = (i + 0.5 + (rnd() - 0.5) * 0.4) / n; seats.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z0]); } }
    while (seats.length > max) seats.splice(Math.floor(rnd() * seats.length), Math.max(1, Math.floor((seats.length - max) / 50)));
    const g = new THREE.InstancedBufferGeometry(); const V = [], C = [], I = [];
    const box = (x, y, z, w, h, d, c, flat) => { const o = V.length / 3; for (const [a, b, e] of [[-1, 0, 1], [1, 0, 1], [1, 1, 1], [-1, 1, 1], [-1, 0, -1], [1, 0, -1], [1, 1, -1], [-1, 1, -1]]) { V.push(x + a * w / 2, y + b * h, z + e * d / 2); C.push(c); } for (const q of flat ? [[0, 1, 2, 3], [3, 2, 6, 7]].slice(0, flat) : [[0, 1, 2, 3], [1, 5, 6, 2], [4, 0, 3, 7], [3, 2, 6, 7]]) I.push(o + q[0], o + q[1], o + q[2], o + q[0], o + q[2], o + q[3]); };
    box(0, 0.35, 0, 0.42, 0.62, 0.26, 0); box(0, 1.0, 0.02, 0.21, 0.26, 0.22, 1); box(0, 1.2, -0.01, 0.23, 0.09, 0.25, 2, 2); box(-0.27, 0.5, 0.02, 0.1, 0.46, 0.12, 3, 1); box(0.27, 0.5, 0.02, 0.1, 0.46, 0.12, 3, 1);
    g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(C, 1)); g.setIndex(I);
    const P = new Float32Array(seats.length * 4), K = new Float32Array(seats.length * 4); g.instanceCount = seats.length;
    const skins = [0.95, 0.82, 0.66, 0.42, 0.3];
    seats.forEach(([x, y, z], i) => { P.set([x, z, -y, Math.atan2(-x, y)], i * 4); K.set([rnd(), rnd() < 0.62 ? 0 : rnd() < 0.55 ? 1 : 2, skins[Math.floor(rnd() * 5)], rnd()], i * 4); });
    g.setAttribute('iP', new THREE.InstancedBufferAttribute(P, 4)); g.setAttribute('iK', new THREE.InstancedBufferAttribute(K, 4));
    this.pmat ??= (() => { const m = new THREE.MeshLambertMaterial({ flatShading: true }); m.onBeforeCompile = (q) => { Object.assign(q.uniforms, this.u);
      q.vertexShader = q.vertexShader.replace('#include <common>', `#include <common>
        attribute float part; attribute vec4 iP,iK; uniform float uT,uHype,uWave; uniform vec3 uA,uB; varying vec3 vCol;`)
        .replace('#include <begin_vertex>', `vec3 transformed=position; float r=iK.x; float e=clamp(uHype*1.5-r*.75,0.,1.); float h=abs(sin(uT*(5.+r*2.)+r*40.))*e*.34;
          float wv=exp(-pow((iP.x+iP.z*.6-uWave)*.09,2.)); h+=wv*.30; float up=max(e,wv); if(part>2.5){ transformed.y+=up*.62*step(.35,r+up*.5); transformed.x*=1.+up*.25; }
          transformed*=.94+iK.w*.16; transformed.y+=h; transformed.x+=sin(uT*(.8+r)+r*30.)*.03; float c=cos(iP.w),s=sin(iP.w); transformed=vec3(c*transformed.x+s*transformed.z,transformed.y,-s*transformed.x+c*transformed.z)+iP.xyz;
          vec3 shirt=iK.y<.5?uA:iK.y<1.5?uB:mix(vec3(.86,.83,.76),vec3(.25,.33,.45),iK.w); vec3 skin=vec3(1.,.78,.62)*iK.z; vec3 hair=mix(vec3(.10,.07,.05),vec3(.55,.42,.28),iK.w*iK.w);
          vCol=part<.5?shirt:part<1.5?skin:part<2.5?(iK.w>.82?uA:hair):mix(shirt,skin,step(.5,up)*.8); vCol*=.72+.28*smoothstep(.3,1.1,position.y);`)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(0.,1.,0.);');
      q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCol;').replace('#include <color_fragment>', 'diffuseColor.rgb=vCol;'); }; return m; })();
    this.pmat.clippingPlanes = [this.clip]; this.people = new THREE.Mesh(g, this.pmat); this.people.frustumCulled = false; this.group.add(this.people); this.count = seats.length;
  }
  colours(a, b) { this.u.uA.value.set(a); this.u.uB.value.set(b); }

  weather(id) {
    const w = WEATHER[id] || WEATHER.day; this.w = w; this.wid = id; const S = this.skyU;
    S.a.value.set(w.sky[0]); S.b.value.set(w.sky[1]); S.c.value.set(w.sky[2]); S.sc.value.set(w.sun); S.s.value.set(...w.dir); S.cl.value = id === 'rain' || id === 'fog' ? 0 : 1;
    this.sun.color.set(w.sun); this.sun.intensity = w.power; this.hemi.color.set(w.hemi[0]); this.hemi.groundColor.set(w.hemi[1]); this.hemi.intensity = w.hemi[2]; this.dir = w.dir;
    this.scene.fog = new THREE.Fog(w.fog[0], w.fog[1], w.fog[2]); this.u.uLamp.value = w.lamp; this.u.uWet.value = w.wet; this.r.toneMappingExposure = w.expo;
    if (this.rain) { this.scene.remove(this.rain); this.rain.geometry.dispose(); this.rain = null; }
    if (id === 'rain') {
      const n = 900, v = new Float32Array(n * 6), e = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const x = Math.random() * 50 - 25, y = Math.random() * 22, z = Math.random() * 50 - 25; v.set([x, y, z, x, y, z], i * 6); e[i * 2 + 1] = 1; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(v, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 1));
      const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: this.u.uT, c: { value: new THREE.Vector3() } }, vertexShader: 'attribute float e; uniform float uT; uniform vec3 c; varying float a; void main(){ vec3 p=position; p.y=mod(p.y-uT*17.,22.); p.x+=(22.-p.y)*.08; p+=vec3(c.x,0.,c.z); p.y+=e*.55; p.x-=e*.045; a=.34; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }', fragmentShader: 'varying float a; void main(){ gl_FragColor=vec4(.86,.92,.97,a); }' });
      this.rain = new THREE.LineSegments(g, m); this.rain.frustumCulled = false; this.scene.add(this.rain);
    }
  }
  /** end: 1 = the goal attacked in engine space, x,z in metres, force 0..1 */
  netHit(end, x, y, force = 1) { const n = this.nets[end > 0 ? 0 : 1]; n.uHit.value.set(end > 0 ? x : -x, y, -1.4, force); n.uAge.value = 0; }
  update(dt, cam) {
    this.u.uT.value += dt; for (const n of this.nets || []) n.uAge.value += dt;
    this.sky.position.copy(cam.position); if (this.rain) this.rain.material.uniforms.c.value.copy(cam.position);
  }
}
