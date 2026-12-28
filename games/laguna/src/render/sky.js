// Light of the day: a few painted moments, blended. u = bell + fraction, 0 dawn .. 4 next dawn.
import * as THREE from '../../vendor/three.js';
import { U } from './shade.js';

const C = (h) => new THREE.Color(h);
const K = [
  // u, zenith, horizon, sun, sunI, hemi sky, hemi ground, hemiI, deep, shallow, glow
  [0.0, '#7f9cc0', '#f6c3a4', '#ffc79c', 2.9, '#ecdadc', '#9a8478', 2.05, '#2d5a6e', '#9db8ae', 0.45],
  [0.5, '#86b6cf', '#f7e2c4', '#ffe2b4', 2.7, '#d5e4ea', '#8c8168', 1.45, '#2f7480', '#a4c9b6', 0],
  [1.5, '#6fb0d2', '#e3eee6', '#fff2d8', 3.2, '#dcebf0', '#9a9074', 1.55, '#2b7f8c', '#a9d3bd', 0],
  [2.25, '#7fa6c0', '#f8d49a', '#ffcf86', 2.9, '#e6d8c8', '#8e7a60', 1.35, '#2f6f7c', '#b9c9a0', 0],
  [2.75, '#6a6fa0', '#f39a72', '#ff9a62', 2.4, '#d3b2be', '#7a6463', 1.5, '#3a5474', '#c79f94', 0.35],
  [3.1, '#2c3a66', '#8f6f92', '#a9b4e8', 1.2, '#8f97c6', '#4c4a62', 1.6, '#1e3352', '#54688a', 0.95],
  [3.5, '#182349', '#44537f', '#a8bdf0', 1.5, '#7f90c8', '#42466a', 1.6, '#152a48', '#40597c', 1],
  [3.85, '#33446f', '#a5829a', '#c4b8e0', 1.0, '#8f90b8', '#4c465a', 1.2, '#22405c', '#6d7f94', 0.85],
  [4.0, '#7f9cc0', '#f6c3a4', '#ffc79c', 2.9, '#ecdadc', '#9a8478', 2.05, '#2d5a6e', '#9db8ae', 0.45]
].map((k) => k.map((v) => (typeof v === 'string' ? C(v) : v)));
const GRASS = ['#e6f0cc', '#fff3cc', '#ffd9b4', '#e9ecf0'];
const DULL = { sereno: 0, velato: 0.35, pioggia: 0.75, nebbia: 0.6, vento: 0.12, temporale: 1, neve: 0.5 };

const WHITE = C('#eef2ff');

