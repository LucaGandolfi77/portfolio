// One material family for every Blender model.
//
// The GLBs carry no colours: each vertex stores a slot number, baked ambient occlusion and a sway weight
// (see blender/kit.py). The slot picks colour, roughness, metalness and glow from the palette below, so a
// theme change only rewrites two uniform arrays.
import * as THREE from '../vendor/three.js';
import { PALETTES } from './config.js';

export const SLOTS = [
  'skin', 'cloth', 'cape', 'gold', 'steel', 'leather', 'wood', 'white',
  'black', 'hair', 'slime', 'slimeDark', 'imp', 'impDark', 'brute', 'bruteDark',
  'ogre', 'ogreDark', 'glow', 'ember', 'bat', 'batWing', 'bone', 'stone',
  'stoneLight', 'stoneDark', 'roof', 'window', 'leafA', 'leafB', 'bark', 'rock',
  'bloom', 'ice', 'ridgeFar', 'ridgeNear', 'moon', 'moonDark', 'oil', 'frost',
  'heal', 'iron', 'tent', 'rope', 'ground', 'groundB', 'gem', 'arrow'
];

// slot: [colour, roughness, metalness, glow]
const BASE = {
  skin: ['#e0a27c', 0.62, 0, 0], cloth: ['#3b4fb0', 0.85, 0, 0], cape: ['#c42f3c', 0.8, 0, 0],
  gold: ['#ffc14d', 0.28, 0.9, 0], steel: ['#b9c4d6', 0.32, 0.85, 0], leather: ['#6b4128', 0.72, 0, 0],
  wood: ['#8a5a34', 0.8, 0, 0], white: ['#fbf3e4', 0.75, 0, 0.04], black: ['#14101c', 0.35, 0, 0],
  hair: ['#e9e2d6', 0.7, 0, 0], glow: ['#ffd76e', 0.5, 0, 2.2], ember: ['#ff8a2e', 0.6, 0, 2.6],
  bone: ['#efe2c0', 0.6, 0, 0], iron: ['#4a4f60', 0.45, 0.7, 0], rope: ['#b99a63', 0.9, 0, 0],
  oil: ['#ff7f3f', 0.15, 0, 0.55], frost: ['#8ee8ff', 0.15, 0, 0.7], heal: ['#5fe07a', 0.25, 0, 0.5],
  gem: ['#ff3f6c', 0.12, 0, 0.7], arrow: ['#ffd36e', 0.7, 0, 0.5], window: ['#ffb650', 0.5, 0, 0.85],
  moon: ['#ffe9b0', 0.95, 0, 1.0], moonDark: ['#cdb98a', 0.95, 0, 0.8], tent: ['#8d3f46', 0.9, 0, 0]
};

