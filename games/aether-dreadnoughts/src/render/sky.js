/* Golden-sunset / stormy-brass sky dome and the animated GLSL cloud sea with rolling mist. */
import * as T from '../../vendor/three.js';
import { CLOUD_TOP } from '../sim/data.js';

const NOISE = `
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p,int oct){ float a=0.5,s=0.0; for(int i=0;i<6;i++){ if(i>=oct) break; s+=a*vn(p); p=p*2.03+vec2(17.1,9.7); a*=0.5; } return s; }`;

export function makeSky(sunDir) {
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const uniforms = {
    uTime: { value: 0 }, uStorm: { value: 0.25 }, uSun: { value: sunDir }, uFlash: { value: 0 },
    uC0: { value: V(1.0, 0.62, 0.24) }, uC1: { value: V(0.86, 0.38, 0.30) }, uC2: { value: V(0.10, 0.17, 0.30) }, uC3: { value: V(0.36, 0.27, 0.18) }, uC4: { value: V(0.16, 0.15, 0.15) },
    uSunCol: { value: V(1.0, 0.75, 0.4) }, uCloud: { value: V(0.18, 0.1, 0.06) },
    uStars: { value: 0 }, uMoon: { value: 0 }, uPlanet: { value: 0 }, uAurora: { value: 0 }
  };
  const mat = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, uniforms,
    vertexShader: 'varying vec3 vD; void main(){ vD=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `varying vec3 vD; uniform float uTime,uStorm,uFlash,uStars,uMoon,uPlanet,uAurora; uniform vec3 uSun,uC0,uC1,uC2,uC3,uC4,uSunCol,uCloud; ${NOISE}
    float h31(vec3 p){ return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453); }
    void main(){
      vec3 d=normalize(vD); float h=clamp(d.y,-0.2,1.0);
      vec3 col=mix(uC0,uC1,smoothstep(0.0,0.22,h)); col=mix(col,uC2,smoothstep(0.12,0.85,h));
      col=mix(col,mix(uC3,uC4,smoothstep(0.0,0.7,h)),uStorm*0.8);
      float sd=max(dot(d,normalize(uSun)),0.0); col+=uSunCol*(pow(sd,8.0)*0.45+pow(sd,200.0)*1.8)*(1.0-uStorm*0.5);
      if(uStars>0.0){                                    // stars: a jittered grid of twinkling pin-pricks
        vec3 sp=d*230.0; vec3 g=floor(sp); vec3 f=fract(sp)-0.5; float hs=h31(g);
        float st=step(0.982,hs)*smoothstep(0.30,0.0,length(f))*(0.65+0.35*sin(uTime*2.2+hs*60.0));
        col+=mix(vec3(0.85,0.9,1.0),vec3(1.0,0.86,0.7),fract(hs*91.7))*st*uStars*smoothstep(0.03,0.3,d.y)*(1.0-uStorm);
      }
      if(uMoon>0.0) col+=uMoon*vec3(0.88,0.94,1.0)*(smoothstep(0.9987,0.9992,sd)*1.6+pow(sd,60.0)*0.25);
      if(uAurora>0.0){                                   // slow green-violet curtains
        float w=fbm(vec2(d.x*3.2+uTime*0.02,d.z*3.2),3);
        float rib=pow(max(0.0,sin(d.x*6.0+w*7.0+uTime*0.12)),5.0);
        float env=exp(-pow((h-0.36)*4.2,2.0));
        col+=mix(vec3(0.15,1.0,0.55),vec3(0.7,0.25,1.0),smoothstep(0.25,0.6,h))*rib*env*uAurora*0.55;
      }
      vec2 uv=d.xz/(h+0.25)*1.6; float c=fbm(uv*1.4+vec2(uTime*0.01,0.0),4); col=mix(col,col*0.55+uCloud,smoothstep(0.45,0.8,c)*smoothstep(0.0,0.3,h)*(0.5+uStorm));
      col+=vec3(0.7,0.8,1.0)*uFlash*smoothstep(0.3,0.8,c)*0.6;
      if(uPlanet>0.0){                                   // a banded ringed world filling a quarter of the sky
        vec3 C=normalize(vec3(-0.38,0.27,0.88))*3.0; float Rp=0.95;
        float b=dot(d,C); float disc=b*b-(dot(C,C)-Rp*Rp); float tp=1e9; bool onP=disc>0.0&&b>0.0;
        vec3 rn=normalize(vec3(0.16,0.93,-0.33)); float den=dot(rn,d); float tr=1e9; float rr=0.0;
        if(abs(den)>1e-3){ tr=dot(rn,C)/den; rr=length(d*tr-C)/Rp; }
        if(onP){
          tp=b-sqrt(disc); vec3 n=normalize(d*tp-C);           float lat=n.y*9.0+0.6*sin(n.x*5.0+n.z*3.0)+0.4*fbm(vec2(n.x*4.0,n.y*9.0),3);
          vec3 band=mix(vec3(0.78,0.52,0.34),vec3(0.95,0.82,0.62),0.5+0.5*sin(lat)); band=mix(band,vec3(0.45,0.3,0.28),smoothstep(0.55,0.95,0.5+0.5*sin(lat*0.5+1.3)));
          float lit=clamp(dot(n,normalize(vec3(0.7,0.35,-0.6)))*0.8+0.25,0.05,1.0);
          float rim=pow(1.0-clamp(dot(n,-d),0.0,1.0),3.0);
          col=mix(col,band*lit+vec3(0.9,0.55,0.35)*rim*0.35,uPlanet);
        }
        if(tr>0.0&&tr<1e8&&rr>1.28&&rr<2.15&&!(onP&&tr>tp)){
          float bands=0.55+0.45*sin(rr*70.0)*sin(rr*23.0+1.0); float gap=smoothstep(1.78,1.8,rr)*(1.0-smoothstep(1.84,1.86,rr));
          float a=(1.0-gap*0.9)*bands*smoothstep(1.28,1.34,rr)*(1.0-smoothstep(2.05,2.15,rr))*0.85;
          col=mix(col,vec3(0.92,0.84,0.7)*(0.55+0.45*bands),a*uPlanet);
        }
      }
      gl_FragColor=vec4(col,1.0); }`
  });
  const m = new T.Mesh(new T.SphereGeometry(9000, 24, 16), mat); m.renderOrder = -10; m.frustumCulled = false;
  return { mesh: m, uniforms };
}

/* Push a theater look (render/themes.js) into the sky uniforms. */
export function applySkyLook(u, L) {
  const s = L.sky;
  u.uC0.value.set(...s.c0); u.uC1.value.set(...s.c1); u.uC2.value.set(...s.c2); u.uC3.value.set(...s.c3); u.uC4.value.set(...s.c4);
  u.uSunCol.value.set(...s.sunCol); u.uCloud.value.set(...s.cloud); u.uSun.value.set(...s.sun).normalize();
  u.uStars.value = s.stars; u.uMoon.value = s.moon; u.uPlanet.value = s.planet; u.uAurora.value = s.aurora;
}

export function makeCloudSea() {
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const uniforms = {
    uTime: { value: 0 }, uOct: { value: 4 }, uStorm: { value: 0.25 }, uCam: { value: new T.Vector3() },
    uShade0: { value: V(0.20, 0.14, 0.18) }, uShade1: { value: V(0.35, 0.25, 0.26) }, uTop0: { value: V(1.0, 0.72, 0.42) }, uTop1: { value: V(0.95, 0.52, 0.36) },
    uFogC: { value: V(1.0, 0.66, 0.34) }, uMist0: { value: V(1.0, 0.82, 0.6) }, uMist1: { value: V(0.7, 0.62, 0.55) }, uDark: { value: V(0.62, 0.58, 0.56) },
    uVortex: { value: new T.Vector4(0, 0, 0, 300) }                       // x, z, strength (0 = none), eye radius
  };
  const common = { uniforms, depthWrite: true };
  const vs = 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }';
  const sea = new T.Mesh(new T.PlaneGeometry(20000, 20000), new T.ShaderMaterial({ ...common, vertexShader: vs, fragmentShader: `
    varying vec3 vW; uniform float uTime,uStorm; uniform int uOct; uniform vec3 uCam,uShade0,uShade1,uTop0,uTop1,uFogC,uDark; uniform vec4 uVortex; ${NOISE}
    void main(){
      vec2 q=vW.xz; vec2 vd=q-uVortex.xy; float vr=length(vd);
      float tw=uVortex.z*(4.6/(1.0+vr*0.0014))+uTime*0.06*uVortex.z*exp(-vr*0.0006);         // the whirlpool twists the cloud noise
      float cs=cos(tw), sn=sin(tw); q=uVortex.xy+vec2(cs*vd.x-sn*vd.y, sn*vd.x+cs*vd.y);
      vec2 p=q*0.00045; vec2 w=vec2(fbm(p+vec2(uTime*0.012,0.0),3),fbm(p+vec2(5.2,uTime*0.01),3));
      float n=fbm(p*2.2+w*1.4+vec2(uTime*0.02,uTime*0.008),uOct);
      float lit=smoothstep(0.32,0.75,n);
      vec3 shade=mix(uShade0,uShade1,n); vec3 top=mix(uTop0,uTop1,n);
      vec3 col=mix(shade,top,lit); col=mix(col,col*uDark,uStorm*0.7);
      if(uVortex.z>0.0){
        float wall=smoothstep(uVortex.w*7.0,uVortex.w*1.0,vr); col*=1.0-wall*0.45*uVortex.z;       // darker funnel wall
        float arms=0.5+0.5*sin(atan(vd.y,vd.x)*3.0-log(vr+1.0)*4.2+uTime*0.4);                      // three logarithmic spiral arms
        col*=1.0-0.38*uVortex.z*arms*smoothstep(uVortex.w*8.0,uVortex.w*1.4,vr)*smoothstep(uVortex.w*0.7,uVortex.w*1.4,vr);
        col+=uTop0*0.35*uVortex.z*(1.0-arms)*smoothstep(uVortex.w*6.0,uVortex.w*1.5,vr)*smoothstep(uVortex.w*0.9,uVortex.w*1.6,vr);
        float eye=1.0-smoothstep(uVortex.w*0.5,uVortex.w*1.7,vr); col=mix(col,vec3(1.0,0.78,0.38)*1.35,eye*uVortex.z);   // golden light from the depths
      }
      float d=length(vW.xz-uCam.xz); float fog=1.0-exp(-d*0.00013); col=mix(col,uFogC*mix(1.0,0.55,uStorm),clamp(fog,0.0,1.0));
      gl_FragColor=vec4(col,1.0); }` }));
  sea.rotation.x = -Math.PI / 2; sea.position.y = CLOUD_TOP; sea.renderOrder = -5;
  // rolling mist: a translucent layer above
  const mist = new T.Mesh(new T.PlaneGeometry(20000, 20000), new T.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, vertexShader: vs, fragmentShader: `
    varying vec3 vW; uniform float uTime,uStorm; uniform int uOct; uniform vec3 uCam,uMist0,uMist1; ${NOISE}
    void main(){
      vec2 p=vW.xz*0.0011; float n=fbm(p+vec2(uTime*0.03,-uTime*0.02),uOct>3?3:2);
      float a=smoothstep(0.42,0.78,n)*0.42; float d=length(vW.xz-uCam.xz); a*=1.0-smoothstep(5000.0,11000.0,d);
      gl_FragColor=vec4(mix(uMist0,uMist1,uStorm),a); }` }));
  mist.rotation.x = -Math.PI / 2; mist.position.y = CLOUD_TOP + 55; mist.renderOrder = -4;
  return { sea, mist, uniforms };
}

/* Push a theater look into the cloud-sea uniforms. */
export function applySeaLook(u, L) {
  const s = L.sea;
  u.uShade0.value.set(...s.shade0); u.uShade1.value.set(...s.shade1); u.uTop0.value.set(...s.top0); u.uTop1.value.set(...s.top1);
  u.uFogC.value.set(...s.fog); u.uMist0.value.set(...s.mist0); u.uMist1.value.set(...s.mist1); u.uDark.value.set(...s.dark);
}