export class Sky {
  constructor(scene) {
    this.scene = scene;
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1.4);
    scene.add(this.sun, this.sun.target, this.hemi);
    scene.fog = new THREE.Fog(0xffffff, 30, 120);
    this.top = C('#86b6cf'); this.hor = C('#f7e2c4'); this.deep = C('#2f7480'); this.shallow = C('#a4c9b6'); this.dir = new THREE.Vector3(1, 1, 1);
    this.dull = 0; this.fogT = 0;
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(230, 24, 14), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: this.top }, hor: { value: this.hor }, sunC: { value: this.sun.color }, dir: { value: this.dir }, night: { value: 0 }, time: U.time, dull: { value: 0 } },
      vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `uniform vec3 top,hor,sunC,dir; uniform float night,time,dull; varying vec3 p;
        float h(vec2 v){ return fract(sin(dot(v,vec2(41.3,289.1)))*43758.5); }
        float n(vec2 v){ vec2 i=floor(v),f=fract(v); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
        void main(){ vec3 d = normalize(p); float y = max(d.y,0.);
          vec3 c = mix(hor, top, pow(min(y*2.1,1.), .7));
          float s = max(dot(d, dir),0.); c += sunC * (pow(s, 24.)*.22 + smoothstep(.9986,.9991,s)*.9) * (1.-dull);
          float cl = n(vec2(d.x*7./(y+.25)+time*.012, y*26.)) * .6 + n(vec2(d.x*17./(y+.25)+time*.02, y*60.))*.4;
          c = mix(c, mix(hor*1.06, vec3(1.), .25*(1.-night)), smoothstep(.58-.25*dull,.66,cl)*.55*smoothstep(.0,.06,y));
          vec2 q = d.xz/(y+.35)*70., g = floor(q); float sz = .16+.2*h(g+7.); c += night*step(.985,h(g))*smoothstep(sz,sz*.35,length(q-g-.5))*(.65+.35*sin(time*1.5+h(g+3.)*40.))*smoothstep(.08,.3,y)*(1.-dull);
          gl_FragColor = vec4(c,1.); #include <colorspace_fragment>
        }`.replace('; #include', ';\n#include').replace('fragment>\n', 'fragment>\n')
    }));
    this.dome.renderOrder = -10; this.dome.frustumCulled = false;
    scene.add(this.dome);
  }
  shadows(size) {
    const s = this.sun; s.castShadow = size > 0; if (!size) return;
    s.shadow.mapSize.set(size, size); const c = s.shadow.camera; c.left = c.bottom = -17; c.right = c.top = 17; c.near = 1; c.far = 90; c.updateProjectionMatrix();
    s.shadow.bias = -0.0006; s.shadow.normalBias = 0.035; if (s.shadow.map) { s.shadow.map.dispose(); s.shadow.map = null; }
  }
  update(dt, u, weather, season, focus, calm = false, indoors = false) {
    let i = 0; while (i < K.length - 2 && u >= K[i + 1][0]) i++;
    const a = K[i], b = K[i + 1], t = (u - a[0]) / (b[0] - a[0]), e = t * t * (3 - 2 * t), L = (k) => a[k] + (b[k] - a[k]) * e;
    const k = Math.min(1, dt * 0.35);
    this.dull += ((DULL[weather] || 0) - this.dull) * k; this.fogT += ((weather === 'nebbia' ? 1 : weather === 'pioggia' ? 0.3 : weather === 'temporale' ? 0.34 : weather === 'neve' ? 0.42 : 0) - this.fogT) * k;
    const d = this.dull, night = L(10);
    this.top.lerpColors(a[1], b[1], e); this.hor.lerpColors(a[2], b[2], e);
    const grey = this.grey ||= new THREE.Color(); grey.copy(this.top).lerp(this.hor, 0.6); const m = (grey.r + grey.g + grey.b) / 3; grey.setRGB(m * 0.95, m, m * 1.04);
    this.top.lerp(grey, d * 0.75); this.hor.lerp(grey, d * 0.7);
    this.sun.color.lerpColors(a[3], b[3], e); this.sun.intensity = L(4) * (1 - d * 0.62);
    this.hemi.color.lerpColors(a[5], b[5], e); this.hemi.groundColor.lerpColors(a[6], b[6], e); this.hemi.intensity = L(7) * (1 + d * 0.18);
    this.deep.lerpColors(a[8], b[8], e).lerp(grey, d * 0.25); this.shallow.lerpColors(a[9], b[9], e).lerp(grey, d * 0.3);
    // a storm: darker, and now and then one soft flash that fades by itself; with less motion only the thunder is left
    this.dark = (this.dark || 0) + ((weather === 'temporale' ? 1 : 0) - (this.dark || 0)) * k; this.top.multiplyScalar(1 - this.dark * 0.62); this.hor.multiplyScalar(1 - this.dark * 0.5); this.deep.multiplyScalar(1 - this.dark * 0.42); this.sun.intensity *= 1 - this.dark * 0.5; this.hemi.intensity *= 1 - this.dark * 0.3;
    if (weather === 'temporale' && this.dark > 0.5) { this.bolt = (this.bolt ?? 3) - dt; if (this.bolt < 0) { this.bolt = 9 + Math.random() * 11; if (!calm && !indoors) this.flash = 1; this.onThunder?.(0.5 + Math.random() * 2.2); } } else this.bolt = 3;
    if (this.flash > 0) { this.flash = Math.max(0, this.flash - dt * 1.7); const f = this.flash * this.flash; this.hemi.intensity += f * 1.1; this.top.lerp(WHITE, f * 0.3); this.hor.lerp(WHITE, f * 0.4); }
    U.glow.value = Math.max(night, d * 0.35, this.dark * 0.6);
    // the sun crosses from east to west, always to the south-ish so that faces and doors take light
    const day = u < 3 ? u / 3 : (u - 3), az = u < 3 ? 1.15 - day * 2.3 : 0.75 - day * 1.5, el = u < 3 ? 0.36 + Math.sin(day * Math.PI) * 0.62 : 0.72;
    this.dir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    this.sun.position.copy(focus).addScaledVector(this.dir, 45); this.sun.target.position.copy(focus);
    this.scene.fog.color.copy(this.hor).lerp(this.top, 0.18); this.scene.fog.near = 34 - this.fogT * 26; this.scene.fog.far = 130 - this.fogT * 92;
    const un = this.dome.material.uniforms; un.night.value = night; un.dull.value = d; this.dome.position.set(focus.x, 0, focus.z);
    const g = this.gr ||= GRASS.map(C); U.grass.value.lerp(g[season], this.started ? Math.min(1, dt * 0.5) : 1); this.started = true;
    U.wind.value += ((weather === 'vento' ? 2.3 : weather === 'nebbia' ? 0.35 : weather === 'pioggia' ? 1.3 : weather === 'temporale' ? 2.6 : weather === 'neve' ? 0.5 : 0.9) - U.wind.value) * k;
  }
}
