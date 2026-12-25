/* Post-processing without three's examples: the scene renders into a half-float target, the
   brightest light (gold glints, flames, the sun) is blurred down a small mip chain for bloom, and
   a radial blur toward the sun's screen position draws light shafts through the colonnades.
   Tone mapping (ACES) and sRGB happen once, in the final composite.
   level 0 = off (direct render), 1 = bloom, 2 = bloom + sun shafts. Nothing allocates per frame. */
import * as T from '../../vendor/three.js';

const quadVert = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const brightFrag = `uniform sampler2D tSrc; uniform float uThreshold; varying vec2 vUv;
void main(){ vec3 c = texture2D(tSrc, vUv).rgb; float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  if (!(l < 1.0e4)) { c = vec3(0.0); l = 0.0; } // one broken pixel must not spread
  float k = smoothstep(uThreshold, uThreshold * 1.8, l); gl_FragColor = vec4(c * k, 1.0); }`;

/* 13-tap downsample / 9-tap tent upsample (the "dual filter" family): cheap and steady */
const downFrag = `uniform sampler2D tSrc; uniform vec2 uTexel; varying vec2 vUv;
void main(){ vec2 t = uTexel;
  vec3 c = texture2D(tSrc, vUv).rgb * 0.5;
  c += texture2D(tSrc, vUv + vec2(-t.x, -t.y)).rgb * 0.125; c += texture2D(tSrc, vUv + vec2(t.x, -t.y)).rgb * 0.125;
  c += texture2D(tSrc, vUv + vec2(-t.x, t.y)).rgb * 0.125; c += texture2D(tSrc, vUv + vec2(t.x, t.y)).rgb * 0.125;
  gl_FragColor = vec4(c, 1.0); }`;
const upFrag = `uniform sampler2D tSrc; uniform sampler2D tPrev; uniform vec2 uTexel; varying vec2 vUv;
void main(){ vec2 t = uTexel; vec3 c = vec3(0.0);
  c += texture2D(tSrc, vUv + vec2(-t.x, 0.0)).rgb; c += texture2D(tSrc, vUv + vec2(t.x, 0.0)).rgb;
  c += texture2D(tSrc, vUv + vec2(0.0, -t.y)).rgb; c += texture2D(tSrc, vUv + vec2(0.0, t.y)).rgb;
  c *= 0.25; gl_FragColor = vec4(c + texture2D(tPrev, vUv).rgb, 1.0); }`;

/* light scattering: march from each pixel toward the sun, accumulating the bright sky */
const raysFrag = `uniform sampler2D tSrc; uniform vec2 uSun; uniform float uStrength; varying vec2 vUv;
void main(){ vec2 d = (vUv - uSun) * (1.0 / 40.0) * 0.92; vec2 uv = vUv; float w = 1.0; vec3 acc = vec3(0.0);
  for (int i = 0; i < 40; i++) { uv -= d; acc += texture2D(tSrc, uv).rgb * w; w *= 0.955; }
  gl_FragColor = vec4(acc * (uStrength / 40.0), 1.0); }`;