const THEMES = {
  royal: {
    slime: ['#7ee08a', 0.16, 0, 0.16], slimeDark: ['#3aa562', 0.2, 0, 0.05], imp: ['#ff7a5e', 0.55, 0, 0.1],
    impDark: ['#a8382f', 0.6, 0, 0.02], brute: ['#9a98c4', 0.85, 0, 0], bruteDark: ['#615f88', 0.88, 0, 0],
    ogre: ['#d98d55', 0.6, 0, 0], ogreDark: ['#8a4a32', 0.68, 0, 0], bat: ['#8b7fd6', 0.8, 0, 0.05],
    batWing: ['#5a3f9a', 0.6, 0, 0.06], stone: ['#8385b4', 0.86, 0, 0], stoneLight: ['#a9a9d2', 0.82, 0, 0],
    stoneDark: ['#4d4e78', 0.9, 0, 0], roof: ['#3c4f9c', 0.6, 0.1, 0], leafA: ['#3f7f78', 0.85, 0, 0],
    leafB: ['#2f6270', 0.85, 0, 0], bark: ['#5b4562', 0.9, 0, 0], rock: ['#7f7fa8', 0.88, 0, 0],
    bloom: ['#ff9ac2', 0.5, 0, 0.35], ice: ['#dfe6ff', 0.6, 0, 0.06], ridgeFar: ['#4a4f92', 1, 0, 0.05],
    ridgeNear: ['#2c3068', 1, 0, 0.02], ground: ['#e6e6ff', 0.95, 0, 0, 0.45], groundB: ['#8d7d8e', 0.95, 0, 0],
    sky: ['#0b1136', '#2c3180', '#8a5a9c'], mist: '#6a62a8', key: ['#cfd8ff', 2.5], fill: ['#7f8cff', '#3a2c50', 0.95],
    rim: '#9fb0ff', lamp: '#ffae5a', sun: '#ffe9b0', moonAt: [0.3, 1], stars: 1, env: 0.55
  },
  neon: {
    slime: ['#b6ff5c', 0.16, 0, 0.35], slimeDark: ['#5b9d21', 0.2, 0, 0.1], imp: ['#ff5fae', 0.45, 0, 0.25],
    impDark: ['#a01c68', 0.5, 0, 0.06], brute: ['#a78ad0', 0.6, 0.15, 0.03], bruteDark: ['#65488f', 0.65, 0.15, 0],
    ogre: ['#ff8a5c', 0.5, 0, 0.06], ogreDark: ['#a8344e', 0.55, 0, 0.03], bat: ['#c56bff', 0.6, 0, 0.15],
    batWing: ['#7c2bc0', 0.45, 0, 0.18], stone: ['#7b5aa8', 0.62, 0.1, 0], stoneLight: ['#a878d6', 0.55, 0.1, 0.03],
    stoneDark: ['#3c2360', 0.7, 0.1, 0], roof: ['#c02a86', 0.4, 0.2, 0.08], leafA: ['#1fd1c0', 0.4, 0, 0.25],
    leafB: ['#ff4fa3', 0.4, 0, 0.3], bark: ['#50307c', 0.5, 0.2, 0.03], rock: ['#5b3f86', 0.5, 0.1, 0],
    bloom: ['#ff4fd0', 0.12, 0, 0.75], ice: ['#6ff7ff', 0.12, 0, 0.65], ridgeFar: ['#6a2a9c', 1, 0, 0.14],
    ridgeNear: ['#341060', 1, 0, 0.06], ground: ['#e0e0e8', 0.38, 0.15, 0, 0], groundB: ['#5d2f86', 0.35, 0.2, 0],
    moon: ['#ffb04a', 1, 0, 1.25], glow: ['#6ff7ff', 0.5, 0, 2.4], cloth: ['#5b2fc4', 0.7, 0, 0.06],
    cape: ['#ff3f9c', 0.6, 0, 0.1], arrow: ['#6ff7ff', 0.5, 0, 1.2], window: ['#5fe6ff', 0.5, 0, 0.8],
    tent: ['#b02a7a', 0.7, 0, 0.1],
    sky: ['#12022e', '#5a1480', '#ff5f8e'], mist: '#c43fa0', key: ['#ffc2f2', 2.2], fill: ['#a55cff', '#2a1060', 1.05],
    rim: '#ff6fd8', lamp: '#4fe0ff', sun: '#ff7ab8', moonAt: [0.0, 1.9], stars: 0.8, env: 0.7
  },
  forest: {
    slime: ['#d8f06a', 0.16, 0, 0.2], slimeDark: ['#8cab34', 0.2, 0, 0.05], imp: ['#ff7f55', 0.55, 0, 0.12],
    impDark: ['#a63f2a', 0.6, 0, 0.02], brute: ['#a9b4a4', 0.88, 0, 0], bruteDark: ['#6b7a6c', 0.9, 0, 0],
    ogre: ['#dd9a66', 0.6, 0, 0], ogreDark: ['#8b5236', 0.68, 0, 0], bat: ['#9a7bb4', 0.8, 0, 0.04],
    batWing: ['#6b3f74', 0.6, 0, 0.04], stone: ['#9db39c', 0.88, 0, 0], stoneLight: ['#c4d3ba', 0.84, 0, 0],
    stoneDark: ['#54705d', 0.9, 0, 0], roof: ['#2f7d5c', 0.65, 0, 0], leafA: ['#5fa048', 0.8, 0, 0],
    leafB: ['#8fbf4d', 0.8, 0, 0], bark: ['#7a5636', 0.9, 0, 0], rock: ['#8e9c88', 0.9, 0, 0],
    bloom: ['#ff6f5e', 0.4, 0, 0.18], ice: ['#fff3d6', 0.8, 0, 0.12], ridgeFar: ['#6fa08c', 1, 0, 0.08],
    ridgeNear: ['#2f6650', 1, 0, 0.03], ground: ['#7fa08a', 0.95, 0, 0, 0.62], groundB: ['#9a8058', 0.95, 0, 0],
    moon: ['#fff0b5', 1, 0, 1.3], cloth: ['#2f7a5a', 0.85, 0, 0], tent: ['#a5552f', 0.9, 0, 0],
    sky: ['#12383f', '#4c9080', '#f5c58a'], mist: '#86b394', key: ['#ffe0a8', 2.7], fill: ['#a8e0d0', '#3f5a2a', 1.0],
    rim: '#ffe9a8', lamp: '#ffb04f', sun: '#fff0b5', moonAt: [-0.35, 0.9], stars: 0.12, env: 0.7
  },
  ocean: {
    slime: ['#8ef0c6', 0.14, 0, 0.2], slimeDark: ['#2fa584', 0.2, 0, 0.06], imp: ['#ff9b78', 0.5, 0, 0.12],
    impDark: ['#b5543c', 0.6, 0, 0.03], brute: ['#9dbccd', 0.8, 0, 0], bruteDark: ['#587a8e', 0.85, 0, 0],
    ogre: ['#f0a27a', 0.5, 0, 0], ogreDark: ['#96523f', 0.6, 0, 0], bat: ['#6f9be0', 0.6, 0, 0.08],
    batWing: ['#3a5cb0', 0.45, 0, 0.08], stone: ['#7aa6b4', 0.8, 0, 0], stoneLight: ['#a9ccce', 0.76, 0, 0],
    stoneDark: ['#35606f', 0.86, 0, 0], roof: ['#1f6f8c', 0.5, 0.1, 0], leafA: ['#2fb08c', 0.6, 0, 0.06],
    leafB: ['#1f8a80', 0.6, 0, 0.04], bark: ['#59706a', 0.9, 0, 0], rock: ['#6f95a2', 0.85, 0, 0],
    bloom: ['#ff7f9a', 0.5, 0, 0.25], ice: ['#c8f4ff', 0.2, 0, 0.22], ridgeFar: ['#2c86a0', 1, 0, 0.08],
    ridgeNear: ['#124a66', 1, 0, 0.03], ground: ['#8fb0c4', 0.9, 0, 0, 0.35], groundB: ['#a89c80', 0.92, 0, 0],
    moon: ['#e7fbff', 1, 0, 1.2], glow: ['#ffe28b', 0.4, 0, 1.9], cloth: ['#1f6fa0', 0.8, 0, 0], tent: ['#a04f5e', 0.85, 0, 0],
    sky: ['#041c3a', '#0c4f76', '#3fa6b4'], mist: '#2c8498', key: ['#c8f6ff', 2.5], fill: ['#58d0e0', '#1a4050', 1.1],
    rim: '#9ff4ff', lamp: '#ffc46a', sun: '#e7fbff', moonAt: [0.25, 1.1], stars: 0, env: 0.65
  }
};

