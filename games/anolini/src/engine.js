/* Rendering: one soft material family, winter light through a window, real shadows. */
import {
  BufferAttribute, BufferGeometry, DataTexture, DepthTexture, DoubleSide, DynamicDrawUsage, FrontSide, GLSL3, Group, LinearFilter, LinearSRGBColorSpace, Matrix4, Mesh, NearestFilter,
  NoToneMapping, OrthographicCamera, PerspectiveCamera, RGBAFormat, Scene, ShaderMaterial, Sphere, UnsignedByteType, UnsignedIntType, Vector2, Vector3, Vector4, WebGLRenderTarget, WebGLRenderer
} from '../vendor/three.js';
export { BufferAttribute, DataTexture, LinearFilter, BufferGeometry, DynamicDrawUsage, Group, Mesh, Vector2, Vector3, Vector4 };

/* colours are written as people read them (#hex) and converted once */
export const hex = (h) => {
  const n = parseInt(h.slice(1), 16);
  return new Vector3(...[n >> 16, (n >> 8) & 255, n & 255].map((c) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)));
};
export const SUN = new Vector3(-0.6, 0.66, -0.46).normalize();
const SIDE = new Vector3(0, 1, 0).cross(SUN).normalize();
const UP = SUN.clone().cross(SIDE).normalize();

const shared = {
  uTime: { value: 0 }, uSun: { value: SUN }, uSide: { value: SIDE }, uUp: { value: UP }, uShadow: { value: null }, uShadowM: { value: new Matrix4() },
  uShadowTexel: { value: 1 / 1024 }, uPane: { value: new Vector4(0.2, -0.2, 1, 0) }, uSunCol: { value: new Vector3(2.62, 2.26, 1.84) },
  uSky: { value: new Vector3(0.76, 0.82, 0.92) }, uBounce: { value: new Vector3(0.66, 0.58, 0.50) }, uOcc: { value: Array.from({ length: 8 }, () => new Vector4(0, 0, 0, 0)) }, uEve: { value: 0 }, uOrg: { value: new Vector3() }, uLamp: { value: new Vector3(0, 1.4, 0) }, uRip: { value: Array.from({ length: 8 }, () => new Vector4()) }, uBoil: { value: 0 }
};
export const light = shared;

