/* Pip's look: coat colour, tabby stripes, light markings, body shape (slim .. chubby) and fur length (short .. long).
   The pure part (normalise, derive colours, morph weights) is unit-tested; applyLook() pushes it onto the loaded model:
   the body mesh carries two morph targets (Slim, Chonk), a fur one (Fluff) and colour MASKS in its vertex colours
   (r = stripes, g = light markings), which a tiny shader mixes with the player's colours. */
import * as THREE from '../../_vendor/three.module.js';

export const COATS = [
  { id: 'ginger', hex: '#f7b866' }, { id: 'snow', hex: '#f8f1e6' }, { id: 'grey', hex: '#b4bccb' }, { id: 'midnight', hex: '#5a5170' },
  { id: 'cocoa', hex: '#b07c55' }, { id: 'butter', hex: '#f6e0a8' }, { id: 'lilac', hex: '#c9b6e8' }, { id: 'rose', hex: '#f3a9ba' },
];
export const DEFAULT_LOOK = { coat: COATS[0].hex, stripes: true, marks: true, body: 0, fur: 0.2 };
export const LIMITS = { body: [-1, 1], fur: [0, 1] };

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const HEX = /^#[0-9a-f]{6}$/i;

/** Anything (a half-written save, a hand-edited value) becomes a valid look. */
export function normalizeLook(x) {
  const o = x && typeof x === 'object' ? x : {};
  return {
    coat: typeof o.coat === 'string' && HEX.test(o.coat) ? o.coat.toLowerCase() : DEFAULT_LOOK.coat,
    stripes: o.stripes === undefined ? DEFAULT_LOOK.stripes : !!o.stripes,
    marks: o.marks === undefined ? DEFAULT_LOOK.marks : !!o.marks,
    body: clamp(num(o.body, DEFAULT_LOOK.body), ...LIMITS.body),
    fur: clamp(num(o.fur, DEFAULT_LOOK.fur), ...LIMITS.fur),
  };
}

const hex2rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const rgb2hex = (c) => '#' + c.map((v) => Math.round(clamp(v, 0, 1) * 255).toString(16).padStart(2, '0')).join('');
function rgb2hsl([r, g, b]) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1)), h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}
function hsl2rgb([h, s, l]) {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h * 6) % 2) - 1)), m = l - c / 2, k = Math.floor(h * 6) % 6;
  const [r, g, b] = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][k];
  return [r + m, g + m, b + m];
}

/** The two other colours that go with a coat: deeper stripes, and soft light markings (belly, muzzle, paws, tail tip). */
export function deriveColors(coat) {
  const [h, s, l] = rgb2hsl(hex2rgb(coat));
  const stripe = hsl2rgb([h, clamp(s * 1.08 + 0.04, 0, 1), clamp(l * 0.62 - 0.01, 0.03, 0.96)]);
  const trim = hsl2rgb([h, clamp(s * 0.55, 0, 1), clamp(l + (1 - l) * 0.68, 0, 0.97)]);
  return { coat, stripe: rgb2hex(stripe), trim: rgb2hex(trim) };
}

/** Morph influences: body -1..1 -> Slim / Chonk, fur 0..1 -> Fluff. */
export function morphWeights(look) {
  const l = normalizeLook(look);
  return { Slim: Math.max(0, -l.body), Chonk: Math.max(0, l.body), Fluff: l.fur };
}

/** A surprise: a preset or a freshly mixed pastel coat, with its own build and fur. rnd() must return numbers in [0, 1). */
export function randomLook(rnd = Math.random) {
  const coat = rnd() < 0.65 ? COATS[Math.floor(rnd() * COATS.length)].hex : rgb2hex(hsl2rgb([rnd(), 0.4 + rnd() * 0.35, 0.58 + rnd() * 0.22]));
  return normalizeLook({ coat, stripes: rnd() < 0.7, marks: rnd() < 0.8, body: Math.round((rnd() * 1.8 - 0.9) * 20) / 20, fur: Math.round(rnd() * 20) / 20 });
}

/** A short label for the body slider value. */
export const bodyWord = (b) => (b < -0.6 ? 'slim' : b < -0.2 ? 'lean' : b <= 0.2 ? 'normal' : b <= 0.6 ? 'plump' : 'chubby');
export const furWord = (f) => (f < 0.2 ? 'short' : f < 0.6 ? 'medium' : 'long');

const FUR = `varying vec3 vFur;
float furHash( vec3 p ) { p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
float furNoise( vec3 x ) { vec3 i = floor( x ), f = fract( x ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( mix( furHash( i ), furHash( i + vec3( 1, 0, 0 ) ), f.x ), mix( furHash( i + vec3( 0, 1, 0 ) ), furHash( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( furHash( i + vec3( 0, 0, 1 ) ), furHash( i + vec3( 1, 0, 1 ) ), f.x ), mix( furHash( i + vec3( 0, 1, 1 ) ), furHash( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }
`;
function furMaterial(mesh) {
  if (mesh.userData.look) return mesh.userData.look;
  const m = mesh.material.clone(); m.vertexColors = true;
  const u = { uCoat: { value: new THREE.Color() }, uStripe: { value: new THREE.Color() }, uTrim: { value: new THREE.Color() }, uStripes: { value: 1 }, uMarks: { value: 1 } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = 'varying vec3 vFur;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vFur = position;');
    sh.fragmentShader = FUR + 'uniform vec3 uCoat; uniform vec3 uStripe; uniform vec3 uTrim; uniform float uStripes; uniform float uMarks;\n' + sh.fragmentShader.replace('#include <color_fragment>',
      `#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
        vec3 fur = mix( uCoat, uStripe, clamp( vColor.r * uStripes, 0.0, 1.0 ) );
        fur = mix( fur, uTrim, clamp( vColor.g * uMarks, 0.0, 1.0 ) );
        float hair = furNoise( vFur * vec3( 110.0, 26.0, 110.0 ) ) * 0.6 + furNoise( vFur * vec3( 46.0, 12.0, 46.0 ) + 7.0 ) * 0.4;       // strokes that run along the body
        fur = pow( fur, vec3( 1.22 ) ) * ( 0.74 + 0.42 * hair );
        diffuseColor.rgb *= fur * mix( vec3( 1.0 ), vec3( 0.36, 0.25, 0.32 ), clamp( vColor.b * 1.15, 0.0, 1.0 ) );                    // contact shadows, a little warm
      #endif`);
  };
  m.customProgramCacheKey = () => 'pip-fur';
  mesh.material = m; mesh.userData.look = { m, u }; return mesh.userData.look;
}

/** Puts a look on a cloned Pip (createActor's root). Safe to call again and again (the customiser does, live). */
export function applyLook(root, look) {
  const l = normalizeLook(look), c = deriveColors(l.coat), w = morphWeights(l);
  root.traverse((o) => {
    if (!o.isMesh || o.name !== 'Pip_Body') return;
    const { u } = furMaterial(o);
    u.uCoat.value.set(c.coat); u.uStripe.value.set(c.stripe); u.uTrim.value.set(c.trim); u.uStripes.value = l.stripes ? 1 : 0; u.uMarks.value = l.marks ? 1 : 0;
    const d = o.morphTargetDictionary; if (!d) return;
    for (const k of Object.keys(w)) if (k in d) o.morphTargetInfluences[d[k]] = w[k];
  });
  return l;
}
