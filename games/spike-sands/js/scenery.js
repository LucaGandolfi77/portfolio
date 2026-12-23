/* The look of the beach: sand grain, moving sea, sky with clouds and stars, wind in the palms, and the crowd.
   Everything is generated here from small shaders and canvases; the shapes come from the Blender models. */
import * as THREE from '../../_vendor/three.module.js';

/** One clock for every moving thing of the scene. `cheer` (0..1) makes the crowd jump. */
export const shared = { time: { value: 0 }, cheer: { value: 0 } };

/* ---- a tileable noise, used for the sand */
function tileNoise(size, cells, seed) {
  let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, g = Array.from({ length: cells * cells }, rnd), out = new Float32Array(size * size), sm = (t) => t * t * (3 - 2 * t);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const fx = (x / size) * cells, fy = (y / size) * cells, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = sm(fx - x0), ty = sm(fy - y0), at = (i, j) => g[(j % cells) * cells + (i % cells)];
    out[y * size + x] = (at(x0, y0) * (1 - tx) + at(x0 + 1, y0) * tx) * (1 - ty) + (at(x0, y0 + 1) * (1 - tx) + at(x0 + 1, y0 + 1) * tx) * ty;
  }
  return out;
}
let sandTex = null;
/** Two repeating textures: the grain (colour) and the soft raked bumps (normals). Built once. */
function sandTextures() {
  if (sandTex) return sandTex;
  const N = 256, a = tileNoise(N, 8, 11), b = tileNoise(N, 24, 23), c = tileNoise(N, 96, 37), h = new Float32Array(N * N);
  for (let i = 0; i < h.length; i++) h[i] = a[i] * 0.6 + b[i] * 0.34 + c[i] * 0.16;
  const mk = (fn) => { const cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d'), im = g.createImageData(N, N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const p = fn(x, y), k = (y * N + x) * 4; im.data[k] = p[0]; im.data[k + 1] = p[1]; im.data[k + 2] = p[2]; im.data[k + 3] = 255; } g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
  const H = (x, y) => h[((y + N) % N) * N + ((x + N) % N)];
  const map = mk((x, y) => { const g = 232 + (H(x, y) - 0.55) * 46 + (c[y * N + x] - 0.5) * 30; return [g, g, g]; }), normalMap = mk((x, y) => { const dx = (H(x - 1, y) - H(x + 1, y)) * 5, dy = (H(x, y - 1) - H(x, y + 1)) * 5, l = Math.hypot(dx, dy, 1); return [(dx / l * 0.5 + 0.5) * 255, (dy / l * 0.5 + 0.5) * 255, (1 / l * 0.5 + 0.5) * 255]; });
  map.colorSpace = THREE.SRGBColorSpace; sandTex = { map, normalMap }; return sandTex;
}
export function sandMaterial(geo) {
  const p = geo.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) * 0.3; uv[i * 2 + 1] = p.getZ(i) * 0.3; }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); const t = sandTextures();
  return new THREE.MeshStandardMaterial({ vertexColors: true, map: t.map, normalMap: t.normalMap, normalScale: new THREE.Vector2(0.55, 0.55), roughness: 1, metalness: 0, envMapIntensity: 0.22 });
}

/* ---- the net: light cords on a transparent ground */
let netTex = null;
export function netMaterial(geo) {
  geo.computeBoundingBox(); const b = geo.boundingBox, p = geo.attributes.position, sy = b.max.y - b.min.y > b.max.z - b.min.z ? 'getY' : 'getZ', lo = sy === 'getY' ? b.min.y : b.min.z, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { uv[i * 2] = (p.getX(i) - b.min.x) / 0.1; uv[i * 2 + 1] = (p[sy](i) - lo) / 0.1; }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (!netTex) { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); g.fillStyle = 'rgba(250,248,240,1)'; g.fillRect(0, 0, 32, 3); g.fillRect(0, 0, 3, 32); netTex = new THREE.CanvasTexture(c); netTex.wrapS = netTex.wrapT = THREE.RepeatWrapping; netTex.anisotropy = 8; netTex.colorSpace = THREE.SRGBColorSpace; }
  return new THREE.MeshBasicMaterial({ map: netTex, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide, color: 0xe8e4da });
}

const NOISE = `
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+vec2(17.1,9.2); a*=.5; } return s; }`;

