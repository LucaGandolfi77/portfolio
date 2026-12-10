/* Reflective surfaces: a planar mirror (the scene seen from a camera flipped below the plane,
   rendered at reduced size) distorted by scrolling ripples, mixed by Fresnel with the surface's
   own colour, plus a sharp glint of the sun. Used for the Duat's river and the polished gold floor
   of the Hall of the Golden Scales. When reflections are off, the sky colours stand in. */
import * as T from '../../vendor/three.js';

const vert = `uniform mat4 uTexMat; varying vec4 vRefl; varying vec3 vW;
#include <fog_pars_vertex>
void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vRefl = uTexMat * w; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`;

const frag = `uniform sampler2D tRefl; uniform float uHasRefl; uniform float uTime; uniform vec3 uDeep; uniform vec3 uShallow;
uniform vec3 uSky; uniform vec3 uHorizon; uniform vec3 uSunDir; uniform vec3 uSunCol; uniform float uRipple; uniform float uMirror;
uniform float uScale; uniform float uTiles; uniform vec3 uTint; uniform float uGlow; uniform float uOverlay;
varying vec4 vRefl; varying vec3 vW;
#include <fog_pars_fragment>
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
float waves(vec2 p){ return n(p * uScale + vec2(uTime * 0.35, uTime * 0.1)) * 0.6 + n(p * uScale * 2.7 - vec2(uTime * 0.2, uTime * 0.45)) * 0.4; }
void main(){
  vec2 e = vec2(0.08, 0.0);
  float w0 = waves(vW.xz);
  vec3 nrm = normalize(vec3((w0 - waves(vW.xz + e.xy)) * uRipple * 12.0, 1.0, (w0 - waves(vW.xz + e.yx)) * uRipple * 12.0));
  vec3 view = normalize(cameraPosition - vW);
  float fres = 0.04 + 0.96 * pow(1.0 - max(dot(view, nrm), 0.0), 5.0);
  fres = mix(fres, 1.0, uMirror);
  vec3 refl;
  if (uHasRefl > 0.5) {
    vec4 c = vRefl; c.xy += nrm.xz * uRipple * 2.5 * c.w;
    refl = texture2DProj(tRefl, c).rgb;
  } else {
    vec3 r = reflect(-view, nrm);
    refl = mix(uHorizon, uSky, pow(max(r.y, 0.0), 0.6));
  }
  /* the floor's own surface: deep and shallow tones, with gold tiles in the Hall */
  vec3 base = mix(uDeep, uShallow, w0);
  if (uTiles > 0.5) { vec2 g = abs(fract(vW.xz / 2.0) - 0.5); base *= 0.85 + 0.15 * step(0.47, max(g.x, g.y)); }
  vec3 hlf = normalize(normalize(uSunDir) + view);
  vec3 glint = uSunCol * pow(max(dot(nrm, hlf), 0.0), 380.0) * 6.0;
  if (uOverlay > 0.5) {
    /* added over a floor that keeps its own shading and shadows */
    gl_FragColor = vec4(refl * uTint * fres * uGlow + glint * 0.5, 1.0);
  } else {
    vec3 col = mix(base, refl * uTint, fres) + base * uGlow * pow(w0, 4.0) * 2.0 + glint;
    gl_FragColor = vec4(col, 1.0);
  }
  #include <fog_fragment>
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/* deep / shallow / tint: [r, g, b] in linear light (may exceed 1 for molten metal).
   overlay: additive reflection layer over an existing floor, glow then scales the reflection. */
export function createWater({ width, depth, y = 0, deep = [0.06, 0.16, 0.26], shallow = [0.1, 0.42, 0.46], tint = [1, 1, 1], glow = 0, ripple = 0.05, mirror = 0, scale = 0.45, tiles = false, overlay = false }) {
  const col = c => new T.Color().setRGB(c[0], c[1], c[2], T.LinearSRGBColorSpace);
  const uniforms = T.UniformsUtils.merge([T.UniformsLib.fog, {
    tRefl: { value: null }, uHasRefl: { value: 0 }, uTime: { value: 0 }, uTexMat: { value: new T.Matrix4() },
    uDeep: { value: col(deep) }, uShallow: { value: col(shallow) }, uTint: { value: col(tint) }, uGlow: { value: glow }, uOverlay: { value: overlay ? 1 : 0 },
    uSky: { value: new T.Color(0x4f8fdc) }, uHorizon: { value: new T.Color(0xffe2a8) },
    uSunDir: { value: new T.Vector3(0, 1, 0) }, uSunCol: { value: new T.Color(0xfff0c8) },
    uRipple: { value: ripple }, uMirror: { value: mirror }, uScale: { value: scale }, uTiles: { value: tiles ? 1 : 0 },
  }]);
  const mesh = new T.Mesh(new T.PlaneGeometry(width, depth), new T.ShaderMaterial({ uniforms, vertexShader: vert, fragmentShader: frag, fog: true, ...(overlay ? { transparent: true, blending: T.AdditiveBlending, depthWrite: false } : {}) }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  mesh.receiveShadow = false;
  mesh.userData.water = true;
  mesh.userData.uniforms = uniforms;
  return mesh;
}

/* One mirror for the zone: renders the reflection for whichever water mesh is active. */
export function createMirror(renderer) {
  const rt = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType });
  const cam = new T.PerspectiveCamera();
  const plane = new T.Plane();
  const bias = new T.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  const target = new T.Vector3(), dir = new T.Vector3(), size = new T.Vector2(), up = new T.Vector3(0, 1, 0);
  const was = [];
  let scale = 0.5;
  return {
    setScale(s) { scale = s; },
    /* hide: objects that must not appear in the reflection (the water itself, first-person hands) */
    render(water, scene, camera, hide) {
      const u = water.userData.uniforms;
      if (scale <= 0) { u.uHasRefl.value = 0; return; }
      renderer.getDrawingBufferSize(size);
      const w = Math.max(64, Math.floor(size.x * scale)), h = Math.max(64, Math.floor(size.y * scale));
      if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
      const y = water.position.y;
      if (camera.position.y < y) { u.uHasRefl.value = 0; return; }
      cam.copy(camera, false);
      cam.position.set(camera.position.x, 2 * y - camera.position.y, camera.position.z);
      camera.getWorldDirection(dir);
      target.copy(camera.position).add(dir);
      target.y = 2 * y - target.y;
      cam.up.set(0, 1, 0);
      cam.lookAt(target);
      cam.updateMatrixWorld();
      cam.projectionMatrix.copy(camera.projectionMatrix);
      u.uTexMat.value.copy(bias).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
      plane.set(up, -y - 0.02);
      const prevPlanes = renderer.clippingPlanes, prevTarget = renderer.getRenderTarget(), prevShadow = renderer.shadowMap.autoUpdate;
      renderer.clippingPlanes = [plane];
      renderer.shadowMap.autoUpdate = false;
      water.visible = false;
      for (let i = 0; i < hide.length; i++) { was[i] = !!hide[i]?.visible; if (hide[i]) hide[i].visible = false; }
      renderer.setRenderTarget(rt);
      renderer.clear();
      renderer.render(scene, cam);
      for (let i = 0; i < hide.length; i++) if (hide[i]) hide[i].visible = was[i];
      water.visible = true;
      renderer.clippingPlanes = prevPlanes;
      renderer.shadowMap.autoUpdate = prevShadow;
      renderer.setRenderTarget(prevTarget);
      u.tRefl.value = rt.texture;
      u.uHasRefl.value = 1;
    },
  };
}
