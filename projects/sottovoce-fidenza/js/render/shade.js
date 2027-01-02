/** One light for the whole town: sun, sky, street lamps, fog, wet stone. Every material shares these chunks and uniforms. */
import { REGION as R } from '../data/region.js';
import { WALL, GROUND } from '../data/layers.js';
import { Vector2, Vector3, Vector4, Color, Matrix4 } from '../../vendor/three.js';

export const U = {
  uSun: { value: new Vector3(0.4, 0.3, 0.6) }, uSunCol: { value: new Vector3(3, 2.4, 1.6) }, uZen: { value: new Vector3(0.3, 0.45, 0.75) }, uHor: { value: new Vector3(0.8, 0.75, 0.68) }, uBounce: { value: new Vector3(0.3, 0.26, 0.2) },
  uFog: { value: new Vector3(0.7, 0.72, 0.74) }, uFogD: { value: 0.0012 }, uFogH: { value: 60 }, uWet: { value: 0 }, uNight: { value: 0 }, uTime: { value: 0 }, uExp: { value: 1 }, uFrost: { value: 0 }, uGreen: { value: 1 }, uSat: { value: 1 },
  uGrid: { value: null }, uShade: { value: null }, uLamp: { value: null }, uSurf: { value: null }, uWall: { value: null }, uGround: { value: null },
  uRegion: { value: new Vector4(R.x0, R.z0, 1 / (R.x1 - R.x0), 1 / (R.z1 - R.z0)) },
  uLeaf: { value: null }, uLeafA: { value: new Vector3(0.3, 0.4, 0.15) }, uLeafB: { value: new Vector3(0.4, 0.5, 0.2) }, uLeafK: { value: 1 },
  uShMap: { value: null }, uShMat: { value: new Matrix4() }, uShOn: { value: 1 }, uShC: { value: new Vector3() }, uShR: { value: 40 }, uShTex: { value: new Vector2(1 / 2048, 1 / 2048) }, uDark: { value: new Color(0, 0, 0) }, uBeam: { value: new Vector4(0, 0, 0, 0) }, uPL: { value: new Vector4() }, uPR: { value: new Vector4() }, uPB: { value: new Vector4() }, uPF: { value: 0.55 }, uBeamD: { value: new Vector3(0, 0, -1) }, uEnv: { value: null }, uEnvP: { value: new Vector4(0, 0, 0, 0) }, uRich: { value: 0 },
};
export const LIGHT = /* glsl */`
precision highp float; precision highp sampler2DArray; precision highp sampler2DShadow;
uniform vec3 uSun,uSunCol,uZen,uHor,uBounce,uFog,uShC; uniform float uFogD,uFogH,uWet,uNight,uTime,uExp,uFrost,uGreen,uSat,uShOn,uShR; uniform vec2 uShTex; uniform vec4 uRegion;
uniform vec4 uBeam,uEnvP; uniform vec3 uBeamD; uniform sampler2D uEnv; uniform float uRich; uniform sampler2D uGrid,uShade,uLamp; uniform sampler2DShadow uShMap; uniform mat4 uShMat;
vec3 sky(vec3 d){ float h=max(d.y,0.); vec3 c=mix(uHor,uZen,1.-exp(-h*3.2)); float s=max(dot(d,uSun),0.); c+=uSunCol*(0.05*pow(s,6.)+0.10*pow(s,40.))*smoothstep(-.12,.05,uSun.y); return c; }
float shadowAt(vec3 p,vec3 n){
  vec2 uv=(p.xz+n.xz*2.1-uRegion.xy)*uRegion.zw; float top=texture(uShade,uv).r*64.; float far=smoothstep(top-.9,top+.9,p.y+.25); if(top<.3)far=1.;
  float d=max(abs(p.x-uShC.x),abs(p.z-uShC.z)); float k=smoothstep(uShR*.96,uShR*.72,d)*uShOn; if(k<=0.)return far;
  vec4 q=uShMat*vec4(p+n*.055,1.); vec3 c=q.xyz*.5+.5; float s=0.;
  s+=texture(uShMap,vec3(c.xy+uShTex*vec2(-.7,-.3),c.z)); s+=texture(uShMap,vec3(c.xy+uShTex*vec2(.7,.3),c.z)); s+=texture(uShMap,vec3(c.xy+uShTex*vec2(-.3,.7),c.z)); s+=texture(uShMap,vec3(c.xy+uShTex*vec2(.3,-.7),c.z));
  return mix(far,s*.25,k); }
vec3 lin(vec3 c){ return c*c*(c*.305306011+.682171111)+c*.012522878; }
/* The houses around, as drawn by mirror.js: four sides in a row. Returns light before tone mapping, and how much of it is house and not sky. w: 1 near you, 0 far away. */
vec4 around(vec3 p,vec3 r,float lod,out float w){ vec3 q=p-uEnvP.xyz; w=smoothstep(44.,30.,length(q)); if(w<=0.)return vec4(0.); float b=dot(q,r); vec3 d=q+r*(sqrt(max(b*b-dot(q,q)+2025.,0.))-b); bool ex=abs(d.x)>abs(d.z); float m=ex?abs(d.x):abs(d.z),u=ex?d.z/d.x:-d.x/d.z,v=d.y/m,i=ex?(d.x>0.?1.:3.):(d.z<0.?0.:2.);
  float e=.004*exp2(lod); vec4 t=textureLod(uEnv,vec2((i+clamp(u*.5+.5,e,1.-e))*.25,clamp(v*.5+.5,e,1.-e)),lod); t.a*=1.-smoothstep(.9,1.08,v); vec3 y=min(lin(t.rgb/max(t.a,.01)*step(.01,t.a)),.97),A=2.51-2.43*y,B=.03-.59*y; return vec4((sqrt(B*B+.56*A*y)-B)/(2.*A)/uExp,t.a); }
/* a: colour (linear), n: normal, ao: hand-made shade, gl: gloss 0..1, f0: mirror strength */
vec3 lit(vec3 a,vec3 n,vec3 gn,vec3 p,float ao,float gl,float f0){
  vec3 v=normalize(cameraPosition-p); vec2 uv=(p.xz+gn.xz*1.4-uRegion.xy)*uRegion.zw; float open=texture(uGrid,uv).g; float edge=step(0.,uv.x)*step(0.,uv.y)*step(uv.x,1.)*step(uv.y,1.); open=mix(1.,open,edge);
  float up=clamp(p.y/13.,0.,1.); open=mix(open,1.,up*up*.85+.0); open=max(open,smoothstep(.55,.95,gn.y)*step(3.,p.y));
  float nl=dot(n,uSun), sh=nl>0.&&uSun.y>-.02?shadowAt(p,gn):0.; vec3 sun=uSunCol*max(nl,0.)*sh;
  float hemi=n.y*.5+.5; vec3 amb=mix(uBounce*(.35+.65*open),mix(uHor,uZen,.45)*open*(.74+.36*hemi),smoothstep(0.,1.,.25+hemi*.75))*ao; amb+=mix(uBounce,vec3(dot(uBounce,vec3(.33))),.5)*(1.-open)*.5*ao;
  vec3 c=a*(sun*(.55+.45*ao)+amb);
  float moon=smoothstep(.45,1.,uNight); if(moon>0.)c+=a*moon*ao*(.45+.55*open)*(vec3(.030,.037,.056)*(.6+.4*hemi)+vec3(.030,.038,.056)*max(dot(n,vec3(-.43,.78,.45)),0.));   /* never pitch dark: a little moon, and the glow of the town */
  if(uNight>0.){ vec3 l=texture(uLamp,(p.xz+gn.xz*.9-uRegion.xy)*uRegion.zw).rgb; float hy=p.y<3.6?1.:exp(-(p.y-3.6)*.42); c+=a*l*uNight*hy*(.45+.55*max(gn.y,.35))*3.4*ao; if(uBeam.w>0.){ vec3 b=p-uBeam.xyz; float bl=length(b); b/=bl; float k=dot(b,uBeamD); c+=a*vec3(1.,.80,.50)*uBeam.w*(smoothstep(.86,.985,k)+.10*smoothstep(.3,.9,k))*(.35+.65*max(dot(n,-b),0.))*14./(3.+bl*bl*.30)*uNight; } }
  vec3 r=reflect(-v,n); float turnsFast=clamp(log2(length(fwidth(r))*48.+.01),0.,4.); float fr=f0+(1.-f0)*pow(1.-max(dot(n,v),0.),5.); if(gl>.01){ vec3 rs=sky(vec3(r.x,abs(r.y)+.02,r.z)); float lowr=clamp(r.y*1.6+.1,0.,1.); vec3 env=mix(uBounce*.55+a*.12*uSunCol,rs,mix(open,1.,up)*lowr); if(uEnvP.w>0.&&gl>.3){ float w; vec4 e=around(p,r,max(3.6*(1.-smoothstep(.4,.9,gl)),turnsFast),w); env=mix(env,mix(r.y<0.?env:rs,e.rgb,e.a),w*smoothstep(.3,.6,gl)); } if(uNight>0.)env+=texture(uLamp,(p.xz+r.xz*2.5-uRegion.xy)*uRegion.zw).rgb*uNight*1.6; c=mix(c,env,clamp(fr*gl,0.,.95)); vec3 h=normalize(v+uSun); c+=uSunCol*sh*pow(max(dot(n,h),0.),mix(12.,420.,gl*gl))*gl*gl*fr*6.*step(0.,uSun.y); }
  return c; }
vec3 fog(vec3 c,vec3 p){ vec3 d=p-cameraPosition; float l=length(d); d/=l; float hh=exp(-max(p.y,0.)/uFogH); float t=1.-exp(-l*uFogD*mix(.35,1.,hh)-max(0.,l-900.)*.0007); float s=max(dot(d,uSun),0.); vec3 f=uFog+uSunCol*(.045*pow(s,4.)+.05*pow(s,22.))*smoothstep(-.1,.06,uSun.y); if(uNight>0.)f+=texture(uLamp,(mix(cameraPosition.xz,p.xz,.6)-uRegion.xy)*uRegion.zw).rgb*uNight*clamp(uFogD*26.,0.,.55); return mix(c,f,t); }
vec3 tone(vec3 c){ c*=uExp; float g=dot(c,vec3(.2126,.7152,.0722)); c=max(mix(vec3(g),c,uSat),0.); c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=clamp(c,0.,1.); return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); }
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
`;
const W = WALL, arr = (o, k) => Object.values(o).map((q) => q[k].toFixed(3)).join(',');
export const WALL_VERT = /* glsl */`
in vec4 aCol; in vec4 aDat; out vec3 vP; out vec3 vN; out vec2 vUv; out vec4 vC; flat out vec4 vD;
#ifdef INST
in vec4 aPos; in vec4 aTint; uniform float uTime;
#endif
#if defined(HERO)||defined(PEOPLE)||defined(CAR)
void rx(inout vec3 p,inout vec3 n,vec2 o,float a){ float c=cos(a),s=sin(a); vec2 q=p.yz-o; p.yz=o+vec2(q.x*c-q.y*s,q.x*s+q.y*c); n.yz=vec2(n.y*c-n.z*s,n.y*s+n.z*c); }
void ry(inout vec3 p,inout vec3 n,vec2 o,float a){ float c=cos(a),s=sin(a); vec2 q=p.xz-o; p.xz=o+vec2(q.x*c+q.y*s,-q.x*s+q.y*c); n.xz=vec2(n.x*c+n.z*s,-n.x*s+n.z*c); }
#endif
#if defined(HERO)||defined(PEOPLE)
/* One skin over the joints: how far each corner follows the next bone depends on its height at rest. Hips .93, knees .50, ankles .08, shoulders 1.37, elbows 1.11.
   Below the waist cloth follows the leg on its side; between the legs (and across a skirt) it takes something from both. Part 15 is carried on the back. */
void limbs(inout vec3 p,inout vec3 n,int part,vec4 L,vec4 R,float flat_,float lean){ vec3 r=p; bool left=part<9?(part&1)==1:r.x<0.; vec4 q=left?L:R; const vec2 H=vec2(.93,0.);
  if(part>=5&&part<9){ rx(p,n,vec2(1.11,.010),q.w*smoothstep(1.165,1.055,r.y)); rx(p,n,vec2(1.37,0.),q.z); rx(p,n,H,-lean); return; }
  if(part==15){ rx(p,n,H,-lean); return; }
  float side=smoothstep(-.11,.11,r.x), mid=part==0?1.:smoothstep(.70,.86,r.y)*(1.-smoothstep(.02,.10,abs(r.x))), hip=mix(q.x,mix(L.x,R.x,side),mid), w=smoothstep(1.,.80,r.y);
  if(part>0){ rx(p,n,vec2(.08,.005),-(q.x-q.y)*flat_*smoothstep(.125,.07,r.y)); rx(p,n,vec2(.50,0.),-q.y*smoothstep(.575,.425,r.y)); }
  rx(p,n,H,hip*w); rx(p,n,H,-lean*smoothstep(.86,1.02,r.y)); }
#endif
#ifdef HERO
uniform vec4 uPL,uPR,uPB; uniform float uPF;   /* the traveller seen from outside: joints computed in body.js */
void pose(inout vec3 p,inout vec3 n,int part){ if(part>=5&&part<9)p.x+=((part&1)==1?-1.:1.)*uPB.w*clamp((1.37-p.y)/.5,0.,1.); limbs(p,n,part,uPL,uPR,uPF,uPB.x); p.yz+=uPB.yz; }
#endif
#ifdef PEOPLE
const vec3 SKIN[6]=vec3[](vec3(.855,.680,.580),vec3(.815,.625,.510),vec3(.765,.575,.455),vec3(.680,.490,.370),vec3(.520,.355,.260),vec3(.360,.240,.180));
in vec4 aGo;    /* step phase, stride, pose (0 on foot, 1 sitting, 2 cycling), hands (1 waves, 2 holds an umbrella) */
in vec4 aAlt;   /* colours of trousers, hair and second garment, packed; then skin (whole part) and build (the rest) */
vec3 unpack(float v){ return vec3(mod(v,256.),mod(floor(v/256.),256.),floor(v/65536.))/255.; }
float sole(vec4 q,float k){ float a=q.x-q.y,f=a*(1.-k); return -.43*cos(q.x)-.42*cos(a)-.08*cos(f)+min(.17*sin(f),-.075*sin(f)); }
vec4 limb(float sd){ float ph=aGo.x+(sd>0.?3.14159:0.), am=aGo.y, t=uTime+aAlt.w*40.; float hip,knee,sh,el;
  if(aGo.z<.5){ hip=sin(ph)*.46*am; knee=max(0.,sin(ph+1.6))*1.05*am+.04; sh=-sin(ph)*.40*am+(1.-am)*sd*.05; el=.24+.20*am-.16*sin(ph)*am; if(sd>0.){ if(aGo.w>1.5){ sh=-.06+.02*sin(aGo.x*2.); el=1.94; } else if(aGo.w>.5){ sh+=.35; el+=1.25+.25*sin(t*1.7); } } return vec4(hip,knee,sh,el); }
  if(aGo.z<1.5){ float sip=smoothstep(.90,.985,sin(t*.23+aGo.x))*step(0.,sd), talk=.5+.5*sin(t*.9+sd*1.3); return vec4(1.45,1.42,mix(mix(.285,-.10,step(.5,fract(aGo.x*7.3))*step(sd,0.)),.72,sip)+.05*talk,mix(1.39,2.20,sip)+.10*talk); }
  else { hip=.981+.408*sin(ph+1.095)+.039*sin(ph*2.+.35); knee=1.439+.611*sin(ph+1.843); } return vec4(hip,knee,.341,1.266); }
void pose(inout vec3 p,inout vec3 n,int part){ vec4 L=limb(-1.),R=limb(1.); float am=aGo.y,y0=p.y; bool walk=aGo.z<.5,sit=!walk&&aGo.z<1.5; float k=walk?.55:1.,lean=walk?.035*am:sit?-.05:.20+.01*sin(aGo.x*2.);
  float tw=walk?.11*sin(aGo.x)*am:0.; if(aGo.w>1.5)tw*=.3; float look=.22*sin(uTime*.37+aAlt.w*50.)*sin(uTime*.23+aAlt.w*90.); if(!walk&&!sit)look*=.3; p.xz*=.95+.11*fract(aAlt.w*7.);
  if(part==0&&y0>1.45)ry(p,n,vec2(0.,.012),look*smoothstep(1.47,1.56,y0)-tw*.7*smoothstep(1.47,1.56,y0)); if(!walk&&!sit&&part>=5&&part<9)p.x+=((part&1)==1?-1.:1.)*.065*clamp((1.37-y0)/.5,0.,1.);
  limbs(p,n,part,L,R,k,lean); if(part==0||part>=5)ry(p,n,vec2(0.),tw*(part==0?smoothstep(.98,1.28,y0):1.));
  if(sit)p.y-=.38; else if(!walk){ p.y+=.045; p.z+=.32; } else p.y-=.93+min(sole(L,k),sole(R,k)); }   /* on foot the lower sole always touches the ground */
#endif
#ifdef CAR
in vec4 aGo;   /* how far the wheels have turned, steering, lamps on, who is in (1 driver, 2 and braking); for bicycles the last one is the crank */

#ifdef BODY
in vec4 aAlt;   /* how the body leans on its springs: to the side, and nose up */
#endif
uniform vec4 uAxle; uniform vec2 uCrank; out vec3 vQ; flat out vec3 vE; flat out vec2 vG;
void roll(inout vec3 p,inout vec3 n,int k){ if(k==5){ rx(p,n,uCrank,-aGo.w); return; } if(k==0)return; vec2 o=vec2(uAxle.z,k<3?uAxle.x:uAxle.y); rx(p,n,o,-aGo.x); if(k<3)ry(p,n,vec2(k==1?-uAxle.w:uAxle.w,o.y),-aGo.y); }
#endif
#ifdef TUFT
/* A tuft stands only where the ground shader really paints grass (same wavering edges), and grows as you come nearer. */
uniform highp usampler2D uSurf; uniform vec4 uRegion; uniform float uTuftR;
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
uint ground(vec2 q){ vec2 j=(vec2(noise(q*2.3),noise(q*2.3+17.))-.5)*1.1+(vec2(noise(q*9.),noise(q*9.+7.))-.5)*.35; return texelFetch(uSurf,clamp(ivec2(floor(q+j-uRegion.xy)),ivec2(0),textureSize(uSurf,0)-1),0).r; }
float grows(vec2 q){ uint s=ground(q); float k=0.; if(s==10u)k=1.; else if(s==0u){ float a=noise(q*.045+4.); k=a<=.60&&a>=.28?1.:0.; } else if(s==7u)k=1.; return k*smoothstep(uTuftR,uTuftR*.62,distance(q,cameraPosition.xz)); }
#endif
void main(){ vec3 p=position; vec3 n=normal; vC=aCol; vD=aDat;
#ifdef TUFT
  p*=grows(aPos.xz);
#endif
#if defined(PEOPLE)||defined(HERO)
  pose(p,n,int(aDat.w*255.+.5));
#endif
#ifdef CAR
  { int k=int(aDat.w*255.+.5); float g=aDat.z*255.; roll(p,n,k); vQ=p;
#ifdef BODY
    if(k==0){ rx(p,n,vec2(.34,0.),aAlt.y); float c=cos(aAlt.x),s=sin(aAlt.x); vec2 b=vec2(p.x,p.y-.34); p.xy=vec2(b.x*c-b.y*s,b.x*s+b.y*c+.34); n.xy=vec2(n.x*c-n.y*s,n.x*s+n.y*c); }
#endif
    vG=aGo.zw; if(aGo.z<.5&&g>246.5&&g<248.5)vD.z=0.; vec3 e=(cameraPosition-aPos.xyz)/aTint.w; float c=cos(aPos.w),s=sin(aPos.w); vE=vec3(e.x*c-e.z*s,e.y,e.x*s+e.z*c); }
#endif
#ifdef INST
  float c=cos(aPos.w),s=sin(aPos.w); p*=aTint.w; p=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c); n=vec3(n.x*c+n.z*s,n.y,-n.x*s+n.z*c);
#ifdef LEAF
  float sway=sin(uTime*1.1+aPos.x+aDat.w*40.)*.035+sin(uTime*2.7+aDat.w*90.)*.02; p.xz+=sway*vec2(1.,.6)*smoothstep(1.,6.,p.y);
#endif
  p+=aPos.xyz; if(aDat.z*255.>254.5) vC.rgb=aTint.rgb*aCol.rgb*2.;
#ifdef PEOPLE
  { int c=int(aDat.z*255.+.5); if(c==241)vC.rgb=unpack(aAlt.x)*aCol.rgb*2.; else if(c==243)vC.rgb=unpack(aAlt.y)*aCol.rgb*2.; else if(c==244)vC.rgb=unpack(aAlt.z)*aCol.rgb*2.; else if(c==242)vC.rgb=SKIN[int(clamp(floor(aAlt.w),0.,5.))]*aCol.rgb*2.; }
#endif
#endif
  vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; vN=normalize(mat3(modelMatrix)*n); vUv=uv; gl_Position=projectionMatrix*viewMatrix*w; }`;