/* no graphics chip: known before the real canvas is opened, because four samples a pixel cannot be switched off later */
export const quality = { lite: false };
export function probe() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2'), x = gl?.getExtension('WEBGL_debug_renderer_info');
    quality.lite = Boolean(x) && /swiftshader|llvmpipe|software|basic render/i.test(gl.getParameter(x.UNMASKED_RENDERER_WEBGL));
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch { /* hidden by the browser */ }
}
const head = () => (quality.lite ? '#define LITE\n' : '');
const COMMON = /* glsl */`
precision highp float; precision highp sampler2D;
uniform float uTime, uShadowTexel, uEve, uBoil; uniform vec3 uOrg, uLamp; uniform vec4 uRip[8]; uniform vec3 uSun, uSide, uUp, uSunCol, uSky, uBounce; uniform sampler2D uShadow; uniform mat4 uShadowM; uniform vec4 uPane, uOcc[8];
in vec3 vP, vN; in vec2 vUv; in float vAo; in vec3 vL; flat in int vPaint; out vec4 outColor;
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float hash3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vnoise(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z); }
#ifdef LITE
float fbm(vec3 p){ return .22+.56*vnoise(p*1.3); }
#else
float fbm(vec3 p){ return vnoise(p)*.55+vnoise(p*2.1+7.)*.28+vnoise(p*4.3+3.)*.17; }
#endif
/* the window: two columns, two rows of panes, soft with distance */
float panes(vec2 q, float s){
  vec2 a=abs(q)-uPane.z*vec2(3.1,3.4); float o=(1.-smoothstep(-s,s,a.x))*(1.-smoothstep(-s,s,a.y));
  float bar=smoothstep(.12-s*.6,.12+s,abs(q.x-.15))*smoothstep(.10-s*.6,.10+s,abs(q.y+.75));
  return o*mix(1.,bar,.8);
}
float window(vec3 P){ P-=uOrg; return mix(.10,1.,panes(vec2(dot(P,uSide)-uPane.x,dot(P,uUp)-uPane.y),.34)); }
const vec2 DISC[16]=vec2[16](vec2(-.94,-.40),vec2(.95,-.77),vec2(-.09,-.93),vec2(.34,.29),vec2(-.92,.46),vec2(-.82,-.88),vec2(-.38,.28),vec2(.97,.10),
 vec2(.44,-.98),vec2(.54,-.47),vec2(-.26,-.42),vec2(.79,.19),vec2(-.24,1.),vec2(-.81,.91),vec2(.20,.79),vec2(.14,-.14));
float shade(vec3 P, vec3 N){
  vec4 s=uShadowM*vec4(P+N*.055,1.); vec3 c=s.xyz/s.w*.5+.5;
  if(c.x<.01||c.y<.01||c.x>.99||c.y>.99) return 1.;
#ifdef LITE
  float q=0.; for(int i=0;i<16;i+=4) q+=step(c.z-.002,texture(uShadow,c.xy+DISC[i]*.004).r); return q/4.;
#else
  float a=fract(52.98*fract(.06711*gl_FragCoord.x+.00584*gl_FragCoord.y))*6.283; mat2 R=mat2(cos(a),-sin(a),sin(a),cos(a));
  float zb=0., n=0.; float bias=.0016;
  for(int i=0;i<16;i+=2){ float d=texture(uShadow,c.xy+R*DISC[i]*.022).r; if(d<c.z-bias){ zb+=d; n++; } }
  if(n<.5) return 1.;
  float w=clamp((c.z-zb/n)*.30,.0012,.03), lit=0.;
  for(int i=0;i<16;i++) lit+=step(c.z-bias-w*.04,texture(uShadow,c.xy+R*DISC[i]*w).r);
  return lit/16.;
#endif
}
float occl(vec3 P, vec3 N){ float o=1.;
  for(int i=0;i<8;i++){ vec4 q=uOcc[i]; if(q.w<=0.) continue; vec3 d=q.xyz-P; float r=length(d.xz)/q.w; o*=1.-.42*(1.-smoothstep(.55,1.45,r))*step(P.y,q.y)*clamp(N.y,0.,1.); }
  return o; }
vec3 env(vec3 R, float rough){
  vec3 c=mix(uBounce*.75,uSky*.9,smoothstep(-.3,.7,R.y));
  float f=dot(R,uSun); if(f>.05){ vec2 q=vec2(dot(R,uSide),dot(R,uUp))/f*7.; c+=vec3(3.2,3.0,2.7)*panes(q,.25+rough*5.)*(1.-rough*.75); }
  return c; }
struct Surf{ vec3 alb; float rough, metal, wrap, sheen, ao; vec3 sss; };
vec3 lit(Surf s, vec3 N, vec3 P){
  vec3 V=normalize(cameraPosition-P); float nl=dot(N,uSun), nv=max(dot(N,V),.001);
  float w=window(P), sh=shade(P,N), sun=w*sh;
  float d=clamp((nl+s.wrap)/(1.+s.wrap),0.,1.); d*=d*.35+.65;
  float ao=s.ao*occl(P,N);
  vec3 amb=mix(uBounce,uSky,N.y*.5+.5)*(.55+.45*clamp(dot(N,uSun)*.5+.5,0.,1.))*ao;
  vec3 E=uSunCol*d*mix(sun,sqrt(sun),s.wrap*.5)+amb;
  vec3 c=s.alb*E*(1.-s.metal);
  c+=s.sss*s.alb*uSunCol*w*mix(sh,1.,.35)*pow(clamp(1.-abs(nl-.1),0.,1.),2.)*.35;
  float fr=pow(1.-nv,5.); vec3 F0=mix(vec3(.04),s.alb,s.metal), F=F0+(max(vec3(1.-s.rough),F0)-F0)*fr;
  c+=env(reflect(-V,N),s.rough)*(1.+s.metal*.45)*F*mix(1.,.35,s.rough)*mix(ao,1.,.3)*mix(.45+.55*sun,1.,s.metal*.5);
  vec3 H=normalize(V+uSun); float a=s.rough*s.rough+.01, nh=max(dot(N,H),0.), q=nh*nh*(a*a-1.)+1.;
  c+=uSunCol*sun*F*a*a/(3.14*q*q)*.25/max(.25,nv)*step(0.,nl);
  c+=s.sheen*pow(1.-nv,2.5)*(amb+uSunCol*sun*.3)*s.alb;
  if(uEve>0.){ vec3 l=uLamp-P; float r2=dot(l,l); l/=sqrt(r2); float k=clamp((dot(N,l)+.35)/1.35,0.,1.)/(1.+r2*.045); c=c*mix(vec3(1.),vec3(.46,.46,.58),uEve)+s.alb*(1.-s.metal*.6)*vec3(2.5,1.42,.62)*k*uEve*s.ao*(.45+.55*sh); c+=s.alb*(1.-s.metal*.5)*vec3(.62,.40,.25)*(.35+.65*clamp(dot(N,vec3(-.35,.5,.79)),0.,1.))*uEve*s.ao; }
  return c; }
vec3 finish(vec3 c){ c*=.62; float pk=max(c.r,max(c.g,c.b)); vec3 k=c*(c*2.2+.07)/(c*(c*2.02+.66)+.105); float pt=pk*(pk*2.2+.07)/(pk*(pk*2.02+.66)+.105); c=mix(k,c*pt/max(pk,1e-4),.62); c=clamp(c,0.,1.); c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,.94); c=mix(12.92*c,1.055*pow(max(c,vec3(.0031)),vec3(1./2.4))-.055,step(.0031308,c)); return c+(hash(gl_FragCoord.xy)-.5)/255.; }
`;
const VERT = /* glsl */`
in float ao; in float paint; out vec3 vP, vN, vL; out vec2 vUv; out float vAo; flat out int vPaint;
void main(){ vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz; vL=position; vN=normalize(mat3(modelMatrix)*normal); vUv=uv; vAo=ao; vPaint=int(paint+.5); gl_Position=projectionMatrix*viewMatrix*p; }`;

