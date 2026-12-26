// The glass. One WebGL canvas sits behind the page: it paints the living
// background and bends it under every element marked [data-glass]. Because we
// own the background, the refraction is real in every browser, Safari included
// (which draws nothing for SVG filters inside backdrop-filter).
//
// Panels are signed distance fields joined with a smooth minimum, so two drops
// of glass that come close flow into each other.
//
// The canvas follows the page from the main thread: scrolling content would
// trail behind it on a phone. Screens that scroll, and overlays, use the CSS
// glass in app.css instead.

import { onSpring, stepSprings, springsActive } from './spring.js';

const MAX = 16;
const VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
const FRAG = `
precision highp float;
uniform vec2 uRes; uniform float uT, uDark, uDpr; uniform vec2 uLight; uniform vec3 uTouch; uniform vec3 uMood;
uniform int uN; uniform vec4 uBox[${MAX}]; uniform vec4 uSty[${MAX}]; uniform vec4 uTint[${MAX}];

float blob(vec2 p, vec2 c, float r){ vec2 d=p-c; return exp(-dot(d,d)/(r*r)); }
vec3 bg(vec2 px, float detail){
  float m=min(uRes.x,uRes.y); vec2 p=px/m; vec2 e=uRes/m; float t=uT;
  vec2 w=p+.10*vec2(sin(p.y*3.1+t*.23),cos(p.x*2.7-t*.19));
  vec3 base=mix(vec3(.955,.935,.895),vec3(.018,.070,.092),uDark);
  vec3 c1=mix(vec3(1.,.56,.36),vec3(.78,.23,.10),uDark);
  vec3 c2=mix(vec3(.36,.80,.74),vec3(.02,.42,.42),uDark);
  vec3 c3=mix(vec3(1.,.82,.36),vec3(.70,.42,.05),uDark);
  vec3 c4=mix(vec3(.47,.66,1.),vec3(.08,.20,.56),uDark);
  vec3 c=base;
  c=mix(c,c4,.85*blob(w,e*vec2(.86+.06*sin(t*.11),.12),.62));
  c=mix(c,c2,.88*blob(w,e*vec2(.10,.50+.07*cos(t*.13)),.58));
  c=mix(c,c1,.86*blob(w,e*vec2(.80+.08*cos(t*.09),.70),.52));
  c=mix(c,c3,.80*blob(w,e*vec2(.20,.95+.05*sin(t*.12)),.48));
  c=mix(c,uMood,.55*blob(w,e*vec2(.5,.30),.42));
  // contour lines, like a map or the grain of a page: what makes bending visible
  float f=sin(w.x*2.3+t*.07)+cos(w.y*2.0-t*.05)+.6*sin((w.x+w.y)*1.7+t*.04);
  float k=abs(fract(f*3.2)-.5);
  float line=1.-smoothstep(.012,.042,k);
  c+=detail*line*mix(vec3(-.12,-.11,-.09),vec3(.075,.09,.09),uDark);
  return c;
}
void main(){
  vec2 p=vec2(gl_FragCoord.x,uRes.y*uDpr-gl_FragCoord.y)/uDpr;
  float d=1e4; vec2 n=vec2(0.); vec4 tint=vec4(0.); float al=1.; float hh=40.; float press=0.;
  for(int i=0;i<${MAX};i++){
    if(i>=uN) break;
    vec4 b=uBox[i]; float r=uSty[i].x;
    vec2 l=p-b.xy; vec2 s=vec2(l.x<0.?-1.:1.,l.y<0.?-1.:1.);
    vec2 q=abs(l)-b.zw+r; vec2 o=max(q,0.); float lo=length(o);
    float di=lo+min(max(q.x,q.y),0.)-r;
    vec2 ni=lo>.001?o/lo*s:(q.x>q.y?vec2(s.x,0.):vec2(0.,s.y));
    // soft join (radius 18px), blending normals and colours with the same weight
    float h=clamp(.5+.5*(d-di)/18.,0.,1.);
    d=mix(d,di,h)-18.*h*(1.-h);
    n=mix(n,ni,h); tint=mix(tint,uTint[i],h); al=mix(al,uSty[i].y,h); hh=mix(hh,b.w,h); press=mix(press,uSty[i].z,h);
  }
  float nl=length(n); n=nl>.001?n/nl:vec2(0.);
  vec3 col;
  float cover=clamp(.5-d*uDpr,0.,1.)*al;
  if(cover<=0.){
    col=bg(p,1.);
    if(uN>0){ float sh=exp(-max(d-4.*n.y,0.)/16.)*(.55+.45*n.y); col*=1.-mix(.20,.42,uDark)*clamp(sh,0.,1.)*al; }
  } else {
    float edge=clamp(hh*.62,10.,26.);
    float t=clamp(-d/edge,0.,1.); float bend=(1.-t)*(1.-t);
    vec2 off=n*bend*(48.+16.*press);
    float det=mix(.10,1.,bend);
    col=bg(p-off,det);
    if(bend>.02){ // colour fringe only at the rim
      col.r=bg(p-off*1.16,det).r; col.b=bg(p-off*.84,det).b;
    }
    vec3 fill=mix(vec3(1.),vec3(.025,.050,.070),uDark);
    float a=mix(.66,.60,uDark)*(1.-.78*bend);
    col=mix(col,fill,a);
    col=mix(col,tint.rgb,tint.a*(1.-.35*bend));
    // light: a lit rim facing the light, a dimmer one opposite
    float fac=dot(n,uLight);
    float rim=smoothstep(1.7,.2,abs(d+.9));
    float spec=pow(max(fac,0.),2.2)+.45*pow(max(-fac,0.),3.);
    col+=rim*(mix(.20,.12,uDark)+spec*mix(.70,.70,uDark));
    col+=bend*max(fac,0.)*mix(.10,.10,uDark);
    vec2 td=p-uTouch.xy; col+=uTouch.z*exp(-dot(td,td)/5200.)*mix(.10,.11,uDark);
    if(cover<1.) col=mix(bg(p,1.)*mix(.86,.7,uDark),col,cover);
  }
  // fine grain hides banding
  col+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/200.;
  gl_FragColor=vec4(col,1.);
}`;