export const WALL_FRAG = /* glsl */`${LIGHT}
uniform sampler2DArray uWall; in vec3 vP; in vec3 vN; in vec2 vUv; in vec4 vC; flat in vec4 vD; out vec4 o;
#ifdef CAR
uniform vec4 uCab; uniform float uTop; in vec3 vQ; flat in vec3 vE; flat in vec2 vG;   /* uCab: front seats, rear seats, lower edge of the glass, half width */
float egg(vec3 o,vec3 d,vec3 c,vec3 r,out vec3 n){ vec3 q=(o-c)/r,e=d/r; float a=dot(e,e),b=dot(q,e),k=b*b-a*(dot(q,q)-1.); if(k<0.)return 99.; float t=(-b-sqrt(k))/a; n=normalize((q+e*t)/r); return t>0.?t:99.; }
/* Behind the glass there is no geometry: the eye's ray is followed here among seats, wheel and driver, and out of the far windows. */
vec3 inside(vec3 o,vec3 d,vec3 w){ float y=uCab.z,t=99.,s; vec3 n,m=vec3(0,1,0),c=vec3(.030,.031,.034),amb=(uHor*.55+uBounce+uSunCol*.10)*.55; if(uNight>0.)amb+=texture(uLamp,(vP.xz-uRegion.xy)*uRegion.zw).rgb*uNight*.8; float h=d.x>0.?1.:-1.,k=min((h*uCab.w-o.x)/(abs(d.x)<1e-3?1e-3*h:d.x),d.y<0.?(y-.10-o.y)/d.y:(uTop-o.y)/max(d.y,1e-3)); vec3 q=o+d*k; bool out_=q.y>y+.03&&q.y<uTop-.05;
  for(int i=0;i<2;i++){ float x=i==0?-.35:.35; s=egg(o,d,vec3(x,y-.12,uCab.x+.16),vec3(.23,.36,.085),n); if(s<t){t=s;m=n;c=vec3(.060,.058,.056);} s=egg(o,d,vec3(x,y+.27,uCab.x+.21),vec3(.125,.085,.05),n); if(s<t){t=s;m=n;c=vec3(.055,.054,.052);} }
  if(uCab.y<9.){ s=egg(o,d,vec3(0.,y-.14,uCab.y+.18),vec3(.64,.32,.10),n); if(s<t){t=s;m=n;c=vec3(.055,.053,.051);} }
  s=egg(o,d,vec3(0.,y-.13,uCab.x-.78),vec3(.72,.15,.26),n); if(s<t){t=s;m=n;c=vec3(.028);}
  { vec3 r=vec3(-.35,y-.02,uCab.x-.40),f=normalize(vec3(0.,.45,.9)); s=dot(r-o,f)/dot(d,f); float a=length(o+d*s-r); if(s>0.&&s<t&&a>.155&&a<.19){t=s;m=f;c=vec3(.02);} }
  if(vG.y>.5){ float u=fract(vD.y*13.7+vC.r*7.+vC.g*3.); s=egg(o,d,vec3(-.35,y-.20,uCab.x+.02),vec3(.215,.33,.13),n); if(s<t){t=s;m=n;c=mix(vec3(.10,.13,.20),vec3(.30,.24,.18),u);} s=egg(o,d,vec3(-.35,y+.235,uCab.x-.03),vec3(.078,.118,.098),n); if(s<t){t=s;m=n;c=n.z>.10||n.y>.55?vec3(.06,.04,.03):vec3(.50,.33,.25);} }
  if(t<k||!out_)return c*amb*(.55+.9*max(m.y*.6+.4,0.))*2.; vec3 g=w.y>-.03?mix(uHor*.62,sky(w),smoothstep(.10,.35,w.y)):uBounce*.9; return g*.50; }
#endif
void main(){ int L=int(vD.x*255.+.5); vec3 gn=normalize(vN); vec4 t=texture(uWall,vec3(vUv,float(min(L,15)))); vec3 base=lin(vC.rgb); float d=distance(cameraPosition,vP); float ao=vC.a, gl=0., f0=.04; vec3 a=base;
  vec3 T=abs(gn.y)>.95?vec3(1,0,0):normalize(vec3(gn.z,0.,-gn.x)); vec3 B=cross(gn,T); vec2 nt=(t.yz-.5)*2.; float nk=1./(1.+d*.02); vec3 n=normalize(gn+(T*nt.x+B*nt.y)*nk);
  float lum=t.x*1.32; float seed=vD.y;
  if(L==${W.window.i}||L==${W.shop.i}){ float g=1.-t.w; vec3 fr=base*1.05*t.w; float on=step(.004,vD.z)*step(1.02-uNight*1.05,fract(vD.z*7.31+seed)*.98+.02);
    vec3 inside=vec3(.10,.095,.085)*t.x*2.; a=mix(inside,fr,t.w); vec3 c=lit(a,n,gn,vP,ao,g*.96,mix(.04,.085,g)); vec3 warm=mix(vec3(1.,.62,.28),vec3(1.,.78,.5),fract(vD.z*13.)); c+=g*on*uNight*warm*(.35+t.x*1.5)*(L==${W.shop.i}?1.35:.75); o=vec4(tone(fog(c,vP)),1.); return; }
  if(L==${W.plaster.i}||L==${W.plasterOld.i}){ float peel=smoothstep(.68,.76,noise(vP.xz*.21+vP.y*.17+seed*77.)-.10*smoothstep(1.,5.,vP.y)+.05); float big=noise(vP.xz*.33+vP.y*.21+seed*40.)*.6+noise(vP.xz*1.1+vP.yy*.9)*.4; vec3 stain=L==${W.plasterOld.i}?mix(base*vec3(.93,.90,.86),base*.5+vec3(.15,.11,.085),step(.9,t.w)*.62*peel):base*vec3(.86,.82,.76); a=mix(base,stain,t.w); a*=lum*(.86+.28*big); float drip=smoothstep(.62,.9,noise(vec2((vP.x+vP.z)*2.4+seed*9.,vP.y*.22)))*.2; a*=1.-drip; a*=mix(vec3(.80,.78,.74),vec3(1.),smoothstep(0.,1.5,vP.y+big*.5-.2)); }
  else if(L==${W.brick.i}){ a=mix(base*mix(vec3(1.),vec3(.74,.68,.66),smoothstep(0.,.32,t.w)*(1.-step(.5,t.w))),base*.45+vec3(.17,.15,.125),step(.5,t.w)*.8/(1.+d*.03))*lum*(.8+.4*noise(vP.xz*.4+vP.y*.5)); }
  else if(L==${W.ashlar.i}){ a=mix(base,base*vec3(.88,.82,.73),t.w)*lum*(.78+.44*noise(vP.xz*.5+vP.y*.7+3.)); }
  else if(L==${W.coppi.i}){ a=mix(base,mix(vec3(.17,.14,.10),vec3(.42,.27,.17),fract(t.w*9.)),t.w*.62)*lum*1.25; a=mix(a,vec3(.75,.78,.8),uFrost*.35*t.x); }
  else if(L==${W.hedge.i}){ vec3 dry=vec3(.23,.17,.08); a=mix(dry,base,.35+.65*uGreen)*lum*(.7+t.w*.9); }
  else if(L==${W.fabric.i}){ a=mix(base,vec3(.80,.76,.66),t.w)*lum; }
  else if(L==${W.roller.i}||L==${W.sheet.i}){ a=mix(base,vec3(.28,.17,.10),t.w*.35)*lum; gl=.18; }
  else if(L==${W.dark.i}){ a=base; gl=.25; }
  else if(L==16){ a=base; n=gn; gl=.75; f0=.055; }                                  /* enamel */
  else if(L==17){ a=vec3(.3); n=normalize(gn+(T*nt.x+B*nt.y)*.03); gl=.95; f0=.72; } /* chrome, brass */
  else if(L==18){ n=gn; a=base; float r=pow(1.-max(dot(gn,normalize(cameraPosition-vP)),0.),3.); a+=vec3(.20,.09,.06)*r*base; gl=.16; } /* skin */
  else if(L==19){ n=normalize(gn+(T*nt.x+B*nt.y)*.4); a=base*(.75+.5*t.x); gl=.22; }  /* leather, wool, rubber */
  else if(L==20){ n=gn; a=base*(.95+.10*t.x); }                                     /* woven cloth */
  else if(L==21){ float s=noise(vec2(vUv.x*42.,vUv.y*2.2))*.65+noise(vec2(vUv.x*97.,vUv.y*3.1))*.35; a=base*(.55+.85*s); n=normalize(gn+T*(s-.5)*.5/(1.+d*.15)); gl=.20; }   /* hair, combed along its strands */
  else if(L==22){ n=gn; a=base*.95; gl=.88; f0=.055; }                               /* car paint under its clear coat */
  else if(L==23){ n=gn; a=vec3(0.); gl=.97; f0=.045; }                                /* car glass */
  else if(L==24){ n=gn; a=base; gl=.10; }                                             /* rubber, plastic */
  else { a=mix(base,base*vec3(.72,.66,.58),t.w)*lum; }
  if(uWet>0.&&L!=${W.hedge.i}){ float w=uWet*smoothstep(-.3,.6,gn.y+smoothstep(2.4,0.,vP.y)*.6); a*=1.-.38*w; gl=max(gl,w*.5*max(gn.y,.15)); }
  vec3 c=lit(a,n,gn,vP,ao,gl,f0); if(L==20){ float r=1.-max(dot(gn,normalize(cameraPosition-vP)),0.); c+=c*r*r*r*.55; }
#ifdef CAR
  if(L==23){ float r=pow(1.-max(dot(gn,normalize(cameraPosition-vP)),0.),5.); c+=(d<26.?inside(vQ,normalize(vQ-vE),normalize(vP-cameraPosition)):(uHor*.10+uBounce*.06))*(1.-r)*.82; } if(vD.z*255.>246.5&&vD.z*255.<247.5&&vG.y>1.5)c+=base*2.2;
#endif
  float gw=vD.z*255., lampK=uNight;
#ifdef CAR
  lampK=max(lampK,.10);   /* dipped lights by day too */
#endif
  if(gw>246.5&&gw<254.5)c+=base*(gw<247.5?1.2:gw<248.5?2.6:3.2)*lampK*2.; if(L==17)c*=mix(vec3(1.),base*1.15,.85)*mix(.55,1.,ao); o=vec4(tone(fog(c,vP)),1.); }`;