const BODY = {
  plain: `Surf s=Surf(vPaint==0?mix(uPal[0],uPal[4],smoothstep(.50,.72,fbm(vL*13.))*uSpeck):uPal[vPaint],uMat[vPaint].x,uMat[vPaint].y,.12,uMat[vPaint].z,vAo,vec3(uMat[vPaint].w)); s.alb*=.94+.12*fbm(vL*5.); vec3 N=normalize(vN); if(dot(N,cameraPosition-vP)<0.)N=-N;`,
  wood: `vec3 q=(vPaint==1?vL.zyx:vL)*vec3(.55,3.,6.5)+vec3(0.,0.,floor(vL.z*1.17)*3.1); float g=fbm(q+fbm(q*.6)*1.4), f=vnoise(q*vec3(3.,4.,9.));
    Surf s=Surf(uPal[vPaint]*mix(.74,1.16,smoothstep(.22,.74,g))*(.95+.1*f),uMat[vPaint].x,0.,.1,.0,vAo,vec3(0.)); vec3 N=normalize(vN);
    s.alb=mix(s.alb,vec3(.86,.82,.74),uDust*smoothstep(.38,.98,fbm(vL*vec3(5.,5.,7.)+4.)*.72+fbm(vL*24.)*.34)*(1.-smoothstep(1.,2.3,length(vP.xz*vec2(.85,1.1))))*step(.5,N.y)*.75);`,
  cloth: `vec2 u=vUv; vec3 N=normalize(vN); if(N.y<0.)N=-N; vec3 a=uPal[0]; float th=sin(u.x*900.)*sin(u.y*900.);
    vec2 k=abs(fract(u*uPat.y+.25)-.5)*2., e=fwidth(u*uPat.y)*2.; vec2 b=smoothstep(.5-e,.5+e,k);
    if(uPat.x<.5) a=mix(a,uPal[1],(b.x+b.y)*.5); else if(uPat.x<1.5){ u.x=uPat.y<1.5?u.x:fract(u.x*uPat.y); float st=smoothstep(.0,.02,abs(u.x-.5)-.36)*smoothstep(0.,.02,.445-abs(u.x-.5)); a=mix(a,uPal[1],st*.85); a=mix(a,uPal[2],smoothstep(.46,.465,abs(u.x-.5))*smoothstep(.485,.48,abs(u.x-.5))); }
    else { vec2 g=abs(fract(u*uPat.y)-.5); float l=max(smoothstep(.47,.485,g.x),smoothstep(.47,.485,g.y)); a=mix(a,uPal[1],l*.75); vec2 c=fract(u*uPat.y+.5)-.5; a=mix(a,uPal[2],1.-smoothstep(.07,.09,length(c))); }
    float hem=min(min(vUv.x,1.-vUv.x),min(vUv.y,1.-vUv.y)); a*=1.-.10*smoothstep(.004,.0,abs(hem-.018));
    Surf s=Surf(a*(.97+.03*th),.95,0.,.25,.35,vAo,vec3(.1));`,
  /* the dough: from shaggy to silky, thin enough to let the wood through */
  dough: `vec3 N=normalize(vN); if(dot(N,cameraPosition-vP)<0.)N=-N; float n=fbm(vL*vec3(4.,6.,4.)+2.), m=fbm(vL*11.);
    vec3 a=mix(uPal[0],uPal[1],smoothstep(.34,.62,n)*(1.-uKnead)); a=mix(a,uPal[1],smoothstep(.62,.8,m)*.35*(1.-uKnead*.7)); a*=.96+.08*vnoise(vL*30.); a*=mix(vec3(1.),vec3(1.03,.985,.95)*(.93+.12*fbm(vec3(vL.x*1.3,2.,vL.z*9.))),1.-smoothstep(.1,.4,vPaintF)); a=mix(a,vec3(.97,.93,.86),smoothstep(.45,1.,fbm(vL*vec3(5.,1.,8.)+9.)*.7+fbm(vL*22.)*.34)*.34*uKnead);
    float thin=clamp(1.-vPaintF/.075,0.,1.); a=mix(a,vec3(.66,.40,.20),thin*.38); N=normalize(N+(vec3(vnoise(vL*17.),0.,vnoise(vL*17.+9.))-.5)*vec3(1.,0.,1.)*.16*(1.-uKnead*.75));
    for(int i=0;i<6;i++){ vec4 h=uHole[i]; if(h.w>0.){ vec2 d=vL.xz-h.xy; if(h.w<1.5? length(d)<h.z : (h.w<2.5 ? length(d)<h.z && d.y>-.06 : abs(d.x)<h.z)) discard; } }
    Surf s=Surf(a,.58,0.,.22,.25,vAo,vec3(1.,.66,.34)*.55);`,
  /* broth or water: ripples of the finger, small boiling, golden drops, the window mirrored on top */
  broth: `vec2 g=vec2(0.); for(int i=0;i<8;i++){ vec4 r=uRip[i]; if(r.w<=0.) continue; vec2 d=vP.xz-r.xy; float l=length(d)+.001, t=uTime-r.z; float a=r.w*exp(-t*1.5)*exp(-pow((l-t*1.1)*3.2,2.)); g+=d/l*sin((l-t*1.1)*17.)*a; }
    vec3 q=vec3(vP.xz*3.,uTime*.55); g+=(vec2(vnoise(q),vnoise(q+31.))-.5)*(.05+.16*uBoil); q=vec3(vP.xz*8.,uTime*1.6); g+=(vec2(vnoise(q),vnoise(q+17.))-.5)*.16*uBoil;
    vec3 N=normalize(vec3(-g.x,1.,-g.y)); vec2 c2=vP.xz*3.4+g*.4+vec2(0.,uTime*.03), id=floor(c2); float drop_=0.;
    for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++){ vec2 o=id+vec2(i,j); vec2 h=vec2(hash(o+uOrg.xz*.0),hash(o+7.7)); float rr=.10+.24*h.x*h.y; float d=length(c2-o-.2-.6*h); drop_=max(drop_,smoothstep(rr,rr-.05,d)*(.35+.65*smoothstep(rr-.12,rr-.02,d))); }
    Surf s=Surf(mix(uPal[0],uPal[1],drop_*uSpeck),.06,0.,.3,0.,vAo,vec3(0.)); alpha=mix(uMat[0].w,.96,drop_*uSpeck*.45); vec3 V=normalize(cameraPosition-vP); alpha=max(alpha,pow(1.-max(dot(N,V),0.),3.));`,
  flour: `float h=vAo*2.; vec3 N=normalize(vN); float edge=vnoise(vP*vec3(38.,1.,38.))*.045+.004; if(h<edge) discard;
    float e=vUv.x, w=vUv.y, l=fbm(vP*vec3(9.,3.,9.)); vec3 a=mix(uPal[0],uPal[1],smoothstep(.02,.75,e+(l-.5)*.5*e)); a=mix(a,uPal[2],w);
    N=normalize(N+(vec3(vnoise(vP*26.),0.,vnoise(vP*26.+5.))-.5)*.34*(1.-w)); float g=w;
    Surf s=Surf(a*(1.-.05*vnoise(vP*60.)*(1.-w)),mix(.95,.16,g),0.,mix(.4,.2,g),.15,1.-.25*smoothstep(.3,0.,h)*(1.-w),vec3(.5,.4,.25)*(.3+w));`
};
const cache = new Map();
export function material(kind, pal, mat = [], extra = {}) {
  const P = pal.map(hex); while (P.length < 8) P.push(P[P.length - 1]);
  const M = Array.from({ length: 8 }, (_, i) => new Vector4(...(mat[i] || mat[0] || [0.6, 0, 0, 0])));
  const dough = kind === 'dough';
  const m = new ShaderMaterial({
    glslVersion: GLSL3, side: ['cloth', 'plain', 'dough'].includes(kind) ? DoubleSide : FrontSide,
    vertexShader: dough ? VERT.replace('out float vAo;', 'out float vAo; out float vPaintF;').replace('vPaint=int(paint+.5);', 'vPaint=0; vPaintF=paint;') : VERT,
    fragmentShader: head() + COMMON + (dough ? 'in float vPaintF;' : '') + `uniform vec3 uPal[8]; uniform vec4 uMat[8], uHole[6]; uniform vec2 uPat; uniform float uKnead, uDust, uSpeck, uGlow; void main(){ float alpha=1.; ${BODY[kind]} vec3 c=lit(s,N,vP); c+=uGlow*(vPaint==1?1.:0.)*uPal[1]; outColor=vec4(finish(c),alpha); }`,
    transparent: kind === 'broth', depthWrite: kind !== 'broth',
    uniforms: { ...shared, uPal: { value: P }, uMat: { value: M }, uPat: { value: new Vector2(0, 9) }, uKnead: { value: 0 }, uDust: { value: 0 }, uSpeck: { value: 0 }, uGlow: { value: 0 }, uHole: { value: Array.from({ length: 6 }, () => new Vector4()) }, ...extra }
  });
  cache.set(m, 1);
  return m;
}
export const raw = (vertexShader, fragmentShader, uniforms, opts = {}) => new ShaderMaterial({ glslVersion: GLSL3, vertexShader, fragmentShader: head() + COMMON + fragmentShader, uniforms: { ...shared, ...uniforms }, ...opts });