let gl, canvas, U = {}, els = [], running = false, dark = 1, darkTo = 1, dirty = 2;
let time = 0, last = 0, still = false, slow = 0, crawl = 0, scale = 1.5, enabled = false, idleSkip = 0;
const light = { x: -0.55, y: -0.83, tx: -0.55, ty: -0.83 };
const touch = { x: -999, y: -999, z: 0, to: 0 };
const mood = [0.5, 0.7, 0.7], moodTo = [0.5, 0.7, 0.7];
const box = new Float32Array(MAX * 4), sty = new Float32Array(MAX * 4), tin = new Float32Array(MAX * 4);
export const stats = { frames: 0, cpu: 0, long: 0, scale: () => scale };

function compile() {
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return false;
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'a');
  const loc = gl.getAttribLocation(pr, 'a');
  gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  U = {};
  for (const k of ['uRes', 'uT', 'uDark', 'uDpr', 'uLight', 'uTouch', 'uMood', 'uN', 'uBox', 'uSty', 'uTint']) U[k] = gl.getUniformLocation(pr, k);
  return true;
}

function size() {
  if (!gl) return;
  const s = Math.min(devicePixelRatio || 1, scale);
  canvas.width = Math.round(innerWidth * s); canvas.height = Math.round(innerHeight * s);
  gl.viewport(0, 0, canvas.width, canvas.height);
  dirty = 2;
}

/** No usable WebGL (none, or drawn by the processor): the CSS glass takes over. */
function drop() { gl = null; if (canvas) canvas.hidden = true; document.documentElement.classList.add('no-gl'); }

export function initGlass(cv) {
  canvas = cv;
  onSpring(wake);
  try { gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true }); } catch { gl = null; }
  if (gl) {
    // some browsers accept a processor-drawn WebGL without saying so: far too slow for this shader
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    if (/swiftshader|llvmpipe|softpipe|basic render/i.test(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER))) gl = null;
  }
  if (gl && !compile()) gl = null;
  if (!gl) drop();
  addEventListener('resize', size);
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); document.documentElement.classList.add('no-gl'); running = false; });
  cv.addEventListener('webglcontextrestored', () => { if (gl && compile()) { document.documentElement.classList.remove('no-gl'); size(); wake(); } });
  addEventListener('pointermove', (e) => point(e, 1), { passive: true });
  addEventListener('pointerdown', (e) => point(e, 1), { passive: true });
  for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, () => { touch.to = 0; wake(); }, { passive: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
  size();
  enabled = true;
  wake();
  return !!gl;
}
function point(e, on) {
  touch.x = e.clientX; touch.y = e.clientY; touch.to = on;
  const dx = e.clientX - innerWidth / 2, dy = e.clientY - innerHeight * 0.75;
  const l = Math.hypot(dx, dy) || 1;
  if (l > 60) aim(dx / l, dy / l);
  wake();
}
function aim(x, y) { light.tx = x; light.ty = y; }
/** Tilt, in degrees, moves the light like a lamp above the phone. */
export function tilt(beta, gamma) {
  const x = gamma / 35, y = (beta - 45) / 35 - 0.8, l = Math.hypot(x, y) || 1;
  aim(x / l, y / l); wake();
}
export function setTheme(isDark) { darkTo = isDark ? 1 : 0; wake(); }
export function setMood(rgb) { rgb.forEach((v, i) => { moodTo[i] = v; }); wake(); }
/** still = reduced motion: draw only when something changes. */
export function setStill(v) { still = v; wake(); }
export function setEnabled(v) { enabled = v; if (canvas) canvas.hidden = !v || !gl; if (v) wake(); }