const G = GROUND;
export const GROUND_VERT = /* glsl */`
in vec4 aCol; in vec4 aDat; out vec3 vP; out vec3 vN; out vec2 vUv; out vec4 vC; flat out float vL;
void main(){ vP=position; vN=normal; vUv=uv; vC=aCol; vL=aDat.x*255.; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`;
export const GROUND_FRAG = /* glsl */`${LIGHT}
uniform sampler2DArray uGround; uniform highp usampler2D uSurf; in vec3 vP; in vec3 vN; in vec2 vUv; in vec4 vC; flat in float vL; out vec4 o;
const float M[${Object.keys(G).length}]=float[](${arr(G, 'm')});
vec3 tint(int L,vec4 t,vec2 p,float big){
  if(L==${G.setts.i}) return mix(vec3(.285,.272,.262),vec3(.34,.265,.235),t.w)*(.8+.4*big);
  if(L==${G.cobble.i}) return mix(vec3(.36,.335,.295),vec3(.30,.22,.17),t.w)*(.8+.4*big);
  if(L==${G.asphalt.i}) return mix(vec3(.175,.175,.18),vec3(.25,.24,.23),t.w)*(.85+.3*big);
  if(L==${G.slab.i}) return mix(vec3(.42,.40,.37),vec3(.33,.30,.27),t.w)*(.85+.3*big);
  if(L==${G.gravel.i}) return mix(vec3(.46,.41,.33),vec3(.33,.28,.21),t.w)*(.85+.3*big);
  if(L==${G.grass.i}) return mix(mix(vec3(.255,.235,.15),vec3(.13,.21,.055),uGreen),mix(vec3(.24,.19,.10),vec3(.24,.27,.08),uGreen),t.w)*(.7+.7*big)*1.25;
  if(L==${G.soil.i}) return mix(vec3(.25,.18,.12),mix(vec3(.33,.27,.15),vec3(.22,.28,.08),uGreen),clamp(t.w*1.1,0.,1.)*.55*smoothstep(.35,.7,big))*(.8+.4*big)*1.15;
  if(L==${G.paver.i}) return mix(vec3(.44,.42,.39),vec3(.34,.32,.29),t.w);
  return mix(vec3(.30,.22,.15),vec3(.20,.17,.14),t.w); }
void main(){ int L=int(vL+.5); vec2 uv=vUv; vec3 mul=vC.rgb*2.; if(L==200){ vec3 g=normalize(vN); vec2 w=vP.xz; float a1=noise(w*2.1+vec2(uTime*.7,uTime*.25))-.5,a2=noise(w*5.3-vec2(uTime*.5,uTime*.9))-.5; vec3 n=normalize(vec3(a1*.10+a2*.07,1.,a2*.10-a1*.06)); vec3 a=vec3(.085,.083,.055)*(1.-.3*uWet); o=vec4(tone(fog(lit(a,n,g,vP,1.,.95,.03),vP)),1.); return; } bool base=L>=100; float big=noise(vP.xz*.17)*.6+noise(vP.xz*.61)*.4;
  if(base){ vec2 q=vP.xz; vec2 j=(vec2(noise(q*2.3),noise(q*2.3+17.))-.5)*1.1+(vec2(noise(q*9.),noise(q*9.+7.))-.5)*.35; ivec2 c=ivec2(floor(q+j-uRegion.xy)); uint s=(uv.x<0.)?7u:texelFetch(uSurf,clamp(c,ivec2(0),textureSize(uSurf,0)-1),0).r;
    L=s==1u?${G.setts.i}:s==2u?${G.cobble.i}:s==3u?${G.asphalt.i}:s==4u?${G.slab.i}:s==5u?${G.gravel.i}:s==6u?${G.deck.i}:s==7u?${G.soil.i}:s==9u?${G.paver.i}:s==8u?${G.gravel.i}:${G.grass.i};
    if(s==0u){ float k=noise(q*.045+4.); L=k>.62?${G.gravel.i}:k<.26?${G.paver.i}:${G.grass.i}; } if(s==7u){ float k=noise(floor(q/vec2(140.,90.)+.3)*7.7); if(k>.5)L=${G.grass.i}; } if(vP.y<-.12&&L==${G.soil.i})L=vP.y+big*1.6<-1.9?${G.gravel.i}:${G.grass.i};
    const float a=.349; uv=mat2(cos(a),-sin(a),sin(a),cos(a))*q; if(gl_FragCoord.x<0.)uv+=j; uv=vec2(uv.x,uv.y); }
  float m=M[L]; 
  /* wear: squares laid again the other way or in new asphalt, iron lids, grime by the walls. Breaks up the repeating picture */
  bool stone=L==${G.setts.i}||L==${G.cobble.i}, tar=L==${G.asphalt.i}, hard=stone||tar||L==${G.slab.i}||L==${G.paver.i}; float dd=distance(cameraPosition,vP), patch_=0., seam=0., lid=0.; vec2 lp=vec2(0.); bool turned=false;
  if(uRich>0.&&hard&&dd<90.){ vec2 q=mat2(.9397,-.342,.342,.9397)*vP.xz, cs=tar?vec2(13.,11.):vec2(8.5,7.), id=floor(q/cs); float h=hash(id+3.7); if(h<(tar?.34:stone?.30:0.)){ float h2=hash(id+11.3),h3=hash(id+23.9); vec2 hs=vec2(.55+1.5*h2,.5+1.1*h3), c=(id+.5)*cs+(vec2(h3,h2)-.5)*(cs-2.*hs-.3); vec2 e=abs(q-c)-hs; float sd=max(e.x,e.y)+(noise(q*2.7)-.5)*(tar?.10:.05), aa=.012+dd*.0022; patch_=1.-smoothstep(-aa,aa,sd); seam=(1.-smoothstep(.012,.03+aa,abs(sd)))*smoothstep(60.,15.,dd); mul*=mix(vec3(1.),tar?vec3(h2>.5?.74:1.22):vec3(.86+.3*h3),patch_); turned=stone&&sd<0.; }
    vec2 lc=floor(vP.xz/15.); if(dd<60.&&hash(lc+41.)<.55){ vec2 c=(lc+.2+.6*vec2(hash(lc+5.),hash(lc+9.)))*15.; lp=vP.xz-c; if(dot(lp,lp)<.21){ lid=1.; ivec2 k=ivec2(floor(c-uRegion.xy)); for(int i=0;i<5;i++){ ivec2 o_=i==0?ivec2(0):i==1?ivec2(1,0):i==2?ivec2(-1,0):i==3?ivec2(0,1):ivec2(0,-1); uint s=texelFetch(uSurf,clamp(k+o_,ivec2(0),textureSize(uSurf,0)-1),0).r; if(s<1u||s>4u)lid=0.; } } } }
  if(turned)uv=vec2(-uv.y,uv.x);
  vec2 dx=dFdx(base?mat2(cos(.349),-sin(.349),sin(.349),cos(.349))*vP.xz:vUv)/m, dy=dFdy(base?mat2(cos(.349),-sin(.349),sin(.349),cos(.349))*vP.xz:vUv)/m; if(turned){ dx=vec2(-dx.y,dx.x); dy=vec2(-dy.y,dy.x); } vec4 t=textureGrad(uGround,vec3(uv/m,float(L)),dx,dy);
  float d=distance(cameraPosition,vP); vec3 gn=normalize(vN); vec3 dp1=dFdx(vP),dp2=dFdy(vP); vec2 du1=dFdx(base?vec2(vP.x,vP.z):vUv),du2=dFdy(base?vec2(vP.x,vP.z):vUv); vec3 T=normalize(cross(dp2,gn)*du1.x+cross(gn,dp1)*du2.x+1e-9),B=normalize(cross(dp2,gn)*du1.y+cross(gn,dp1)*du2.y+1e-9);
  vec2 nt=(t.yz-.5)*2.; if(turned)nt=vec2(nt.y,-nt.x); if(L==${G.asphalt.i})nt*=.30; vec3 n=normalize(gn+(T*nt.x+B*nt.y)*(1./(1.+d*.09)));
  float lum=(L==${G.setts.i}||L==${G.cobble.i})?mix(.36,t.x,.76/(1.+d*.022)):L==${G.asphalt.i}?mix(.5,t.x,.45):t.x; vec3 a=tint(L,t,vP.xz,big)*lum*1.75*mul; bool soft=L==${G.grass.i}||L==${G.soil.i}; if(soft){ n=normalize(mix(gn,n,L==${G.grass.i}?.28:.55)); a=tint(L,t,vP.xz,big)*mix(.52,t.x,L==${G.grass.i}?.26:.7)*1.75*mul; } if(soft)a=mix(a,vec3(.62,.66,.68)*(.4+t.x),uFrost*.55*smoothstep(.2,.6,t.x+big*.3));
  float gl=0.; if(uRich>0.&&hard){ float mac=noise(vP.xz*.047+3.)*.6+noise(vP.xz*.13+19.)*.4, near_=smoothstep(42.,12.,d); a*=.52+.94*mac; a*=1.-.20*smoothstep(.62,.80,noise(vP.xz*.55+31.)*.7+noise(vP.xz*2.9)*.3); a*=mix(vec3(1.),vec3(1.07,1.,.90),smoothstep(.40,.70,mac)); a*=1.+(noise(vP.xz*(stone?6.1:1.9))-.5)*(stone?.34:.16)*near_; float op=texture(uGrid,(vP.xz-uRegion.xy)*uRegion.zw).g; a*=mix(.76,1.,smoothstep(.22,.55,op+(noise(vP.xz*.9)-.5)*.18)); a*=1.-seam*(tar?.5:.38);
    if(tar){ float cr=abs(noise(vP.xz*.42+noise(vP.xz*2.3)*.35)-.5); a*=1.-.34*(1.-smoothstep(.001,.0045+d*.0005,cr))*near_*smoothstep(.50,.62,mac)*(1.-patch_); } }
  if(uWet>0.){ float low=1.-smoothstep(.25,.6,t.x*.9+(big-.5)*.8); float pud=soft?0.:smoothstep(.60,.70,noise(vP.xz*.42+9.)*.7+big*.3)*uWet*(L==${G.asphalt.i}||L==${G.paver.i}||L==${G.slab.i}?1.:.55); a*=1.-.45*uWet; gl=uWet*(soft?.12:.42+.3*low); gl=mix(gl,1.,pud); n=normalize(mix(n,gn+vec3(noise(vP.xz*22.+uTime*3.)-.5,0.,noise(vP.zx*22.-uTime*3.)-.5)*.03,pud*.94)); }
  else if(L==${G.setts.i}||L==${G.cobble.i}||L==${G.slab.i})gl=.05;
  if(lid>0.){ float rr=length(lp), aa=.004+d*.0012, k=1.-smoothstep(.30-aa,.30+aa,rr), g=smoothstep(28.,8.,d); vec2 w=fract(lp*13.)-.5; float bump=smoothstep(.34,.2,max(abs(w.x),abs(w.y)))*step(rr,.25)+step(.27,rr); vec3 iron=(1.-.4*uWet)*vec3(.105,.098,.092)*(.75+.5*mix(.5,bump,g))*(.8+.4*big), collar=(1.-.5*uWet)*vec3(.27,.26,.245)*(.85+.3*t.x); float in_=1.-smoothstep(.40-aa,.40+aa,rr); a=mix(a,mix(collar,iron,k),in_); a*=1.-.6*(1.-smoothstep(.006,.014+aa,abs(rr-.305)))*g; n=normalize(mix(n,gn+vec3(w.x,0.,w.y)*.35*g*bump*k,in_)); gl=mix(gl,.30*k,in_); }
  o=vec4(tone(fog(lit(a,n,gn,vP,vC.a*(.82+.18*smoothstep(.2,.6,t.x)),gl,.04),vP)),1.); }`;