export function themeLook(theme) {
  return THEMES[theme] || THEMES.royal;
}

const pal = SLOTS.map(() => new THREE.Vector4());
const surf = SLOTS.map(() => new THREE.Vector4());

export const shared = {
  uPal: { value: pal },
  uSurf: { value: surf },
  uTime: { value: 0 },
  uWind: { value: new THREE.Vector2(0.3, 1) },
  uRimColor: { value: new THREE.Color() },
  uMistColor: { value: new THREE.Color() },
  uMistY: { value: new THREE.Vector2(1e4, 2e4) },
  uNeon: { value: 0 }
};

export function applyPalette(theme) {
  const look = themeLook(theme);
  const c = new THREE.Color();
  SLOTS.forEach((name, i) => {
    const [hex, rough, metal, glow, calm = 0] = look[name] || BASE[name] || ['#ff00ff', 1, 0, 0];
    c.set(hex);
    pal[i].set(c.r, c.g, c.b, glow);
    surf[i].set(rough, metal, calm, 0);
  });
  shared.uRimColor.value.set(look.rim);
  shared.uMistColor.value.set(look.mist);
  shared.uNeon.value = theme === 'neon' ? 1 : 0;
  return { look, palette: PALETTES[theme] };
}

const VERT_HEAD = /* glsl */ `
attribute vec4 aSlot;
uniform vec4 uPal[48];
uniform vec4 uSurf[48];
uniform float uTime;
uniform vec2 uWind;
uniform float uBias;
varying vec3 vTint;
varying vec4 vSurf;
varying float vAo;
varying float vMistY;
`;

