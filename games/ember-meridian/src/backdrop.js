/**
 * Deep-space backdrop. The clouds are computed once per sector on the GPU into a tiling
 * texture, then drawn in two parallax layers with the sector's own colours.
 */
import * as THREE from '../../_vendor/three.module.js';

const SIZE = 1024;

/** Two cloud hues per sector (degrees), plus how strong they glow. Neighbours never look alike. */
const SKIES = {
  '1-1': [14, 188, 1], '1-2': [345, 232, 0.95], '1-3': [32, 300, 0.9], '1-4': [8, 210, 1.05],
  '1-5': [356, 268, 1], '1-6': [24, 150, 0.9], '1-7': [334, 190, 1.05], '1-8': [4, 44, 0.95],
  '2-1': [208, 280, 1], '2-2': [190, 336, 0.95], '2-3': [174, 244, 1], '2-4': [222, 36, 0.95],
  '2-5': [200, 312, 1.05], '2-6': [232, 172, 1], '2-7': [186, 20, 0.9], '2-8': [246, 200, 1.1],
  '3-1': [150, 44, 0.95], '3-2': [166, 206, 0.95], '3-3': [96, 186, 0.85], '3-4': [142, 292, 0.95],
  '3-5': [128, 28, 0.9], '3-6': [160, 260, 1], '3-7': [80, 336, 0.85], '3-8': [172, 56, 1],
  '4-1': [2, 28, 1.1], '4-2': [212, 188, 1.1], '4-3': [134, 74, 1], '4-4': [282, 200, 1.1], '4-5': [316, 38, 1.15],
  '5-1': [20, 340, 0.85], '5-2': [40, 270, 0.9], '5-3': [288, 330, 1.2],
  '1-BL': [262, 10, 0.8], '2-BL': [250, 196, 0.8], '3-BL': [270, 156, 0.8],
};

export function sectorSky(id) {
  if (SKIES[id]) return SKIES[id];
  let h = 11;
  for (const ch of id) h = (h * 33 + ch.charCodeAt(0)) >>> 0;
  return [h % 360, (h % 360 + 120 + (h >> 9) % 120) % 360, 1];
}

export function seededRandom(id) {
  let seed = 7;
  for (const ch of id) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
}

const CLOUDS = `
  precision highp float;
  varying vec2 vUv; uniform vec2 uSeed;
  float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float n(vec2 p, float per, float s) {
    vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    vec2 a = mod(i, per) + s, b = mod(i + 1.0, per) + s;
    return mix(mix(h(a), h(vec2(b.x, a.y)), f.x), mix(h(vec2(a.x, b.y)), h(b), f.x), f.y);
  }
  float fbm(vec2 p, float per, float s) {
    float v = 0.0, k = 0.5;
    for (int i = 0; i < 6; i++) { v += k * n(p, per, s); p *= 2.0; per *= 2.0; k *= 0.5; s += 17.0; }
    return v;
  }
  void main() {
    float s = uSeed.x;
    vec2 p = vUv * 4.0;
    vec2 w = vec2(fbm(p, 4.0, s), fbm(p, 4.0, s + 91.0)) - 0.5;
    float a = fbm(p + w * 2.6, 4.0, s + 200.0);
    float r = 0.0, k = 0.55, per = 5.0; vec2 q = vUv * 5.0 + w * 1.8;
    for (int i = 0; i < 5; i++) { float v = 1.0 - abs(2.0 * n(q, per, s + 320.0 + float(i) * 13.0) - 1.0); r += k * v * v; q *= 2.0; per *= 2.0; k *= 0.48; }
    float dust = fbm(vUv * 6.0 + w * 3.0, 6.0, s + 500.0);
    gl_FragColor = vec4(smoothstep(0.44, 0.74, a), smoothstep(0.55, 1.05, r), smoothstep(0.42, 0.7, dust), fbm(vUv * 12.0, 12.0, s + 640.0));
  }`;

const SKY = `
  varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uOff; uniform vec3 uBase, uA, uB; uniform float uGlow;
  float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  void main() {
    vec2 far = vUv + uOff * 0.0011, near = vUv * 1.35 + uOff * 0.0021 + 0.37;
    vec4 f = texture2D(tMap, far), g = texture2D(tMap, near);
    float detail = texture2D(tMap, far * 3.0).a * 0.7 + texture2D(tMap, near * 5.0).a * 0.5;
    // One hue runs into the other across the sector, like a painted sky
    float turn = smoothstep(0.2, 0.6, texture2D(tMap, far * 0.5 + 0.21).r + (detail - 0.55) * 0.6);
    vec3 paint = mix(uA, uB, turn);
    // Opposite hues would add up to grey, so where one cloud is dense the other steps back
    float a = f.r * (0.35 + detail), b = g.g * (1.0 - 0.8 * f.r) * (0.4 + detail);
    a *= 1.0 - 0.6 * min(1.0, b);
    vec3 col = uBase * 0.5 + paint * (0.018 + 0.06 * detail * detail + a * 0.16 + a * a * 0.66) * uGlow + uB * (b * b * 0.42) * uGlow;
    col += mix(paint, vec3(1.0, 0.95, 0.85), 0.55) * pow(a * (0.62 + 0.55 * g.g), 4.0) * 0.7 * uGlow;
    col *= 1.0 - 0.86 * g.b * (1.0 - 0.35 * f.g);
    col = col * 0.34 + uBase * 0.12; // near black: ships, stars and the planet carry the picture
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
    gl_FragColor.rgb += (h(gl_FragCoord.xy) - 0.5) * 0.009; // hides the steps of dark gradients on screen, never in the texture
  }`;

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';

export class Backdrop {
  constructor(renderer, scene) {
    this.renderer = renderer;
    this.target = new THREE.WebGLRenderTarget(SIZE, SIZE, {
      wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false,
    });
    this.gen = new THREE.Scene();
    this.genMat = new THREE.ShaderMaterial({ uniforms: { uSeed: { value: new THREE.Vector2() } }, vertexShader: VERT, fragmentShader: CLOUDS, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
    this.gen.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.genMat));
    this.genCam = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1);

    const plane = new THREE.PlaneGeometry(520, 520);
    plane.rotateX(-Math.PI / 2);
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        tMap: { value: this.target.texture }, uOff: { value: new THREE.Vector2() }, uGlow: { value: 1 },
        uBase: { value: new THREE.Color() }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() },
      },
      vertexShader: VERT, fragmentShader: SKY, depthWrite: false,
    });
    this.mesh = new THREE.Mesh(plane, this.mat);
    this.mesh.renderOrder = -10;
    this.mesh.position.y = -62;
    scene.add(this.mesh);
    this.base = new THREE.Color();
  }

  paint(id) {
    const [a, b, glow] = sectorSky(id);
    const u = this.mat.uniforms;
    this.base.setHSL(a / 360, 0.6, 0.02).lerp(new THREE.Color().setHSL(228 / 360, 0.55, 0.035), 0.65);
    u.uBase.value.copy(this.base);
    u.uA.value.setHSL(a / 360, 0.8, 0.43);
    u.uB.value.setHSL(b / 360, 0.72, 0.46);
    u.uGlow.value = glow;
    this.genMat.uniforms.uSeed.value.x = Math.floor(seededRandom(id)() * 400);
    const was = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(this.target);
    this.renderer.render(this.gen, this.genCam);
    this.renderer.setRenderTarget(was);
  }

  follow(f) {
    this.mesh.position.x = f.x;
    this.mesh.position.z = f.z;
    this.mat.uniforms.uOff.value.set(f.x, -f.z);
  }
}
