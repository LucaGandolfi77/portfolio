/* The open sea of Naval Command: a GLSL ocean (layered swell, whitecaps, sky reflection, sun glint, fog to the horizon) and low-poly islets. */
import * as T from '../../vendor/three.js';
import { SEA_Y } from '../sim/data.js';

const NOISE = `
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }`;

export function makeOcean() {
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const uniforms = {
    uTime: { value: 0 }, uSwell: { value: 0.4 }, uOct: { value: 4 }, uCam: { value: new T.Vector3() }, uFogD: { value: 0.00008 },
    uDeep: { value: V(0.02, 0.1, 0.18) }, uShallow: { value: V(0.08, 0.3, 0.38) }, uHor: { value: V(0.7, 0.82, 0.92) }, uZen: { value: V(0.2, 0.4, 0.7) },
    uSun: { value: V(-0.35, 0.5, 0.8) }, uSunCol: { value: V(1, 0.95, 0.8) }, uFogC: { value: V(0.7, 0.82, 0.92) }, uFoam: { value: 0.8 }, uNight: { value: 0 }
  };
  const mat = new T.ShaderMaterial({
    uniforms, depthWrite: true,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `
    varying vec3 vW; uniform float uTime,uSwell,uFogD,uFoam,uNight; uniform int uOct; uniform vec3 uCam,uDeep,uShallow,uHor,uZen,uSun,uSunCol,uFogC; ${NOISE}
    // five crossing swells (direction, wavelength, steepness); returns the surface normal, writes the crest height 0..1
    vec3 sea(vec2 p, float dist, out float crest){
      vec2 g=vec2(0.0); float h=0.0, amp=0.0;
      float k0=1.0-smoothstep(1200.0,5200.0,dist);                  // far waves are smoothed so the horizon does not shimmer
      for(int i=0;i<5;i++){
        float fi=float(i); if(i>=uOct+1) break;
        float a=0.55+fi*1.31, L=210.0/(1.0+fi*0.95), k=6.2832/L, w=sqrt(9.8*k)*0.55;
        float A=(1.9/(1.0+fi*1.2))*(0.35+uSwell)*(i<2?1.0:k0);
        vec2 d=vec2(cos(a),sin(a)); float ph=dot(d,p)*k+uTime*w+fi*2.1;
        h+=A*sin(ph); g+=A*k*cos(ph)*d; amp+=A;
      }
      crest=clamp(h/max(amp,1e-3)*0.5+0.5,0.0,1.0);
      return normalize(vec3(-g.x*2.2,1.0,-g.y*2.2));
    }
    void main(){
      vec2 p=vW.xz; vec3 V=uCam-vW; float dist=length(V); V/=dist;
      float crest; vec3 N=sea(p,dist,crest);
      float fres=0.025+0.975*pow(1.0-max(dot(N,V),0.0),4.0);
      vec3 R=reflect(-V,N); R.y=abs(R.y);
      vec3 skyc=mix(uHor,uZen,pow(clamp(R.y,0.0,1.0),0.45));
      vec3 body=mix(uDeep,uShallow,0.25+0.75*crest);
      body+=uShallow*0.5*pow(crest,3.0)*(1.0-uNight*0.8);              // light shining through the swell
      vec3 col=mix(body,skyc,clamp(fres*1.25,0.0,1.0));
      float gl=pow(max(dot(R,normalize(uSun)),0.0),180.0)+0.18*pow(max(dot(R,normalize(uSun)),0.0),12.0);
      col+=uSunCol*gl*(1.0-uSwell*0.2);
      // whitecaps on the steep crests, streaked by noise
      float n=vn(p*0.045+vec2(uTime*0.06,0.0))*0.6+vn(p*0.17-vec2(0.0,uTime*0.1))*0.4;
      float cap=smoothstep(0.7-uSwell*0.12,0.95,crest*0.8+n*0.35)*uFoam*(0.35+uSwell);
      cap*=1.0-smoothstep(2500.0,6500.0,dist);
      col=mix(col,vec3(0.92,0.96,1.0)*(1.0-uNight*0.65),clamp(cap,0.0,0.85));
      float f=1.0-exp(-pow(dist*uFogD,2.0)); f=max(f,smoothstep(7000.0,16000.0,dist));
      col=mix(col,uFogC,clamp(f,0.0,1.0));
      gl_FragColor=vec4(col,1.0); }`
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(36000, 36000), mat);
  mesh.rotation.x = -Math.PI / 2; mesh.position.y = SEA_Y; mesh.renderOrder = -5; mesh.frustumCulled = false;
  return { mesh, uniforms };
}

/* Push a theater look into the ocean: water body colours from `L.ocean`, reflections and fog from the sky look. */
export function applyOceanLook(u, L, fogHex, fogDensity, swell) {
  const o = L.ocean, s = L.sky;
  u.uDeep.value.set(...o.deep); u.uShallow.value.set(...o.shallow);
  u.uHor.value.set(...s.c0); u.uZen.value.set(...s.c2); u.uSun.value.set(...s.sun).normalize(); u.uSunCol.value.set(...s.sunCol);
  u.uFogC.value.copy(u.uHor.value); u.uFogD.value = fogDensity; u.uSwell.value = swell; u.uFoam.value = o.foam ?? 0.8; u.uNight.value = s.moon > 0 ? 1 : 0;
}

/* A low-poly islet: rock cone with a grassy crown, a pale beach ring and a breathing foam ring. Collision radius is 0.85 * r. */
export function makeIslet(o, rockMat, grassMat) {
  const g = new T.Group();
  const h = o.top - SEA_Y, r = o.r;
  const rnd = (i) => { const x = Math.sin((o.seed + 1) * 12.9898 + i * 78.233) * 43758.5453; return x - Math.floor(x); };
  const prof = [[r * 1.02, -70], [r * 0.95, 0], [r * 0.82, h * 0.2], [r * 0.6, h * 0.5], [r * 0.38, h * 0.8], [r * 0.14, h * 1.0]];
  const rock = new T.Mesh(new T.LatheGeometry(prof.map(([x, y]) => new T.Vector2(x, y)), 11), rockMat);
  const pos = rock.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const a = Math.atan2(pos.getZ(i), pos.getX(i)), k = 1 + 0.2 * Math.sin(a * 3 + rnd(1) * 6) + 0.1 * Math.sin(a * 7 + rnd(2) * 6);
    pos.setX(i, pos.getX(i) * k); pos.setZ(i, pos.getZ(i) * k); pos.setY(i, pos.getY(i) * (1 + 0.1 * Math.sin(a * 5 + rnd(3) * 6)));
  }
  rock.geometry.computeVertexNormals(); rock.material = rockMat; g.add(rock);
  const crown = new T.Mesh(new T.CylinderGeometry(r * 0.34, r * 0.5, h * 0.22, 11), grassMat); crown.position.y = h * 0.84; g.add(crown);
  for (let i = 0; i < 5; i++) {                                                   // scrub and a few palms
    const a = rnd(10 + i) * 6.28, d = r * (0.05 + 0.25 * rnd(20 + i));
    const t = new T.Mesh(new T.ConeGeometry(r * 0.07, h * 0.3, 5), grassMat); t.position.set(Math.cos(a) * d, h * 0.98 + h * 0.1, Math.sin(a) * d); g.add(t);
  }
  const sand = new T.Mesh(new T.CylinderGeometry(r * 0.98, r * 1.1, 5, 14), new T.MeshStandardMaterial({ color: 0xcdb98a, roughness: 0.95 })); sand.position.y = 1; g.add(sand);
  const foam = new T.Mesh(new T.RingGeometry(r * 1.0, r * 1.38, 36, 1), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, depthWrite: false, side: T.DoubleSide }));
  foam.rotation.x = -Math.PI / 2; foam.position.y = 1.4; g.add(foam);
  g.position.set(o.x, SEA_Y, o.z);
  return { group: g, foam };
}