const SWAY = /* glsl */ `
{
  float k = aSlot.z;
  #ifdef USE_INSTANCING
    float ph = instanceMatrix[3].x * .7 + instanceMatrix[3].y * .5;
  #else
    float ph = modelMatrix[3].x * .7;
  #endif
  float g = sin(uTime * 1.7 + ph + position.y * .25) + .5 * sin(uTime * 3.1 + ph * 1.7 + position.x);
  transformed.x += k * (uWind.x * .8 + g * .26 * uWind.y);
  transformed.z += k * g * .30 * uWind.y;
}
`;

const FRAG_HEAD = /* glsl */ `
uniform vec3 uRimColor;
uniform vec3 uMistColor;
uniform vec2 uMistY;
uniform float uRim;
uniform float uFlash;
uniform float uMist;
uniform vec3 uTintBy;
varying vec3 vTint;
varying vec4 vSurf;
varying float vAo;
varying float vMistY;
`;

/**
 * Standard PBR material driven by the slot palette.
 * bias pulls the surface towards the camera in depth only, so targets stay readable over the plants.
 */
export function slotMaterial({ normalMap = null, map = null, rim = 0.35, bias = 0, mist = 0, normalScale = 1, ...rest } = {}) {
  const material = new THREE.MeshStandardMaterial({ normalMap, map, ...rest });
  material.normalScale.set(normalScale, normalScale);
  const own = {
    uRim: { value: rim },
    uBias: { value: bias },
    uFlash: { value: 0 },
    uMist: { value: mist },
    uTintBy: { value: new THREE.Color(1, 1, 1) }
  };
  material.userData.u = own;
  material.customProgramCacheKey = () => 'ks-slot';
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared, own);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_HEAD}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        int slot = int(aSlot.x * 255. + .5);
        vTint = uPal[slot].rgb;
        vSurf = vec4(uSurf[slot].xy, uPal[slot].a, 0.);
        vAo = aSlot.y;
        ${SWAY}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        gl_Position.z -= uBias * gl_Position.w;
        { vec4 wp = vec4(transformed, 1.);
          #ifdef USE_INSTANCING
            wp = instanceMatrix * wp;
          #endif
          vMistY = (modelMatrix * wp).y; }`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_HEAD}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 tint = vTint * uTintBy;
        diffuseColor.rgb *= tint * mix(.45, 1., vAo);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurf.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.y;')
      .replace('#include <emissivemap_fragment>', `
        #ifdef USE_COLOR
          totalEmissiveRadiance += tint * vColor.rgb * vSurf.z;
        #else
          totalEmissiveRadiance += tint * vSurf.z * mix(.5, 1., vAo);
        #endif`)
      .replace('#include <aomap_fragment>', `
        reflectedLight.indirectDiffuse *= vAo;
        reflectedLight.indirectSpecular *= vAo;`)
      .replace('#include <opaque_fragment>', `
        float fres = pow(1. - saturate(dot(normalize(vNormal), normalize(vViewPosition))), 3.);
        outgoingLight += uRimColor * fres * uRim * vAo;
        outgoingLight = mix(outgoingLight, uMistColor * .55, clamp(smoothstep(uMistY.x, uMistY.y, vMistY) * uMist, 0., 1.));
        outgoingLight = mix(outgoingLight, vec3(1.5, 1.35, 1.1), uFlash);
        #include <opaque_fragment>`);
  };
  return material;
}

