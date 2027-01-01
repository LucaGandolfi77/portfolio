/* Developing the picture: the scene is drawn in linear light with multisampling, then
 *   - contact shadows (SSAO) are measured from its depth at half size and smoothed without crossing edges,
 *   - bloom gathers only what is brighter than white: flames, lamp glass, windows, the sun and the moon,
 *   - the film curve (ACES) brings everything to the screen.
 * Medium does without the contact shadows; Low skips this file entirely (occlusion baked into the maps remains).
 */
import * as T from '../../vendor/three.js';
import { film } from './film.js';

const VERT = /* glsl */`
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const AO = /* glsl */`
  uniform sampler2D tDepth;
  uniform mat4 uInv;
  uniform vec2 uTexel;
  uniform float uProj, uFog;
  varying vec2 vUv;
  vec3 at(vec2 uv) {
    vec4 p = uInv * vec4(vec3(uv, texture2D(tDepth, uv).r) * 2.0 - 1.0, 1.0);
    return p.xyz / p.w;
  }
  void main() {
    vec3 p = at(vUv);
    float dist = -p.z;
    float keep = exp(-pow(dist / 34.0, 2.0)) * exp(-pow(dist * uFog, 2.0));
    if (keep < 0.02) { gl_FragColor = vec4(1.0, dist, 0.0, 1.0); return; }
    // the flatter of the two neighbours on each axis gives a normal that does not bend at silhouettes
    vec3 r = at(vUv + vec2(uTexel.x, 0.0)) - p, l = p - at(vUv - vec2(uTexel.x, 0.0));
    vec3 u = at(vUv + vec2(0.0, uTexel.y)) - p, d = p - at(vUv - vec2(0.0, uTexel.y));
    vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(d.z) ? u : d));
    float R = mix(0.16, 0.5, smoothstep(1.0, 6.0, dist));   // finer up close, where faces and folds are read
    float reach = min(R * uProj / dist, 0.16);
    float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853;
    float sum = 0.0;
    for (int i = 0; i < 12; i++) {
      float k = (float(i) + 0.5) / 12.0, a = turn + k * 6.2831853 * 3.0;
      vec3 v = at(vUv + vec2(cos(a) * uTexel.x / uTexel.y, sin(a)) * k * reach) - p;
      float vv = dot(v, v), f = max(R * R - vv, 0.0);
      sum += f * f * f * max((dot(v, n) - 0.012 - dist * 0.0018) / (0.01 + vv), 0.0);
    }
    float ao = max(0.0, 1.0 - sum * 5.0 * 0.5 / (pow(R, 6.0) * 12.0));
    gl_FragColor = vec4(mix(1.0, ao, keep), dist, 0.0, 1.0);
  }`;

const BLUR = /* glsl */`
  uniform sampler2D tAO;
  uniform vec2 uStep;
  varying vec2 vUv;
  void main() {
    vec2 c = texture2D(tAO, vUv).rg;
    float sum = c.r, w = 1.0;
    for (int i = -3; i <= 3; i++) {
      if (i == 0) continue;
      vec2 s = texture2D(tAO, vUv + uStep * float(i)).rg;
      float k = exp(-float(i * i) * 0.12) * max(0.0, 1.0 - abs(s.g - c.g) / (0.05 + c.g * 0.03));
      sum += s.r * k; w += k;
    }
    gl_FragColor = vec4(sum / w, c.g, 0.0, 1.0);
  }`;

const DOWN = /* glsl */`
  uniform sampler2D tMap;
  uniform vec2 uTexel;
  uniform float uFirst;
  varying vec2 vUv;
  vec3 tap(vec2 o) {
    vec3 c = min(texture2D(tMap, vUv + o * uTexel).rgb, vec3(24.0));
    if (uFirst > 0.5) {
      float l = max(c.r, max(c.g, c.b));
      float soft = clamp(l - 0.9, 0.0, 0.5);
      c *= max(soft * soft, l - 1.15) / max(l, 1e-4);   // only what outshines white
      c /= 1.0 + max(c.r, max(c.g, c.b)) * 0.25;        // single bright pixels must not sparkle
    }
    return c;
  }
  void main() {
    vec3 c = tap(vec2(0.0)) * 0.25;
    c += (tap(vec2(-1.0, -1.0)) + tap(vec2(1.0, -1.0)) + tap(vec2(-1.0, 1.0)) + tap(vec2(1.0, 1.0))) * 0.125;
    c += (tap(vec2(-2.0, 0.0)) + tap(vec2(2.0, 0.0)) + tap(vec2(0.0, -2.0)) + tap(vec2(0.0, 2.0))) * 0.0625;
    gl_FragColor = vec4(c, 1.0);
  }`;

const UP = /* glsl */`
  uniform sampler2D tMap;
  uniform vec2 uTexel;
  varying vec2 vUv;
  void main() {
    vec3 c = texture2D(tMap, vUv).rgb * 0.25;
    for (int i = 0; i < 4; i++) {
      float a = float(i) * 1.5707963;
      c += texture2D(tMap, vUv + vec2(cos(a), sin(a)) * uTexel).rgb * 0.125;
      c += texture2D(tMap, vUv + vec2(cos(a + 0.7853982), sin(a + 0.7853982)) * uTexel * 1.4142).rgb * 0.0625;
    }
    gl_FragColor = vec4(c, 1.0);
  }`;

const FINAL = /* glsl */`
  uniform sampler2D tMap, tBloom, tAO;
  uniform float uBloom, uUseAO;
  uniform vec2 uHalf;
  varying vec2 vUv;
  void main() {
    vec3 c = texture2D(tMap, vUv).rgb;
    if (uUseAO > 0.5) {
      float ao = texture2D(tAO, vUv).r;
      // light itself is never in shadow
      c *= mix(ao, 1.0, smoothstep(0.8, 1.6, max(c.r, max(c.g, c.b))));
    }
    c += texture2D(tBloom, vUv).rgb * uBloom;
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    // a grain of dither: dark skies would show bands otherwise
    gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
  }`;

const MIPS = 5;

let able; // asked once, on a throwaway canvas: the answer decides how the real one is created

/** True when this device can draw in linear light with room for values brighter than white. */
export function canPost() {
  if (able === undefined) {
    const gl = document.createElement('canvas').getContext('webgl2');
    able = Boolean(gl && (gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')));
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  }
  return able;
}

export function createPost(renderer) {
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const stage = new T.Scene();
  stage.add(quad);
  const lens = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const pass = (fragmentShader, uniforms, toneMapped = false) => new T.ShaderMaterial({
    vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped,
  });
  const u = v => ({ value: v });
  const aoMat = pass(AO, { tDepth: u(null), uInv: u(new T.Matrix4()), uTexel: u(new T.Vector2()), uProj: u(1), uFog: u(0) });
  const blurMat = pass(BLUR, { tAO: u(null), uStep: u(new T.Vector2()) });
  const downMat = pass(DOWN, { tMap: u(null), uTexel: u(new T.Vector2()), uFirst: u(0) });
  const upMat = pass(UP, { tMap: u(null), uTexel: u(new T.Vector2()) });
  upMat.blending = T.AdditiveBlending;
  upMat.transparent = true;
  const finalMat = pass(FINAL, { tMap: u(null), tBloom: u(null), tAO: u(null), uBloom: u(0.5), uUseAO: u(0), uHalf: u(new T.Vector2()) }, true);

  let mode = null; // { samples, ao, bloom }
  let main = null;
  let ao = [];
  let mips = [];
  const size = new T.Vector2();

  function release() {
    main?.depthTexture?.dispose();
    main?.dispose();
    for (const t of [...ao, ...mips]) t.dispose();
    main = null;
    ao = [];
    mips = [];
  }

  function allocate(w, h) {
    release();
    const flat = { type: T.HalfFloatType, depthBuffer: false, generateMipmaps: false };
    main = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples: mode.samples, generateMipmaps: false });
    const hw = Math.max(1, w >> 1), hh = Math.max(1, h >> 1);
    if (mode.ao) {
      main.depthTexture = new T.DepthTexture(w, h, T.UnsignedIntType);
      ao = [0, 1].map(() => new T.WebGLRenderTarget(hw, hh, flat));
    }
    for (let i = 0, a = hw, b = hh; i < MIPS; i++, a = Math.max(1, a >> 1), b = Math.max(1, b >> 1)) mips.push(new T.WebGLRenderTarget(a, b, flat));
  }

  function blit(material, target) {
    quad.material = material;
    renderer.setRenderTarget(target);
    renderer.render(stage, lens);
  }

  return {
    get active() { return Boolean(mode); },
    /** settings: null draws straight to the screen, else { samples, ao, bloom }. */
    setMode(settings) {
      mode = canPost() && settings ? settings : null;
      film.uLinear.value = mode ? 1 : 0;
      release();
    },
    render(scene, camera) {
      if (!mode) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
      renderer.getDrawingBufferSize(size);
      if (!main || main.width !== size.x || main.height !== size.y) allocate(size.x, size.y);
      renderer.setRenderTarget(main);
      renderer.render(scene, camera);
      const clear = renderer.autoClear;
      renderer.autoClear = false;

      if (mode.ao) {
        aoMat.uniforms.tDepth.value = main.depthTexture;
        aoMat.uniforms.uInv.value.copy(camera.projectionMatrixInverse);
        aoMat.uniforms.uTexel.value.set(1 / ao[0].width, 1 / ao[0].height);
        aoMat.uniforms.uProj.value = camera.projectionMatrix.elements[5] * 0.5;
        aoMat.uniforms.uFog.value = scene.fog?.density ?? 0;
        blit(aoMat, ao[0]);
        blurMat.uniforms.tAO.value = ao[0].texture;
        blurMat.uniforms.uStep.value.set(1 / ao[0].width, 0);
        blit(blurMat, ao[1]);
        blurMat.uniforms.tAO.value = ao[1].texture;
        blurMat.uniforms.uStep.value.set(0, 1 / ao[0].height);
        blit(blurMat, ao[0]);
      }

      let from = main;
      mips.forEach((to, i) => {
        downMat.uniforms.tMap.value = from.texture;
        downMat.uniforms.uTexel.value.set(1 / from.width, 1 / from.height);
        downMat.uniforms.uFirst.value = i === 0 ? 1 : 0;
        blit(downMat, to);
        from = to;
      });
      for (let i = mips.length - 1; i > 0; i--) {
        upMat.uniforms.tMap.value = mips[i].texture;
        upMat.uniforms.uTexel.value.set(1 / mips[i].width, 1 / mips[i].height);
        blit(upMat, mips[i - 1]);
      }

      finalMat.uniforms.tMap.value = main.texture;
      finalMat.uniforms.tBloom.value = mips[0].texture;
      finalMat.uniforms.tAO.value = ao[0]?.texture ?? null;
      finalMat.uniforms.uUseAO.value = mode.ao ? 1 : 0;
      finalMat.uniforms.uBloom.value = mode.bloom;
      blit(finalMat, null);
      renderer.autoClear = clear;
    },
    /** Debug/QA: bytes held by the render targets. */
    get memory() {
      if (!main) return 0;
      let b = main.width * main.height * (8 + (mode.samples ? mode.samples * 12 : 4));
      for (const t of [...ao, ...mips]) b += t.width * t.height * 8;
      return b;
    },
  };
}