export const geo = {};
export async function loadModels(url) {
  const res = await fetch(url); if (!res.ok) throw new Error(`models ${res.status}`);
  const buf = await res.arrayBuffer(), n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), base = 4 + n;
  for (const [name, h] of Object.entries(head)) {
    const v = new DataView(buf, base + h.at), pos = new Float32Array(h.v * 3), nor = new Float32Array(h.v * 3), uv = new Float32Array(h.v * 2), ao = new Float32Array(h.v), paint = new Float32Array(h.v);
    for (let i = 0; i < h.v; i++) {
      const o = i * 16;
      for (let k = 0; k < 3; k++) { pos[i * 3 + k] = h.min[k] + v.getUint16(o + k * 2, true) / 65535 * h.size[k]; nor[i * 3 + k] = v.getInt8(o + 8 + k) / 127; }
      ao[i] = v.getUint8(o + 6) / 255; paint[i] = v.getUint8(o + 7); uv[i * 2] = h.uv[0] + v.getUint16(o + 12, true) / 65535 * h.uv[1]; uv[i * 2 + 1] = h.uv[0] + v.getUint16(o + 14, true) / 65535 * h.uv[1];
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('normal', new BufferAttribute(nor, 3)); g.setAttribute('uv', new BufferAttribute(uv, 2)); g.setAttribute('ao', new BufferAttribute(ao, 1)); g.setAttribute('paint', new BufferAttribute(paint, 1));
    g.setIndex(new BufferAttribute(new Uint16Array(buf, base + h.at + h.v * 16, h.i), 1));
    geo[name] = g;
  }
}
/* a grid the game bends itself: dough, flour, broth */
export function grid(nu, nv, index) {
  const g = new BufferGeometry(), n = nu * nv, a = (name, k) => { const b = new BufferAttribute(new Float32Array(n * k), k); b.setUsage(DynamicDrawUsage); g.setAttribute(name, b); return b.array; };
  const out = { g, pos: a('position', 3), nor: a('normal', 3), uv: a('uv', 2), ao: a('ao', 1), paint: a('paint', 1) };
  g.setIndex(new BufferAttribute(new Uint16Array(index), 1)); g.boundingSphere = new Sphere(new Vector3(), 99);
  out.touch = () => { for (const k of ['position', 'normal', 'uv', 'ao', 'paint']) g.attributes[k].needsUpdate = true; };
  return out;
}
export function plane(w, d, y = 0) {
  const q = grid(2, 2, [0, 2, 1, 1, 2, 3]);
  for (let i = 0; i < 4; i++) { const x = i & 1, z = i >> 1; q.pos.set([(x - 0.5) * w, y, (z - 0.5) * d], i * 3); q.nor.set([0, 1, 0], i * 3); q.uv.set([x, z], i * 2); q.ao[i] = 1; }
  return q.g;
}

