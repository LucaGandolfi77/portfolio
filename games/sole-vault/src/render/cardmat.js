/* The card: a rounded slab with a GLSL face. One shader, seven finishes:
 * GR matte · QS spot-UV gloss · TIER ZERO embossed foil · COLLAB prism holo · SAMPLE blueprint ·
 * F&F gold iridescent full art (+ particle aura) · GRAIL animated iridescence.
 * Icy-sole glints sit on the mask's blue channel, rarity metal on the border, UV layer behind a uniform. */
import { T } from './stage.js';
import { drawCard, drawBack } from './cardface.js';

export const CARD_W = 0.63;
export const CARD_H = 0.88;
const RARITY_INDEX = { GR: 0, QS: 1, T0: 2, COLLAB: 3, SAMPLE: 4, FNF: 5, GRAIL: 6 };
const METAL = { GR: '#9aa0a6', QS: '#7cc6ff', T0: '#e6ebf2', COLLAB: '#ff8be0', SAMPLE: '#d9d2bf', FNF: '#ffd76a', GRAIL: '#ffffff' };

const vert = /* glsl */ `
varying vec2 vUv;
varying vec3 vN;
varying vec3 vV;
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vN = normalize(mat3(modelMatrix) * normal);
  vV = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const frag = /* glsl */ `
uniform sampler2D uFace;
uniform sampler2D uMask;
uniform sampler2D uEmboss;
uniform sampler2D uUvTex;
uniform float uRarity;
uniform float uTime;
uniform float uUv;
uniform float uHasUv;
uniform float uGlow;
uniform vec2 uTilt;
uniform vec3 uMetal;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vV;

vec3 hue(float h) {
  return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
}
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }

