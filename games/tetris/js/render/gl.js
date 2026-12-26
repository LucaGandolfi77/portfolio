// WebGL2 painter. One pass over the screen, instanced quads, no frame buffers:
// every piece of glass refracts the background texture directly, so the same
// refraction works in Safari, where CSS cannot do it.
const HEAD = `#version 300 es
precision highp float; precision highp int;
uniform vec2 uRes; uniform vec4 uBoard; uniform vec4 uCover; uniform vec2 uLight; uniform float uTime, uFade, uDim, uCalm, uSolid;
uniform sampler2D uBg, uBg2;`;
const SCENE = `
vec3 bgAt(vec2 px, float lod){
  vec2 uv = (px - uRes*.5)*uCover.xy + uCover.zw;
  uv += uLight*.006*(1.-uCalm);
  if(lod>3.){ // a coarse mip alone shows its square texels
    vec2 e = exp2(lod)*.5/vec2(textureSize(uBg,0)); vec3 s = vec3(0);
    for(int i=0;i<4;i++){ vec2 u = uv + e*vec2((i&1)==1?1.:-1., (i&2)==2?1.:-1.); s += mix(textureLod(uBg,u,lod-.5).rgb, textureLod(uBg2,u,lod-.5).rgb, uFade); }
    return s*.25;
  }
  vec3 a = textureLod(uBg, uv, lod).rgb, b = textureLod(uBg2, uv, lod).rgb;
  return mix(a, b, uFade);
}
vec3 scene(vec2 px, float lod){
  vec3 c = bgAt(px, lod)*uDim;
  vec2 q = (px-uBoard.xy)/uBoard.z; // cells
  if(uBoard.w>0. && q.x>-.02 && q.y>-.02 && q.x<7.02 && q.y<13.02){
    vec3 blur = bgAt(px, 5.5);
    vec3 well = mix(vec3(.020,.030,.052), blur*.34, .62)*(1.12-.035*q.y);
    float col = abs(fract(q.x)-.5); well += .016*smoothstep(.488,.5,col);
    float side = exp(-q.x*1.5)+exp(-(7.-q.x)*1.5); well += vec3(.10,.15,.17)*side*.35;
    c = well;
  }
  return c;
}`;
const VBG = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0,1); }`;
const FBG = `${HEAD}${SCENE}
out vec4 o; void main(){ vec2 px=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y); o=vec4(scene(px,uSolid>.5?4.:0.),1); }`;

const VQ = `#version 300 es
precision highp float; precision highp int;
uniform vec2 uRes; uniform vec2 uShift;
layout(location=0) in vec4 aRect;   // centre px, size px, turn
layout(location=1) in vec4 aA;      // kind, mask now, mask before, mix
layout(location=2) in vec4 aB;      // heat, glow, alpha, style
out vec2 vUv; out vec2 vPx; flat out vec4 vA; flat out vec4 vB; flat out float vS; flat out vec2 vRot;
void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1); vUv=c; float s=sin(aRect.w),k=cos(aRect.w); vRot=vec2(k,s);
 vec2 d=(c-.5)*aRect.z; d=vec2(d.x*k-d.y*s,d.x*s+d.y*k); vPx=aRect.xy+d+uShift*aRect.z; vA=aA; vB=aB; vS=aRect.z;
 gl_Position=vec4(vPx.x/uRes.x*2.-1.,1.-vPx.y/uRes.y*2.,0,1); }`;
// style: 0 glass cell, 1 landing outline, 2 shard, 3 soft light, 4 crack lines
const FQ = `${HEAD}${SCENE}
uniform sampler2D uMaps, uLit; uniform vec3 uPal[9]; uniform float uShadow, uMarks;
in vec2 vUv; in vec2 vPx; flat in vec4 vA; flat in vec4 vB; flat in float vS; flat in vec2 vRot; out vec4 o;
vec2 tile(float i,float j,vec2 uv){ return (vec2(i,j)+clamp(uv,.004,.996))/vec2(6.,4.); }
float kindOf(int m){ // N1 E2 S4 W8 NE16 SE32 SW64 NW128
  bool r=vUv.x>.5, b=vUv.y>.5; bool h=(m&(r?2:8))!=0, v=(m&(b?4:1))!=0; bool d=(m&(r?(b?32:16):(b?64:128)))!=0;
  return h&&v?(d?4.:3.):h?1.:v?2.:0.; }
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
void main(){
  int kind=int(vA.x+.5); int style=int(vB.w+.5); vec3 tint=uPal[kind];
  if(style==3){ vec2 d=vUv-.5; float f=max(0.,1.-length(d)*2.); f*=f; o=vec4(tint*f*vB.z*(1.+vB.y),0); return; }
  vec4 m,l;
  if(style==2){ vec2 t=vec2(mod(vA.y,5.),2.+floor(vA.y/5.)); m=texture(uMaps,tile(t.x,t.y,vUv)); l=texture(uLit,tile(t.x,t.y,vUv)); }
  else {
    float a=kindOf(int(vA.y+.5)); m=texture(uMaps,tile(a,0.,vUv)); l=texture(uLit,tile(a,0.,vUv));
    if(vA.w>.01){ float b=kindOf(int(vA.z+.5)); m=mix(m,texture(uMaps,tile(b,0.,vUv)),vA.w); l=mix(l,texture(uLit,tile(b,0.,vUv)),vA.w); }
  }
  float cov=m.a;
  if(uShadow>.5){ if(style!=0&&style!=2) discard; vec3 c=tint*.10*(1.+vB.x*3.+vB.y*4.); o=vec4(c*cov*vB.z,cov*.42*vB.z); return; }
  vec2 n=(m.rg-.5)*2.; n.y=-n.y; n=vec2(n.x*vRot.x-n.y*vRot.y,n.x*vRot.y+n.y*vRot.x);
  float edge=clamp(length(n),0.,1.);
  if(style==1){ float r=smoothstep(.25,.8,edge); o=vec4(mix(tint,vec3(1),.35)*(r*.85+.10)*cov,(r*.5+.05)*cov)*vB.z; return; }
  vec3 L=normalize(vec3(uLight*.9+vec2(-.55,-.62),.75));
  if(kind>=7){ vec4 t=texture(uLit,tile(5.,kind==7?2.:1.,vUv)); vec3 c=t.rgb; if(kind==7){ c=c*vec3(.84,.92,1.)+.09*(hash(floor(vUv*40.))-.5); }
    c+=vB.y; o=vec4(c*t.a,t.a)*vB.z; return; }
  // a mark inside the glass tells the colour apart by shape
  vec4 mk=vec4(.5,.5,0,0), ml=vec4(0); float mc=0.;
  if(style==0){ vec2 t=kind==6?vec2(5.,0.):vec2(float(kind)-1.,1.); mk=texture(uMaps,tile(t.x,t.y,vUv)); ml=texture(uLit,tile(t.x,t.y,vUv)); mc=mk.a*uMarks; }
  vec2 mn=(mk.rg-.5)*2.; mn.y=-mn.y;
  // a slow unevenness, as in hand-made panes
  vec2 q=vPx/vS; vec2 wob=vec2(sin(q.x*2.1+q.y*1.3),cos(q.y*1.9-q.x*1.1))*.05;
  vec2 nn=n+mn*mc*.8+wob; float th=max(m.b,.25);
  vec3 back; vec2 off=-nn*vS*.42*th-nn*edge*vS*.18;
  back.r=scene(vPx+off*.94,2.).r; back.g=scene(vPx+off,2.).g; back.b=scene(vPx+off*1.07,2.).b;
  float under=l.g; vec3 c;
  bool clear=kind==6;
  vec3 deep=mix(tint,tint*tint*1.15,clear?0.:.55); vec3 body=deep*(clear?.16:.46)*(.30+1.25*under)*(1.14-.28*vUv.y*step(.5,edge)-.10*sin(q.x*.9+q.y*.7));
  c=body+back*mix(vec3(1),tint,.8)*(clear?2.1:1.9)+tint*.10*smoothstep(.0,.5,edge); if(clear) c+=vec3(.05,.11,.15)+vec3(.16,.22,.26)*smoothstep(.15,.7,edge);
  // light gathers at the edge away from the lamp
  float far=clamp(dot(n,-normalize(L.xy)),0.,1.); c+=mix(tint,vec3(1),.25)*far*far*(clear?.34:.55);
  float rim=smoothstep(.55,1.,edge); c*=1.-.32*rim*(1.-far);
  // marks
  vec3 N=normalize(vec3(nn,sqrt(max(.05,1.-min(.95,dot(nn,nn))))));
  c=mix(c,mix(c*.72,tint*1.35+.12,clamp(ml.g*1.15-.25,0.,1.)),mc*.75); c+=ml.r*mc*.55;
  // strong marks: flat ink, dark on light glass and white on dark glass
  if(uMarks>1.05&&style==0) c=mix(c,vec3(dot(tint,vec3(.21,.72,.07))>.62?.03:1.),smoothstep(.25,.6,mk.a));
  // reflections: the Blender softbox plus one that follows touch or tilt
  c+=l.r*vec3(1.,.98,.94)*.62;
  float sp=pow(max(dot(reflect(vec3(0,0,-1),N),L),0.),26.); c+=sp*.75;
  c+=pow(max(0.,dot(n,normalize(L.xy))),3.)*.30;
  // heat: molten glass is lit from inside
  float h=vB.x; if(h>.001){ float fl=.92+.08*sin(uTime*5.+q.x*2.+q.y*3.)*(1.-uCalm); vec3 hot=mix(vec3(1.,.36,.05),vec3(1.,.86,.45),clamp(h*.55+.45*(1.-edge),0.,1.)); c=mix(c,hot*fl+tint*.12+ml.r*mc*.3,h*.86); }
  c=mix(c,mix(tint*1.5,vec3(1.,.985,.94),.45+.4*vB.y)+l.r*.3,min(vB.y,1.)*.85);
  if(vA.w<-.5){ // cracks: the pane is about to go
    vec2 p=vUv*3.2; float d=9.; vec2 g=floor(p),f=fract(p); float d2=9.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 b=vec2(x,y); vec2 r=b+vec2(hash(g+b+vA.x),hash(g+b+7.))-f; float e=dot(r,r); if(e<d){d2=d;d=e;} else if(e<d2) d2=e; }
    float k=1.-smoothstep(.0,.07,sqrt(d2)-sqrt(d)); c=mix(c,vec3(1),k*clamp(-vA.w-.5,0.,1.)*.8); }
  float al=cov*vB.z; o=vec4(c*al,al); }`;

const VL = `#version 300 es
precision highp float; uniform vec2 uRes; layout(location=0) in vec4 aRect; layout(location=1) in vec4 aP; out vec2 vP; flat out vec4 vR; flat out vec4 vQ;
void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1); vec2 e=vec2(18.); vec2 px=aRect.xy-e+c*(aRect.zw+2.*e); vP=px; vR=aRect; vQ=aP; gl_Position=vec4(px.x/uRes.x*2.-1.,1.-px.y/uRes.y*2.,0,1); }`;
const FL = `${HEAD}${SCENE}
in vec2 vP; flat in vec4 vR; flat in vec4 vQ; out vec4 o; // vQ: radius, tone, press, alpha
float sd(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; return min(max(q.x,q.y),0.)+length(max(q,0.))-r; }
void main(){ vec2 h=vR.zw*.5,c=vR.xy+h,p=vP-c; float r=min(vQ.x,min(h.x,h.y)); float d=sd(p,h,r);
  float a=clamp(.5-d,0.,1.); float sh=exp(-max(d,0.)*max(d,0.)/90.)*.34;
  if(a<=0.){ o=vec4(0,0,0,sh*(1.-uSolid)*vQ.w); return; }
  if(uSolid>.5){ vec3 s=mix(vec3(.055,.075,.11),vec3(.13,.19,.26),vQ.y); float b=smoothstep(-2.,-.5,d); o=vec4(mix(s,vec3(.55,.65,.75),b),1)*a*vQ.w; return; }
  vec2 e=vec2(1,0); vec2 g=normalize(vec2(sd(p+e.xy,h,r)-sd(p-e.xy,h,r),sd(p+e.yx,h,r)-sd(p-e.yx,h,r))+1e-5);
  float bw=min(26.*uRes.y/ (uRes.y>1400.?1400.:uRes.y),min(h.x,h.y)*.9); float t=clamp(1.+d/bw,0.,1.); float k=t*t*t; // bending zone
  vec2 off=-g*k*bw*1.9; vec3 s; float lod=mix(4.6,1.6,k);
  s.r=bgAt(vP+off*.92,lod).r; s.g=bgAt(vP+off,lod).g; s.b=bgAt(vP+off*1.1,lod).b;
  vec2 L=normalize(uLight+vec2(-.5,-.7)); float f=dot(g,L);
  vec3 base=mix(s*uDim*.62+vec3(.008,.014,.026),s*uDim*.85+vec3(.10,.13,.16),vQ.y*.55); // dark enough for white text
  float lm=dot(base,vec3(.3,.59,.11)); base*=min(1.,mix(.25,.31,vQ.y)/max(lm,.001)); // keeps the hue, caps the brightness: white text stays above 4.5:1
  base+=k*.12*s; float line=smoothstep(-2.6,-.9,d)*smoothstep(.6,-.4,d); base+=line*(.16+.75*pow(max(f,0.),2.)+.38*pow(max(-f,0.),3.));
  vec2 lp=(vP-uRes*.5)/uRes.y-uLight*.35; base+=.05*exp(-dot(lp,lp)*5.)*(1.-uCalm);
  base+=vQ.z*.12; o=vec4(base*a,a)*vQ.w+vec4(0,0,0,sh*(1.-a)*vQ.w); }`;
const VF = `#version 300 es
precision highp float; uniform vec2 uRes; uniform vec4 uRect; out vec2 vUv; void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1); vUv=c; vec2 px=uRect.xy+c*uRect.zw; gl_Position=vec4(px.x/uRes.x*2.-1.,1.-px.y/uRes.y*2.,0,1); }`;
const FF = `#version 300 es
precision highp float; uniform sampler2D uTex; uniform vec2 uWall; uniform vec3 uGlow; in vec2 vUv; out vec4 o;
void main(){ vec4 t=texture(uTex,vUv); vec3 c=t.rgb*t.a; float x=vUv.x*8.; float lamp=exp(-pow((x-.23)*7.,2.))*uWall.x+exp(-pow((7.77-x)*7.,2.))*uWall.y; lamp*=smoothstep(0.,.05,vUv.y)*smoothstep(1.,.95,vUv.y); o=vec4(c+uGlow*lamp,t.a); }`;

export const MAX_QUADS = 700, STRIDE = 12;

export class Painter {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', desynchronized: false });
    if (!gl) throw new Error('webgl2');
    this.data = new Float32Array(MAX_QUADS * STRIDE); this.n = 0;
    this.lens = new Float32Array(40 * 8); this.ln = 0;
    this.state = { light: [0, 0], time: 0, fade: 0, dim: 1, calm: 0, solid: 0, marks: 1, wall: [0.25, 0.25], glow: [0.7, 0.9, 1], pal: null, board: [0, 0, 40, 0] };
    this.bg = [null, null]; this.init();
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.init(); this.images && this.upload(this.images); this.bgImg?.forEach((im, k) => im && this.setBg(k, im)); });
  }
  init() {
    const gl = this.gl;
    const prog = (v, f) => {
      const p = gl.createProgram();
      for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); p[t] = h; }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(p[gl.FRAGMENT_SHADER]) || gl.getShaderInfoLog(p[gl.VERTEX_SHADER]) || gl.getProgramInfoLog(p));
      const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
      for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name); }
      return { p, u };
    };
    this.pBg = prog(VBG, FBG); this.pQ = prog(VQ, FQ); this.pL = prog(VL, FL); this.pF = prog(VF, FF);
    this.vaoQ = gl.createVertexArray(); this.bufQ = gl.createBuffer(); gl.bindVertexArray(this.vaoQ); gl.bindBuffer(gl.ARRAY_BUFFER, this.bufQ); gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, STRIDE * 4, i * 16); gl.vertexAttribDivisor(i, 1); }
    this.vaoL = gl.createVertexArray(); this.bufL = gl.createBuffer(); gl.bindVertexArray(this.vaoL); gl.bindBuffer(gl.ARRAY_BUFFER, this.bufL); gl.bufferData(gl.ARRAY_BUFFER, this.lens.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 2; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); }
    this.vao0 = gl.createVertexArray(); this.tex = {}; this.bg = [null, null];
  }
  texture(img, mips) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    if (mips) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
    return t;
  }
  upload(images) { this.images = images; for (const k of ['maps', 'light']) this.tex[k] = this.texture(images[k], false); this.tex.frame = this.texture(images.frame, true); }
  setBg(slot, img) { (this.bgImg ||= [])[slot] = img; if (this.bg[slot]) this.gl.deleteTexture(this.bg[slot]); this.bg[slot] = this.texture(img, true); }
  resize(w, h) { if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; } this.w = w; this.h = h; }
  begin() { this.n = 0; this.ln = 0; }
  quad(x, y, size, turn, kind, mask, mask2, mix, heat, glow, alpha, style) {
    if (this.n >= MAX_QUADS) return;
    const d = this.data, i = this.n++ * STRIDE;
    d[i] = x; d[i + 1] = y; d[i + 2] = size; d[i + 3] = turn; d[i + 4] = kind; d[i + 5] = mask; d[i + 6] = mask2; d[i + 7] = mix; d[i + 8] = heat; d[i + 9] = glow; d[i + 10] = alpha; d[i + 11] = style;
  }
  glass(x, y, w, h, r, tone, press, alpha) {
    if (this.ln >= 40) return;
    this.lens.set([x, y, w, h, r, tone, press, alpha], this.ln++ * 8);
  }
  common(P) {
    const gl = this.gl, s = this.state, u = P.u; gl.useProgram(P.p);
    const im = this.bgImg?.[0], ia = im ? im.width / im.height : 1, a = this.w / this.h; // cover
    const sx = a > ia ? 1 / this.w : 1 / (this.h * ia), sy = a > ia ? ia / this.w : 1 / this.h, zoom = 0.97;
    gl.uniform2f(u.uRes, this.w, this.h); gl.uniform4fv(u.uBoard, s.board); gl.uniform4f(u.uCover, sx * zoom, sy * zoom, 0.5, 0.5);
    gl.uniform2fv(u.uLight, s.light); gl.uniform1f(u.uTime, s.time); gl.uniform1f(u.uFade, s.fade); gl.uniform1f(u.uDim, s.dim); gl.uniform1f(u.uCalm, s.calm); gl.uniform1f(u.uSolid, s.solid);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.bg[0]); gl.uniform1i(u.uBg, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.bg[1] || this.bg[0]); gl.uniform1i(u.uBg2, 1);
  }
  // `lensAt` is how many quads go under the panels (the rest are drawn over them)
  end(under = this.n) {
    if (this.lost || !this.tex.maps || !this.bg[0]) return;
    const gl = this.gl, s = this.state; gl.viewport(0, 0, this.w, this.h); gl.disable(gl.BLEND);
    gl.bindVertexArray(this.vao0); this.common(this.pBg); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (this.n) { gl.bindBuffer(gl.ARRAY_BUFFER, this.bufQ); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, this.n * STRIDE); }
    if (s.board[3] > 0) {
      const c = s.board[2]; gl.useProgram(this.pF.p); gl.uniform2f(this.pF.u.uRes, this.w, this.h); gl.uniform4f(this.pF.u.uRect, s.board[0] - c / 2, s.board[1] - c / 2, c * 8, c * 14);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex.frame); gl.uniform1i(this.pF.u.uTex, 0); gl.uniform2fv(this.pF.u.uWall, s.wall); gl.uniform3fv(this.pF.u.uGlow, s.glow); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    this.quads(0, under);
    if (this.ln) {
      this.common(this.pL); gl.bindVertexArray(this.vaoL); gl.bindBuffer(gl.ARRAY_BUFFER, this.bufL); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.lens, 0, this.ln * 8); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.ln);
    }
    this.quads(under, this.n);
  }
  quads(a, b) {
    if (b <= a) return;
    const gl = this.gl, u = this.pQ.u; this.common(this.pQ); gl.bindVertexArray(this.vaoQ); gl.bindBuffer(gl.ARRAY_BUFFER, this.bufQ);
    for (let i = 0; i < 3; i++) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, STRIDE * 4, a * STRIDE * 4 + i * 16);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.tex.maps); gl.uniform1i(u.uMaps, 2); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.tex.light); gl.uniform1i(u.uLit, 3);
    gl.uniform3fv(u.uPal, this.state.pal); gl.uniform1f(u.uMarks, this.state.marks);
    gl.uniform1f(u.uShadow, 1); gl.uniform2f(u.uShift, 0.05, 0.09); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, b - a);
    gl.uniform1f(u.uShadow, 0); gl.uniform2f(u.uShift, 0, 0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, b - a);
  }
}