/** Collect the glass elements of the current screen. */
export function scan(root) {
  els = root ? [...root.querySelectorAll('[data-glass]')].slice(0, MAX) : [];
  for (const el of els) el._r = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
  dirty = 2; wake();
}
export function wake() { dirty = Math.max(dirty, 2); if (!running && !document.hidden) { running = true; last = 0; requestAnimationFrame(frame); } }

function frame(now) {
  if (document.hidden) { running = false; return; }
  const dt = last ? Math.min(50, now - last) : 16;
  if (last && now - last > 22) stats.long++;
  const c0 = performance.now();
  stepSprings(dt / 1000);
  const busy = springsActive() || (gl && enabled && (dirty > 0 || touch.z > 0.01 || Math.abs(dark - darkTo) > 0.005 || Math.hypot(light.tx - light.x, light.ty - light.y) > 0.01));
  if (dirty > 0) dirty--;
  last = now;
  // at rest the background drifts at half rate to spare the battery
  if (gl && enabled && !gl.isContextLost() && (busy || (!still && (idleSkip ^= 1)))) draw(dt);
  stats.frames++; stats.cpu += performance.now() - c0;
  // adaptive resolution: drop once if the phone cannot keep up
  if (dt > 24) { if (++slow > 40 && scale > 1) { scale = Math.max(1, scale - 0.25); slow = 0; size(); } } else if (slow > 0) slow -= 0.5;
  // still under 22 fps at the lowest resolution (30 fps in low-power mode is fine): CSS glass from here on
  if (dt > 45 && scale <= 1) { if (gl && ++crawl > 30) drop(); } else if (crawl > 0) crawl--;
  if (!busy && (still || !gl || !enabled)) { running = false; return; }
  requestAnimationFrame(frame);
}

function draw(dt) {
  if (!still) time += dt / 1000 * 1.6;
  const k = 1 - Math.exp(-dt / 160);
  light.x += (light.tx - light.x) * k; light.y += (light.ty - light.y) * k;
  touch.z += (touch.to - touch.z) * k;
  dark = still ? darkTo : dark + (darkTo - dark) * k;
  for (let i = 0; i < 3; i++) mood[i] += (moodTo[i] - mood[i]) * k * 0.4;
  let n = 0;
  for (const el of els) {
    if (!el.isConnected) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || el._o < 0.02) continue;
    const j = n * 4, sc = r.width / (el.offsetWidth || r.width), t = el._tint;
    box[j] = r.left + r.width / 2; box[j + 1] = r.top + r.height / 2; box[j + 2] = r.width / 2; box[j + 3] = r.height / 2;
    sty[j] = Math.min((el._r || 0) * sc, r.width / 2, r.height / 2); sty[j + 1] = el._o ?? 1; sty[j + 2] = el._press || 0;
    tin[j] = t ? t[0] : 0; tin[j + 1] = t ? t[1] : 0; tin[j + 2] = t ? t[2] : 0; tin[j + 3] = t ? t[3] : 0;
    n++;
  }
  gl.uniform2f(U.uRes, innerWidth, innerHeight);
  gl.uniform1f(U.uDpr, canvas.width / innerWidth);
  gl.uniform1f(U.uT, time); gl.uniform1f(U.uDark, dark);
  gl.uniform2f(U.uLight, light.x, light.y); gl.uniform3f(U.uTouch, touch.x, touch.y, touch.z);
  gl.uniform3f(U.uMood, mood[0], mood[1], mood[2]);
  gl.uniform1i(U.uN, n);
  gl.uniform4fv(U.uBox, box); gl.uniform4fv(U.uSty, sty); gl.uniform4fv(U.uTint, tin);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