const compFrag = `uniform sampler2D tScene; uniform sampler2D tBloom; uniform sampler2D tRays; uniform float uBloom; uniform float uRays; uniform vec3 uRayTint; varying vec2 vUv;
void main(){ vec3 c = texture2D(tScene, vUv).rgb + texture2D(tBloom, vUv).rgb * uBloom + texture2D(tRays, vUv).rgb * uRays * uRayTint;
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function createPost(renderer, scene, camera) {
  const MIPS = 5;
  const rtOpts = { type: T.HalfFloatType, depthBuffer: false };
  let sceneRT = null;
  const bright = new T.WebGLRenderTarget(1, 1, rtOpts);
  const down = Array.from({ length: MIPS }, () => new T.WebGLRenderTarget(1, 1, rtOpts));
  const up = Array.from({ length: MIPS }, () => new T.WebGLRenderTarget(1, 1, rtOpts));
  const raysRT = new T.WebGLRenderTarget(1, 1, rtOpts);
  const black = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  black.needsUpdate = true;

  const mk = (frag, uniforms, toneMapped = false) => new T.ShaderMaterial({ vertexShader: quadVert, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, toneMapped });
  const brightMat = mk(brightFrag, { tSrc: { value: null }, uThreshold: { value: 1.05 } });
  const downMat = mk(downFrag, { tSrc: { value: null }, uTexel: { value: new T.Vector2() } });
  const upMat = mk(upFrag, { tSrc: { value: null }, tPrev: { value: black }, uTexel: { value: new T.Vector2() } });
  const raysMat = mk(raysFrag, { tSrc: { value: null }, uSun: { value: new T.Vector2(0.5, 0.8) }, uStrength: { value: 0 } });
  const compMat = mk(compFrag, { tScene: { value: null }, tBloom: { value: black }, tRays: { value: black }, uBloom: { value: 0.55 }, uRays: { value: 0 }, uRayTint: { value: new T.Color(1, 0.86, 0.6) } }, true);

  const quad = new T.Mesh(new T.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const qScene = new T.Scene();
  qScene.add(quad);
  const qCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const pass = (mat, target) => { quad.material = mat; renderer.setRenderTarget(target); renderer.render(qScene, qCam); };

  let shafts = 1, level = 2, w = 0, h = 0, samples = 4;
  const size = new T.Vector2();
  const sunWorld = new T.Vector3(), sunNdc = new T.Vector3(), camDir = new T.Vector3();

  function resize() {
    renderer.getDrawingBufferSize(size);
    if (size.x === w && size.y === h && sceneRT) return;
    w = size.x; h = size.y;
    sceneRT?.dispose();
    sceneRT = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples });
    let mw = Math.max(1, w >> 1), mh = Math.max(1, h >> 1);
    bright.setSize(mw, mh);
    for (let i = 0; i < MIPS; i++) { mw = Math.max(1, mw >> 1); mh = Math.max(1, mh >> 1); down[i].setSize(mw, mh); up[i].setSize(mw, mh); }
    raysRT.setSize(Math.max(1, w >> 2), Math.max(1, h >> 2));
  }

  return {
    /* bright hours need less glow, or stone and sky wash out */
    setGlow(bloom = 0.55, threshold = 1.05, rays = 1) { compMat.uniforms.uBloom.value = bloom; brightMat.uniforms.uThreshold.value = threshold; shafts = rays; },
    get level() { return level; },
    setLevel(l, msaa = 4) {
      level = l;
      if (msaa !== samples) { samples = msaa; w = 0; }
    },
    /* sunDir: normalized world direction to the sun; tone exposure stays on the renderer */
    render(sunDir) {
      if (level === 0) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
      resize();
      renderer.setRenderTarget(sceneRT);
      renderer.render(scene, camera);

      brightMat.uniforms.tSrc.value = sceneRT.texture;
      pass(brightMat, bright);
      let src = bright;
      for (let i = 0; i < MIPS; i++) {
        downMat.uniforms.tSrc.value = src.texture;
        downMat.uniforms.uTexel.value.set(1 / src.width, 1 / src.height);
        pass(downMat, down[i]);
        src = down[i];
      }
      let prev = null;
      for (let i = MIPS - 1; i >= 0; i--) {
        upMat.uniforms.tSrc.value = down[i].texture;
        upMat.uniforms.tPrev.value = prev ? prev.texture : black;
        upMat.uniforms.uTexel.value.set(1 / down[i].width, 1 / down[i].height);
        pass(upMat, up[i]);
        prev = up[i];
      }
      compMat.uniforms.tBloom.value = up[0].texture;

      /* sun shafts: only while the sun is in front of the camera */
      let rays = 0;
      if (level >= 2) {
        camera.getWorldDirection(camDir);
        const facing = camDir.dot(sunDir);
        if (facing > 0.1) {
          sunWorld.copy(camera.position).addScaledVector(sunDir, 300);
          sunNdc.copy(sunWorld).project(camera);
          const sx = sunNdc.x * 0.5 + 0.5, sy = sunNdc.y * 0.5 + 0.5;
          const edge = Math.max(0, 1 - Math.max(Math.abs(sx - 0.5), Math.abs(sy - 0.5)) * 1.1);
          rays = Math.min(1, (facing - 0.1) * 2) * Math.min(1, edge * 1.5);
          if (rays > 0.01) {
            raysMat.uniforms.tSrc.value = bright.texture;
            raysMat.uniforms.uSun.value.set(sx, sy);
            raysMat.uniforms.uStrength.value = 1.6;
            pass(raysMat, raysRT);
          }
        }
      }
      compMat.uniforms.tRays.value = rays > 0.01 ? raysRT.texture : black;
      compMat.uniforms.uRays.value = rays * shafts;
      compMat.uniforms.tScene.value = sceneRT.texture;
      pass(compMat, null);
    },
  };
}