/* a round surface */
export function disc(r, rings = 10, sec = 56) {
  const ix = []; for (let i = 0; i < rings - 1; i++) for (let j = 0; j < sec; j++) { const a = i * (sec + 1) + j, b = a + sec + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  const q = grid(rings, sec + 1, ix); for (let i = 0; i < rings; i++) for (let j = 0; j <= sec; j++) { const k = i * (sec + 1) + j, a = j / sec * 6.28319, l = r * i / (rings - 1); q.pos.set([l * Math.cos(a), 0, l * Math.sin(a)], k * 3); q.nor[k * 3 + 1] = 1; q.ao[k] = i === rings - 1 ? 0.6 : 1; }
  return q.g;
}
export class Stage {
  constructor(canvas) {
    const r = this.r = new WebGLRenderer({ canvas, antialias: !quality.lite, powerPreference: 'high-performance' });
    r.outputColorSpace = LinearSRGBColorSpace; r.toneMapping = NoToneMapping; r.setClearColor(0xe9e2d6, 1);
    this.scene = new Scene(); this.cam = new PerspectiveCamera(20, 1, 1, 80);
    const size = 1024, t = new DepthTexture(size, size, UnsignedIntType); t.minFilter = t.magFilter = NearestFilter;
    this.rt = new WebGLRenderTarget(size, size, { depthTexture: t, format: RGBAFormat, type: UnsignedByteType, minFilter: NearestFilter, magFilter: NearestFilter });
    shared.uShadow.value = t; shared.uShadowTexel.value = 1 / size;
    this.lcam = new OrthographicCamera(-5.4, 5.4, 5.4, -5.4, 1, 26); this.lcam.layers.set(1);
    this.depthMat = new ShaderMaterial({ glslVersion: GLSL3, side: DoubleSide, uniforms: { uHole: { value: Array.from({ length: 6 }, () => new Vector4()) } }, vertexShader: 'out vec3 vP; void main(){ vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
      /* where the sheet has been cut the sun reaches the board */
      fragmentShader: `precision highp float; in vec3 vP; out vec4 c; uniform vec4 uHole[6]; void main(){ if(vP.y<.62) for(int i=0;i<6;i++){ vec4 h=uHole[i]; if(h.w>0.){ vec2 d=vP.xz-h.xy; if(h.w<1.5?length(d)<h.z:abs(d.x)<h.z&&abs(d.y)<1.2) discard; } } c=vec4(1.); }`, colorWrite: false });
    this.view = { x: 0, z: 0, y: 0, el: 60, w: 5, d: 5, h: 0.9 }; this.goal = { ...this.view }; this.free = null; this.dpr = 1;
  }
  resize(w, h, free, dpr) {
    this.w = w; this.h = h; this.free = free; this.dpr = dpr; this.r.setPixelRatio(dpr); this.r.setSize(w, h, false); this.place();
  }
  look(v, now) { Object.assign(this.goal, { h: 0.9 }, v); if (now) { Object.assign(this.view, this.goal); this.place(); } }
  /* frame a box of table (w by d) inside the free part of the screen */
  place() {
    if (!this.free) return;
    const v = this.view, f = this.free, c = this.cam, el = v.el * Math.PI / 180, t = Math.tan(c.fov * Math.PI / 360);
    const ppu = Math.min(f.w / v.w, f.h / (v.d * Math.sin(el) + (v.h || 0.9) * Math.cos(el))), dist = this.h / (2 * t * ppu);
    c.aspect = this.w / this.h; c.near = Math.max(0.5, dist - 14); c.far = dist + 40;
    c.position.set(v.x, v.y + Math.sin(el) * dist, v.z + Math.cos(el) * dist); c.lookAt(v.x, v.y, v.z);
    c.setViewOffset(this.w, this.h, this.w / 2 - (f.x + f.w / 2), this.h / 2 - (f.y + f.h / 2), this.w, this.h); c.updateMatrixWorld();
    const L = this.lcam; L.position.set(v.x, 0, v.z - 0.3).addScaledVector(SUN, 13); L.lookAt(v.x, 0, v.z - 0.3); L.updateMatrixWorld(); L.updateProjectionMatrix();
    shared.uOrg.value.set(Math.round(v.x / 14) * 14, 0, 0); shared.uShadowM.value.multiplyMatrices(L.projectionMatrix, L.matrixWorldInverse);
  }
  /* eases the camera; true while it is still moving */
  ease(dt, still) {
    let moving = false; const k = still ? 1 : 1 - Math.exp(-dt * 3.2);
    for (const q in this.goal) { const d = this.goal[q] - this.view[q]; if (Math.abs(d) > 0.002) { this.view[q] += d * k; moving = true; } else this.view[q] = this.goal[q]; }
    if (moving) this.place();
    return moving;
  }
  render() {
    const r = this.r, s = this.scene;
    s.overrideMaterial = this.depthMat; r.setRenderTarget(this.rt); r.clear(); r.render(s, this.lcam);
    s.overrideMaterial = null; r.setRenderTarget(null); r.render(s, this.cam);
  }
  /* screen pixels to the horizontal plane at height y */
  point(px, py, y) {
    const c = this.cam, p = new Vector3(px / this.w * 2 - 1, 1 - py / this.h * 2, 0.5).unproject(c).sub(c.position), k = (y - c.position.y) / p.y;
    return { x: c.position.x + p.x * k, z: c.position.z + p.z * k };
  }
  /* screen pixels to a wall at depth z */
  wall(px, py, z) { const c = this.cam, p = new Vector3(px / this.w * 2 - 1, 1 - py / this.h * 2, 0.5).unproject(c).sub(c.position), k = (z - c.position.z) / p.z; return { x: c.position.x + p.x * k, y: c.position.y + p.y * k }; }
  screen(x, y, z) { const p = new Vector3(x, y, z).project(this.cam); return { x: (p.x + 1) / 2 * this.w, y: (1 - p.y) / 2 * this.h }; }
}
export function put(parent, geometry, mat, { at = [0, 0, 0], ry = 0, k = 1, cast = true } = {}) {
  const m = new Mesh(geometry, mat); m.position.set(...at); m.rotation.y = ry; m.scale.setScalar(k); if (cast) m.layers.enable(1); m.frustumCulled = false; parent.add(m); return m;
}