/* Leaves: cards with an alpha picture, light that shines through, colours of the season. */
export const LEAF_FRAG = /* glsl */`${LIGHT}
uniform sampler2D uLeaf; uniform vec3 uLeafA,uLeafB; uniform float uLeafK; in vec3 vP; in vec3 vN; in vec2 vUv; in vec4 vC; flat in vec4 vD; out vec4 o;
void main(){ vec4 t=texture(uLeaf,vUv); if(fract(vD.w*17.31)>uLeafK)discard; float d=distance(cameraPosition,vP); if(t.a<mix(.45,.25,clamp(d*.02,0.,1.)))discard; float k=fract(vD.w*7.7); vec3 a=lin(mix(uLeafA,uLeafB,k*k*.6+k*.4)*(.72+t.r*.5)*vC.r*1.9); vec3 n=normalize(vN); vec3 v=normalize(vP-cameraPosition);
  vec3 c=lit(a,n,n,vP,vC.a,0.,.04); float th=max(dot(v,uSun),0.); c+=a*uSunCol*(.16+.5*pow(th,3.))*vC.a*vC.a*max(0.,.35-dot(n,uSun)*.4)*shadowAt(vP+uSun*1.2,vec3(0.)); o=vec4(tone(fog(c,vP)),1.); }`;