void main() {
  vec4 face = texture2D(uFace, vUv);
  vec3 m = texture2D(uMask, vUv).rgb;
  float e = 1.0 / 256.0;
  float h = texture2D(uEmboss, vUv).r;
  float hx = texture2D(uEmboss, vUv + vec2(e, 0.0)).r - h;
  float hy = texture2D(uEmboss, vUv + vec2(0.0, e)).r - h;
  float depth = uRarity >= 2.0 ? 9.0 : 3.0;
  vec3 n = normalize(vec3(-hx * depth, -hy * depth, 1.0));

  // light follows the tilt; view angle from the real camera
  vec3 L = normalize(vec3(-uTilt.x * 1.4 + 0.25, uTilt.y * 1.4 + 0.45, 1.0));
  vec3 V = normalize(vec3(uTilt.x * 0.6, -uTilt.y * 0.6, 1.0));
  vec3 H = normalize(L + V);
  float diff = 0.78 + 0.22 * max(dot(n, L), 0.0);
  float spec = pow(max(dot(n, H), 0.0), 60.0);
  float angle = dot(vV, normalize(vN));
  vec3 col = face.rgb * diff;

  float shift = vUv.x * 1.3 + vUv.y * 0.9 + uTilt.x * 0.9 - uTilt.y * 0.6;
  float r = uRarity;

  // rarity metal on the border
  float border = m.r;
  if (r < 0.5) {
    col += vec3(spec * 0.05);
  } else if (r < 1.5) {
    col += vec3(spec * 1.2) * m.g + vec3(spec * 0.3) * border * uMetal;
  } else if (r < 2.5) {
    vec3 foil = mix(uMetal, hue(shift * 0.35 + 0.55), 0.18) * (0.55 + 0.9 * spec + 0.25 * diff);
    col = mix(col, col * 0.35 + foil * 0.9, border * 0.75);
    col += vec3(spec * 0.8);
  } else if (r < 3.5) {
    vec3 holo = hue(fract(shift + uTime * 0.03));
    float band = 0.55 + 0.45 * sin((vUv.x + vUv.y) * 40.0 + uTilt.x * 8.0);
    col = mix(col, col * 0.6 + holo * 0.75 * band, border * 0.55);
    col += holo * spec * 0.6 + vec3(step(0.995, hash(floor(vUv * 220.0))) * (0.5 + 0.5 * sin(uTime * 4.0 + vUv.x * 30.0)));
  } else if (r < 4.5) {
    float grain = hash(floor(vUv * 400.0)) * 0.06;
    col = col * (0.96 + grain) + vec3(spec * 0.25);
  } else if (r < 5.5) {
    vec3 gold = mix(vec3(1.0, 0.82, 0.38), hue(fract(shift * 0.5 + 0.1)), 0.28);
    col = mix(col, col * 0.55 + gold * (0.45 + spec), border * 0.6);
    col += vec3(step(0.993, hash(floor(vUv * 160.0 + floor(uTime * 3.0)))) * 0.9);
  } else {
    vec3 iri = hue(fract(shift * 0.7 + uTime * 0.05 + (1.0 - angle) * 0.6));
    float sweep = smoothstep(0.08, 0.0, abs(fract(vUv.y * 0.6 - uTime * 0.18 + uTilt.x * 0.3) - 0.5));
    col = mix(col, col * 0.5 + iri * 0.85, border * 0.5) + vec3(sweep * 0.35) + iri * spec;
  }
  // gloss everywhere on the art for higher tiers
  col += vec3(spec * 0.6) * m.g * step(1.5, r);

  // icy sole glints
  float icy = m.b;
  vec3 ice = mix(vec3(0.75, 0.92, 1.0), hue(fract(shift * 1.5 + 0.5)), 0.35);
  float glint = pow(max(0.0, sin(vUv.x * 90.0 + uTilt.x * 12.0) * sin(vUv.y * 70.0 - uTilt.y * 10.0)), 8.0);
  col = mix(col, col + ice * (0.25 + 1.2 * glint + spec), icy * 0.6);

  // UV legit check: everything goes dark violet, hidden prints glow
  if (uUv > 0.0) {
    vec3 hidden = texture2D(uUvTex, vUv).rgb * uHasUv;
    vec3 dark = col * vec3(0.16, 0.1, 0.3) + vec3(0.04, 0.0, 0.08);
    col = mix(col, dark + hidden * 1.6, uUv);
  }
  col += uGlow * vec3(1.0, 0.95, 0.8);
  gl_FragColor = vec4(col, face.a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function tex(canvas, srgb = true) {
  const t = new T.CanvasTexture(canvas);
  t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
  t.anisotropy = 4;
  return t;
}

let blank = null;
function blankTex() {
  if (!blank) { const c = document.createElement('canvas'); c.width = c.height = 2; blank = tex(c, false); blank.userData.shared = true; }
  return blank;
}

function roundedRect(w, h, r) {
  const s = new T.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function faceGeometry(flipU = false) {
  const g = new T.ShapeGeometry(roundedRect(CARD_W, CARD_H, 0.035), 6);
  const p = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / CARD_W + 0.5;
    uv.setXY(i, flipU ? 1 - u : u, p.getY(i) / CARD_H + 0.5);
  }
  return g;
}

let shared = null;
function sharedGeo() {
  if (shared) return shared;
  const front = faceGeometry(false);
  const back = faceGeometry(false);
  const edge = new T.ExtrudeGeometry(roundedRect(CARD_W - 0.002, CARD_H - 0.002, 0.034), { depth: 0.006, bevelEnabled: false, curveSegments: 6 });
  edge.translate(0, 0, -0.003);
  for (const g of [front, back, edge]) g.userData.shared = true;
  shared = { front, back, edge };
  return shared;
}

let backMat = null;
let edgeMat = null;

/** A card mesh group. `art` is the shoe canvas. Returns { group, uniforms, sku }. */
export function makeCard(cat, sneaker, art, { flair = [], tier } = {}) {
  const { face, mask, emboss, uv } = drawCard(cat, sneaker, art, { flair });
  const uniforms = {
    uFace: { value: tex(face) },
    uMask: { value: tex(mask, false) },
    uEmboss: { value: tex(emboss, false) },
    uUvTex: { value: uv ? tex(uv) : blankTex() },
    uRarity: { value: RARITY_INDEX[sneaker.rarity] },
    uTime: { value: 0 },
    uUv: { value: 0 },
    uHasUv: { value: uv ? 1 : 0 },
    uGlow: { value: 0 },
    uTilt: { value: new T.Vector2() },
    uMetal: { value: new T.Color(METAL[sneaker.rarity]) },
  };
  const mat = new T.ShaderMaterial({ uniforms, vertexShader: vert, fragmentShader: frag, transparent: true, toneMapped: false });
  const geo = sharedGeo();
  backMat ??= Object.assign(new T.MeshStandardMaterial({ map: tex(drawBack()), roughness: 0.55, metalness: 0.1 }), { userData: { shared: true } });
  edgeMat ??= Object.assign(new T.MeshStandardMaterial({ color: 0xe8e4da, roughness: 0.8 }), { userData: { shared: true } });
  const group = new T.Group();
  const front = new T.Mesh(geo.front, mat);
  front.position.z = 0.0032;
  front.name = 'front';
  const back = new T.Mesh(geo.back, backMat);
  back.rotation.y = Math.PI;
  back.position.z = -0.0032;
  back.name = 'back';
  const edge = new T.Mesh(geo.edge, edgeMat);
  group.add(front, back, edge);
  let aura = null;
  if (sneaker.rarity === 'FNF' || sneaker.rarity === 'GRAIL') {
    aura = makeAura(sneaker.rarity === 'FNF' ? 0xffd36a : 0xffffff, tier?.particles ?? 90);
    group.add(aura.points);
  }
  group.userData = { sku: sneaker.sku, uniforms };
  const card = {
    group, uniforms, sku: sneaker.sku, aura,
    update(dt, t, tilt) {
      uniforms.uTime.value = t;
      if (tilt) uniforms.uTilt.value.set(tilt.x, tilt.y);
      aura?.update(dt, t);
    },
    dispose() {
      for (const k of ['uFace', 'uMask', 'uEmboss', 'uUvTex']) if (!uniforms[k].value.userData?.shared) uniforms[k].value.dispose();
      mat.dispose();
      aura?.dispose();
    },
  };
  return card;
}

/** F&F / Grail particle aura: points orbiting the card edge. */
function makeAura(color, count) {
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) { seed[i * 2] = Math.random(); seed[i * 2 + 1] = Math.random(); }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  const mat = new T.PointsMaterial({ color, size: 0.018, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false });
  const points = new T.Points(geo, mat);
  points.frustumCulled = false;
  return {
    points,
    update(dt, t) {
      for (let i = 0; i < count; i++) {
        const a = seed[i * 2] * Math.PI * 2 + t * (0.2 + seed[i * 2 + 1] * 0.3);
        const rise = (seed[i * 2 + 1] + t * 0.08) % 1;
        const rx = CARD_W / 2 + 0.03 + 0.05 * seed[i * 2 + 1];
        const ry = CARD_H / 2 + 0.03 + 0.05 * seed[i * 2];
        pos[i * 3] = Math.cos(a) * rx;
        pos[i * 3 + 1] = Math.sin(a) * ry + (rise - 0.5) * 0.04;
        pos[i * 3 + 2] = 0.02 + Math.sin(a * 3 + t) * 0.03;
      }
      geo.attributes.position.needsUpdate = true;
      mat.opacity = 0.55 + 0.3 * Math.sin(t * 2);
    },
    dispose() { geo.dispose(); mat.dispose(); },
  };
}
