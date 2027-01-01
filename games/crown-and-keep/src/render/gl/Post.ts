/**
 * High quality only: the picture is drawn aside with its depth, corners and folds are darkened (ambient occlusion in screen space)
 * and what shines beyond white spills a little light around itself (bloom). Four-sample antialiasing as on the plain canvas.
 */
import { BufferAttribute, BufferGeometry, DepthTexture, LinearFilter, Mesh, type PerspectiveCamera, NearestFilter, OrthographicCamera, ShaderMaterial, type Texture, UnsignedIntType, Vector2, Vector4, WebGLRenderTarget, type WebGLRenderer } from 'three';

const VERT = 'varying vec2 vAt; void main() { vAt = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const AO = /* glsl */ `
precision highp float;
uniform highp sampler2D uDepth;
uniform vec4 uLens; // tangent across, tangent up, near, far
uniform vec2 uSize;
varying vec2 vAt;
float far(vec2 at) { float z = texture2D(uDepth, at).r * 2.0 - 1.0; return 2.0 * uLens.z * uLens.w / (uLens.w + uLens.z - z * (uLens.w - uLens.z)); }
vec3 place(vec2 at) { float d = far(at); return vec3((at * 2.0 - 1.0) * uLens.xy * d, -d); }
void main() {
  vec3 P = place(vAt);
  vec2 px = 1.0 / uSize;
  vec3 r = place(vAt + vec2(px.x, 0.0)) - P, l = P - place(vAt - vec2(px.x, 0.0));
  vec3 u = place(vAt + vec2(0.0, px.y)) - P, d = P - place(vAt - vec2(0.0, px.y));
  if (vAt.x > 1.0 - px.x * 1.5) r = l;
  if (vAt.x < px.x * 1.5) l = r;
  if (vAt.y > 1.0 - px.y * 1.5) u = d;
  if (vAt.y < px.y * 1.5) d = u;
  vec3 N = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(d.z) ? u : d));
  float turn = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))) * 6.2832;
  float reach = 0.85, dark = 0.0;
  vec2 wide = reach / (uLens.xy * -P.z) * 0.5;
  for (int i = 0; i < 11; i++) {
    float k = (float(i) + 0.6) / 11.0;
    float a = turn + float(i) * 2.39996;
    vec2 to = vAt + vec2(cos(a), sin(a)) * k * wide;
    if (min(min(to.x, to.y), min(1.0 - to.x, 1.0 - to.y)) < 0.0) continue;
    vec3 v = place(to) - P;
    float far2 = dot(v, v);
    dark += max(0.0, dot(v, N) - 0.025) / (far2 + 0.02) * max(0.0, 1.0 - far2 / (reach * reach)) * 0.34;
  }
  gl_FragColor = vec4(vec3(clamp(1.0 - dark / 11.0 * 3.4, 0.0, 1.0)), 1.0);
}`;

const GLOW = /* glsl */ `
precision highp float;
uniform sampler2D uFrom;
uniform vec2 uStep;
uniform float uFirst;
varying vec2 vAt;
vec3 at(vec2 o) { vec4 c = texture2D(uFrom, vAt + o * uStep); return uFirst > 0.5 ? c.rgb * c.a : c.rgb; }
void main() {
  vec3 c = at(vec2(0.0)) * 0.196;
  for (int i = 1; i < 5; i++) {
    float o = float(i) * 1.7, w = i == 1 ? 0.175 : i == 2 ? 0.121 : i == 3 ? 0.066 : 0.040;
    vec2 d = uFirst > 0.5 ? vec2(o, 0.0) : vec2(0.0, o);
    c += (at(d) + at(-d)) * w;
  }
  gl_FragColor = vec4(c, 1.0);
}`;

const LAST = /* glsl */ `
precision highp float;
uniform sampler2D uColour, uDark, uGlow;
uniform vec2 uSize;
varying vec2 vAt;
void main() {
  vec3 c = texture2D(uColour, vAt).rgb;
  // The noise of the occlusion repeats every four points: a box of four by four removes it.
  vec2 px = 1.0 / uSize;
  float a = 0.0;
  for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) a += texture2D(uDark, vAt + (vec2(x, y) * 2.0 - 1.0) * px).r * 0.25;
  c *= mix(vec3(0.30, 0.28, 0.36), vec3(1.0), a);
  vec3 g = texture2D(uGlow, vAt).rgb * 0.55;
  c = 1.0 - (1.0 - c) * (1.0 - clamp(g, 0.0, 1.0));
  gl_FragColor = vec4(c, 1.0);
}`;

export class Post {
  private readonly picture: WebGLRenderTarget;
  private readonly dark = new WebGLRenderTarget(1, 1, { depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter });
  private readonly glow = [0, 1].map(() => new WebGLRenderTarget(1, 1, { depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter }));
  private readonly lens = { value: new Vector4() };
  private readonly half = { value: new Vector2(1, 1) };
  private readonly across = { value: new Vector2() };
  private readonly down = { value: new Vector2() };
  private readonly camera = new OrthographicCamera();
  private readonly sheet = new Mesh(new BufferGeometry());
  private readonly passes: Record<'dark' | 'across' | 'down' | 'last', ShaderMaterial>;
  private width = 0;
  private height = 0;

  constructor() {
    const depth = new DepthTexture(1, 1, UnsignedIntType);
    depth.minFilter = depth.magFilter = NearestFilter;
    this.picture = new WebGLRenderTarget(1, 1, { samples: 4, depthTexture: depth, minFilter: LinearFilter, magFilter: LinearFilter });
    this.sheet.geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.sheet.frustumCulled = false;
    const pass = (fragmentShader: string, uniforms: Record<string, { value: unknown }>) => new ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false });
    const value = (v: Texture | number) => ({ value: v });
    this.passes = {
      dark: pass(AO, { uDepth: value(depth), uLens: this.lens, uSize: this.half }),
      across: pass(GLOW, { uFrom: value(this.picture.texture), uStep: this.across, uFirst: value(1) }),
      down: pass(GLOW, { uFrom: value(this.glow[0]!.texture), uStep: this.down, uFirst: value(0) }),
      last: pass(LAST, { uColour: value(this.picture.texture), uDark: value(this.dark.texture), uGlow: value(this.glow[1]!.texture), uSize: this.half }),
    };
  }

  /** Where the scene is to be drawn, in device pixels. */
  begin(width: number, height: number): WebGLRenderTarget {
    if (width !== this.width || height !== this.height) {
      this.width = width;
      this.height = height;
      this.picture.setSize(width, height);
      const [w, h] = [Math.ceil(width / 2), Math.ceil(height / 2)];
      this.dark.setSize(w, h);
      this.half.value.set(w, h);
      const [gw, gh] = [Math.ceil(width / 4), Math.ceil(height / 4)];
      for (const target of this.glow) target.setSize(gw, gh);
      this.across.value.set(1 / gw, 1 / gh);
      this.down.value.set(1 / gw, 1 / gh);
    }
    return this.picture;
  }

  /** From the scene just drawn to the canvas. */
  end(renderer: WebGLRenderer, camera: PerspectiveCamera): void {
    const up = Math.tan((camera.fov * Math.PI) / 360);
    this.lens.value.set(up * camera.aspect, up, camera.near, camera.far);
    for (const [name, target] of [['dark', this.dark], ['across', this.glow[0]!], ['down', this.glow[1]!], ['last', null]] as const) {
      this.sheet.material = this.passes[name];
      renderer.setRenderTarget(target);
      renderer.render(this.sheet, this.camera);
    }
  }

  get bytes(): number {
    // Four samples of colour and depth, the two they are resolved into, and the small ones.
    return this.width * this.height * (4 * 8 + 8 + 1 + 0.5);
  }

  dispose(): void {
    for (const target of [this.picture, this.dark, ...this.glow]) target.dispose();
    this.picture.depthTexture?.dispose();
    for (const pass of Object.values(this.passes)) pass.dispose();
    this.sheet.geometry.dispose();
  }
}