/** Hillside: baked theme tile, trodden paths from the sway channel, drifting shade and mist at the crest. */
export function groundMaterial(map, normalMap) {
  const material = new THREE.MeshStandardMaterial({ map, normalMap, roughness: 0.95 });
  material.normalScale.set(0.7, 0.7);
  material.customProgramCacheKey = () => 'ks-ground';
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aSlot; varying vec2 vPath; varying vec3 vW;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vPath = aSlot.zy; vW = (modelMatrix * vec4(position, 1.)).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform vec4 uPal[48]; uniform vec4 uSurf[48]; uniform vec3 uMistColor; uniform vec2 uMistY; uniform float uNeon; uniform float uTime;
        varying vec2 vPath; varying vec3 vW;`)
      .replace('#include <map_fragment>', `
        if (vW.y < -3.) discard;                       // the wall stands here: do not cut through it
        vec3 tile = mix(texture2D(map, vMapUv).rgb, textureLod(map, vMapUv, 7.).rgb, uSurf[44].z);
        vec3 wide = texture2D(map, vMapUv * .23 + .37).rgb;
        float lum = dot(tile, vec3(.3, .55, .15));
        float big = dot(wide, vec3(.3, .55, .15));
        vec3 dirt = uPal[45].rgb * (.35 + 1.3 * smoothstep(.0, .3, lum));
        vec3 col = mix(tile * (.72 + 1.2 * big / (big + .12) * .5), dirt, vPath.x * (1. - .9 * uNeon) * .78);
        float lines = uNeon * smoothstep(.22, .5, tile.b) * step(tile.r, .12);
        col = mix(col, tile * .3, lines);
        diffuseColor.rgb *= uPal[44].rgb * col * (.35 + .85 * vPath.y);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(uSurf[44].x, .95, lines);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = uSurf[44].y;')
      .replace('#include <emissivemap_fragment>', `
        float wave = .55 + .45 * sin(vW.y * .16 + uTime * 1.3);
        totalEmissiveRadiance += lines * mix(vec3(.10, .75, 1.), vec3(1., .22, .75), smoothstep(10., 60., vW.y)) * (.35 + .55 * wave * wave);`)
      .replace('#include <opaque_fragment>', `
        outgoingLight = mix(outgoingLight, uMistColor * .55, smoothstep(uMistY.x, uMistY.y, vW.y) * .85);
        #include <opaque_fragment>`);
  };
  return material;
}

/** Sky dome: three-stop gradient, haze around the moon and twinkling stars. */
export function skyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uLow: { value: new THREE.Color() },
      uSun: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0, 0, -1) },
      uStars: { value: 1 }, uTime: shared.uTime
    },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position.z = gl_Position.w * .99999; }',
    fragmentShader: /* glsl */ `
      varying vec3 vD; uniform vec3 uTop, uMid, uLow, uSun, uSunDir; uniform float uStars, uTime;
      float h(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      void main(){
        vec3 d = normalize(vD);
        float e = max(d.y, 0.);
        vec3 c = mix(uLow, uMid, smoothstep(0., .22, e));
        c = mix(c, uTop, smoothstep(.16, .75, e));
        float s = max(dot(d, normalize(uSunDir)), 0.);
        c += uSun * (pow(s, 60.) * .30 + pow(s, 9.) * .16);
        vec3 g = d * 150., i = floor(g); vec3 f = fract(g) - .5;
        float r = h(i);
        if (r > .985) c += uStars * vec3(1., .96, .86) * smoothstep(.32, .0, length(f)) * (.5 + .5 * sin(uTime * (1. + r * 3.) + r * 900.)) * smoothstep(.02, .25, d.y) * 1.3;
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}