/* ---- the sea: two layers of travelling ripples, a path of sun glints, foam that runs up the beach */
export function seaMaterial(x, info, sunDir) {
  const C = (h) => new THREE.Color(h);
  return new THREE.ShaderMaterial({
    uniforms: { uT: shared.time, uDeep: { value: C(x.deep) }, uShal: { value: C(x.shallow) }, uSky: { value: C(info.sky_horizon) }, uSun: { value: C(info.sun) }, uDir: { value: sunDir.clone().normalize() }, uShore: { value: x.shore }, uGlint: { value: info.id === 'night' ? 0.45 : info.id === 'sunset' ? 2 : 1.1 }, uLit: { value: info.id === 'night' ? 0.45 : 1 } },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform float uT,uShore,uGlint,uLit; uniform vec3 uDeep,uShal,uSky,uSun,uDir; varying vec3 vW; ${NOISE}
    void main(){
      float d=uShore-vW.z; vec2 p=vW.xz; float far=smoothstep(8.,150.,length(vW-cameraPosition));
      float a=vn(p*vec2(.35,.9)+vec2(uT*.25,uT*.7)), b=vn(p*vec2(.9,2.1)-vec2(uT*.35,-uT*.9)), c=vn(p*vec2(.12,.3)+uT*.12);
      vec3 n=normalize(vec3((a-.5)*.5+(b-.5)*.35,1.,(c-.5)*.35+(b-.5)*.4)*vec3(1.-far*.6,1.,1.-far*.6));
      vec3 v=normalize(cameraPosition-vW), r=reflect(-uDir,n); float fres=pow(1.-max(dot(n,v),0.),4.);
      vec3 col=mix(uShal,uDeep,smoothstep(-2.,26.,d+(a-.5)*7.))*(.95+.4*c+.25*b)*uLit;
      col=mix(col,uSky,clamp(fres*.42+far*.10,0.,.6)); col+=uSun*pow(max(dot(r,v),0.),90.)*uGlint;
      float run=d-1.2-sin(uT*.55+vn(vec2(p.x*.07,uT*.05))*6.)*1.1, edge=vn(vec2(p.x*.8,uT*.3))*1.3;
      float foam=smoothstep(1.5,.2,abs(run-edge*.6))*.85; for(int i=1;i<3;i++){ float q=d-float(i)*5.5+mod(uT*.55+float(i)*1.7,5.5)-vn(vec2(p.x*.13,float(i)))*3.; foam=max(foam,smoothstep(.55,.0,abs(q))*smoothstep(.42,.7,vn(vec2(p.x*.25+uT*.1,float(i)*7.)))*.7); }
      col=mix(col,vec3(1.)*mix(.55,1.,uLit),foam*smoothstep(.25,.6,vn(p*2.6+uT*.4)+.25)); col=mix(col,uSky,smoothstep(90.,240.,length(vW.xz-cameraPosition.xz))*.75);
      gl_FragColor=vec4(col,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
}
/* ---- the sky: a gradient, the glow of the sun, drifting clouds, stars at night */
export function skyMaterial(info, sunDir) {
  const C = (h) => new THREE.Color(h), night = info.id === 'night';
  return new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uT: shared.time, uTop: { value: C(info.sky_top) }, uHor: { value: C(info.sky_horizon) }, uSun: { value: C(info.sun) }, uDir: { value: sunDir.clone().normalize() }, uNight: { value: night ? 1 : 0 }, uCloud: { value: C(night ? '#2a3a66' : info.id === 'sunset' ? '#ffc9a0' : '#ffffff') } },
    vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float uT,uNight; uniform vec3 uTop,uHor,uSun,uDir,uCloud; varying vec3 vD; ${NOISE}
    void main(){
      vec3 d=normalize(vD); float h=max(d.y,0.); vec3 col=mix(uHor,uTop,pow(smoothstep(0.,.75,h),.62)); float s=max(dot(d,uDir),0.);
      col+=uSun*(pow(s,8.)*.16+pow(s,64.)*.3)*(1.-uNight*.7);
      if(d.y>.015){ vec2 p=d.xz/(d.y+.16)*1.15; float f=fbm(p+vec2(uT*.012,0.)), c=smoothstep(.5,.78,f)*smoothstep(.015,.13,d.y); float l=smoothstep(.5,.9,fbm(p+uDir.xz*.18+vec2(uT*.012,0.))); col=mix(col,mix(uCloud,uHor*.82,l*.75),c*(.85-.35*uNight));
        if(uNight>.5){ vec2 q=vec2(atan(d.x,d.z)*38.,d.y*46.); vec2 i=floor(q); float r=h21(i); vec2 o=fract(q)-.5-(vec2(h21(i+3.),h21(i+7.))-.5)*.7; col+=vec3(.9,.95,1.)*smoothstep(.09,.0,length(o))*step(.86,r)*(.55+.45*sin(uT*2.+r*90.))*(1.-c)*smoothstep(.03,.25,d.y); } }
      gl_FragColor=vec4(col,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
}
/** Palms bend with their height; flags (k = 0) wave away from their pole. */
export function swayMaterial(k) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uT = shared.time;
    s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', k > 0
      ? `vec3 transformed=position; { float h=max(position.y,0.); float w=h*h*${k.toFixed(4)}; float ph=floor(position.x*.12)+floor(position.z*.1); transformed.x+=w*(sin(uT*1.1+ph)*.35+sin(uT*2.7+position.z*.9)*.12); transformed.z+=w*cos(uT*.9+ph)*.2; transformed.y+=smoothstep(5.,8.,h)*sin(uT*3.1+position.x*2.+position.z*1.7)*.05; }`
      : `vec3 transformed=position; { float e=position.x-(position.x>0.?6.33:-6.27); transformed.z+=sin(e*5.-uT*6.)*e*.16; transformed.y+=sin(e*4.-uT*5.)*e*.05-e*.06; }`);
  };
  m.customProgramCacheKey = () => 'sway' + k; return m;
}

/** The crowd: every seat gets a spectator (three instanced meshes: clothes, skin, hair). In a cheer they jump and throw their arms up. */
export function buildCrowd(parts, x) {
  const seats = JSON.parse(x.seats), pal = { shirt: x.shirts.split(','), skin: x.skins.split(','), hair: x.hairs.split(',') }, group = new THREE.Group(), o = new THREE.Object3D(), c = new THREE.Color();
  const order = seats.map((s, i) => [((i * 7919) % 997), s]).sort((a, b) => a[0] - b[0]).map((e) => e[1]);      // shuffled once: a shorter crowd still fills the stands evenly
  const phase = new Float32Array(order.length).map((_, i) => ((i * 0.618) % 1) * 6.283), meshes = [];
  for (const part of ['shirt', 'skin', 'hair']) {
    const src = parts[part]; if (!src) continue; const geo = src.geometry.clone(); geo.setAttribute('aPh', new THREE.InstancedBufferAttribute(phase, 1));
    const m = new THREE.MeshLambertMaterial({ vertexColors: true });
    m.onBeforeCompile = (s) => {
      s.uniforms.uT = shared.time; s.uniforms.uC = shared.cheer;
      s.vertexShader = 'uniform float uT,uC; attribute float aPh;\n' + s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed=position; { float on=clamp(uC*1.5-fract(aPh*3.7)*.5,0.,1.);
        ${part === 'skin' ? 'if(abs(position.x)>.13&&position.y>.08&&position.y<.55&&position.z>-.262){ vec3 q=position-vec3(sign(position.x)*.17,.46,0.); float an=on*(2.5+.35*sin(uT*9.+aPh)); q.yz=mat2(cos(an),sin(an),-sin(an),cos(an))*q.yz; transformed=q+vec3(sign(position.x)*.17,.46,0.); }' : ''}
        transformed.y+=on*abs(sin(uT*5.5+aPh))*.2; transformed.x+=sin(uT*.9+aPh)*.02*position.y; transformed.z+=sin(uT*.7+aPh*2.)*.03*position.y; }`);
    };
    m.customProgramCacheKey = () => 'fan-' + part;
    const im = new THREE.InstancedMesh(geo, m, order.length); im.frustumCulled = false; const slot = { shirt: 4, skin: 5, hair: 6 }[part];
    order.forEach((s, i) => { o.position.set(s[0], s[1], s[2]); o.rotation.set(0, s[3] * Math.PI / 2, 0); o.scale.setScalar(s[7]); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, c.set(pal[part][s[slot] % pal[part].length])); });
    group.add(im); meshes.push(im);
  }
  return { group, setDensity(k) { for (const m of meshes) m.count = Math.round(order.length * k); } };
}
/** A rim of sky light on the athletes, so they stand out from the sand. */
export function rim(mat, color, k = 0.35) {
  mat.onBeforeCompile = (s) => { s.uniforms.uRim = { value: color }; s.uniforms.uRimK = { value: k }; s.fragmentShader = 'uniform vec3 uRim; uniform float uRimK;\n' + s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight+=uRim*uRimK*pow(1.-clamp(dot(normalize(normal),normalize(vViewPosition)),0.,1.),3.)*(.45+.55*clamp(normal.y,0.,1.)); \n#include <opaque_fragment>'); };
  mat.customProgramCacheKey = () => 'rim'; return mat;
}