/* Shared by everything that moves or repeats: the same position code draws the picture and the shadow. */
/* What the dipped lights of a car leave on the road: two overlapping fans, added to the picture. */
export const BEAM_FRAG = /* glsl */`precision highp float; in vec3 vP; in vec2 vUv; uniform float uNight; out vec4 o;
void main(){ float y=vUv.y, k=0.; for(int i=0;i<2;i++){ float x=vUv.x+(i==0?.62:-.62)*(1.-y*.3); k+=exp(-x*x/(.10+y*1.1)); } k*=smoothstep(0.,.03,y)*pow(1.-y,1.6)*smoothstep(110.,60.,distance(vP,cameraPosition)); o=vec4(vec3(.30,.27,.20)*k*uNight,1.); }`;
export const DEPTH_VERT = WALL_VERT;
export const DEPTH_FRAG = /* glsl */`precision highp float; in vec3 vP; in vec3 vN; in vec2 vUv; in vec4 vC; flat in vec4 vD;
#ifdef LEAF
uniform sampler2D uLeaf; uniform float uLeafK; out vec4 o; void main(){ if(fract(vD.w*17.31)>uLeafK||texture(uLeaf,vUv).a<.4)discard; o=vec4(1.); }
#else
out vec4 o; void main(){ o=vec4(1.); }
#endif`;
export const SKY_FRAG = /* glsl */`${LIGHT}
uniform float uCloud,uDisc; in vec3 vD; out vec4 o;
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*noise(p); p=p*2.03+13.; a*=.5; } return s; }
void main(){ vec3 d=normalize(vD); vec3 c=sky(d); float up=max(d.y,0.);
  vec2 q=d.xz/(up+.13)*1.25+uTime*vec2(.0016,.0007); float n=fbm(q+fbm(q*.7)*.8); float cl=smoothstep(1.02-uCloud*.72,1.32-uCloud*.62,n+.32)*smoothstep(.015,.22,up); float lit2=smoothstep(.0,.5,fbm(q*1.0+uSun.xz*.35)-n+.42);
  vec3 shade=mix(uHor,uZen,.35)*.86, bright=mix(uHor*1.12,vec3(1.),.12)+uSunCol*.12*(.4+.6*pow(max(dot(d,uSun),0.),3.)); c=mix(c,mix(shade,bright,lit2),cl*.85*(1.-uNight*.7));
  float s=dot(d,uSun); c+=uSunCol*uDisc*(smoothstep(.99985,.99994,s)*9.+pow(max(s,0.),900.)*.55)*(1.-cl*.8)*step(0.,d.y);
  if(uNight>.4){ vec2 g=d.xz/(up+.35)*70.; vec2 i=floor(g); float h=hash(i); vec2 f=fract(g)-.5; c+=vec3(.75,.8,1.)*step(.982,h)*smoothstep(.16,.0,length(f))*(.35+h*.4)*(uNight-.4)*(1.-cl)*smoothstep(.05,.3,up)*uDisc*.55; }
  /* the Apennines, low to the south */
  float az=atan(d.x,d.z); float ridge=(.018+.026*noise(vec2(az*5.+3.,1.))+.011*noise(vec2(az*17.,4.)))*smoothstep(1.75,.55,abs(az)); float k=smoothstep(ridge+.0012,ridge-.0012,d.y)*step(-.02,d.y); float ridge2=(.009+.016*noise(vec2(az*9.+31.,2.)))*smoothstep(1.6,.5,abs(az));
  c=mix(c,mix(uFog,uZen*.62,.42),k*clamp(1.-uFogD*160.,0.,.9)); c=mix(c,mix(uFog,uZen*.4+uBounce*.3,.5),smoothstep(ridge2+.001,ridge2-.001,d.y)*clamp(1.-uFogD*160.,0.,.85));
  float hz=clamp(uFogD*520./(up*uFogD*900.+.35),0.,1.)*exp(-up*7.*(1.-clamp(uFogD*38.,0.,.93))); c=mix(c,uFog,clamp(hz,0.,1.)*smoothstep(.0005,.018,uFogD)); if(d.y<0.)c=uFog; if(uNight>0.)c+=vec3(.16,.09,.04)*uNight*exp(-up*7.)*.35;
  o=vec4(tone(c),1.); }`;
export const SKY_VERT = `out vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`;
