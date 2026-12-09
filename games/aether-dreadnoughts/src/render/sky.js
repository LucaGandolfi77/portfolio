/* Golden-sunset / stormy-brass sky dome and the animated GLSL cloud sea with rolling mist. */
import * as T from '../../vendor/three.js';
import { CLOUD_TOP } from '../sim/data.js';

const NOISE = `
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p,int oct){ float a=0.5,s=0.0; for(int i=0;i<6;i++){ if(i>=oct) break; s+=a*vn(p); p=p*2.03+vec2(17.1,9.7); a*=0.5; } return s; }`;

export function makeSky(sunDir) {
  const uniforms = { uTime: { value: 0 }, uStorm: { value: 0.25 }, uSun: { value: sunDir }, uFlash: { value: 0 } };
  const mat = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, uniforms,
    vertexShader: 'varying vec3 vD; void main(){ vD=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `varying vec3 vD; uniform float uTime,uStorm,uFlash; uniform vec3 uSun; ${NOISE}
    void main(){
      vec3 d=normalize(vD); float h=clamp(d.y,-0.2,1.0);
      vec3 gold=vec3(1.0,0.62,0.24), rose=vec3(0.86,0.38,0.30), zen=vec3(0.10,0.17,0.30), brass=vec3(0.36,0.27,0.18), storm=vec3(0.16,0.15,0.15);
      vec3 col=mix(gold,rose,smoothstep(0.0,0.22,h)); col=mix(col,zen,smoothstep(0.12,0.85,h));
      col=mix(col,mix(brass,storm,smoothstep(0.0,0.7,h)),uStorm*0.8);
      float sd=max(dot(d,normalize(uSun)),0.0); col+=vec3(1.0,0.75,0.4)*(pow(sd,8.0)*0.45+pow(sd,200.0)*1.8)*(1.0-uStorm*0.5);
      vec2 uv=d.xz/(h+0.25)*1.6; float c=fbm(uv*1.4+vec2(uTime*0.01,0.0),4); col=mix(col,col*0.55+vec3(0.18,0.1,0.06),smoothstep(0.45,0.8,c)*smoothstep(0.0,0.3,h)*(0.5+uStorm));
      col+=vec3(0.7,0.8,1.0)*uFlash*smoothstep(0.3,0.8,c)*0.6;
      gl_FragColor=vec4(col,1.0); }`
  });
  const m = new T.Mesh(new T.SphereGeometry(9000, 24, 16), mat); m.renderOrder = -10; m.frustumCulled = false;
  return { mesh: m, uniforms };
}

export function makeCloudSea() {
  const uniforms = { uTime: { value: 0 }, uOct: { value: 4 }, uStorm: { value: 0.25 }, uCam: { value: new T.Vector3() } };
  const common = { uniforms, depthWrite: true };
  const vs = 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }';
  const sea = new T.Mesh(new T.PlaneGeometry(20000, 20000), new T.ShaderMaterial({ ...common, vertexShader: vs, fragmentShader: `
    varying vec3 vW; uniform float uTime,uStorm; uniform int uOct; uniform vec3 uCam; ${NOISE}
    void main(){
      vec2 p=vW.xz*0.00045; vec2 w=vec2(fbm(p+vec2(uTime*0.012,0.0),3),fbm(p+vec2(5.2,uTime*0.01),3));
      float n=fbm(p*2.2+w*1.4+vec2(uTime*0.02,uTime*0.008),uOct);
      float lit=smoothstep(0.32,0.75,n);
      vec3 shade=mix(vec3(0.20,0.14,0.18),vec3(0.35,0.25,0.26),n); vec3 top=mix(vec3(1.0,0.72,0.42),vec3(0.95,0.52,0.36),n);
      vec3 col=mix(shade,top,lit); col=mix(col,col*vec3(0.62,0.58,0.56),uStorm*0.7);
      float d=length(vW.xz-uCam.xz); float fog=1.0-exp(-d*0.00013); col=mix(col,vec3(1.0,0.66,0.34)*mix(1.0,0.55,uStorm),clamp(fog,0.0,1.0));
      gl_FragColor=vec4(col,1.0); }` }));
  sea.rotation.x = -Math.PI / 2; sea.position.y = CLOUD_TOP; sea.renderOrder = -5;
  // rolling mist: a translucent layer above
  const mist = new T.Mesh(new T.PlaneGeometry(20000, 20000), new T.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, vertexShader: vs, fragmentShader: `
    varying vec3 vW; uniform float uTime,uStorm; uniform int uOct; uniform vec3 uCam; ${NOISE}
    void main(){
      vec2 p=vW.xz*0.0011; float n=fbm(p+vec2(uTime*0.03,-uTime*0.02),uOct>3?3:2);
      float a=smoothstep(0.42,0.78,n)*0.42; float d=length(vW.xz-uCam.xz); a*=1.0-smoothstep(5000.0,11000.0,d);
      gl_FragColor=vec4(mix(vec3(1.0,0.82,0.6),vec3(0.7,0.62,0.55),uStorm),a); }` }));
  mist.rotation.x = -Math.PI / 2; mist.position.y = CLOUD_TOP + 55; mist.renderOrder = -4;
  return { sea, mist, uniforms };
}
