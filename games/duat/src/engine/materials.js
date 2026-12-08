/* Shared PBR materials. Blender models carry their colours in vertex colours and name one of
   these materials; the procedural fallbacks use the coloured variants. */
import * as T from '../../vendor/three.js';

export const KINDS = {
  stone: { roughness: 0.84, metalness: 0 },
  gold: { roughness: 0.28, metalness: 1 },
  glaze: { roughness: 0.32, metalness: 0.05 },
  cloth: { roughness: 0.95, metalness: 0 },
};

const vertexMats = new Map();
/* the material a Blender mesh asked for by name, with vertex colours */
export function vertexMaterial(name) {
  const kind = name === 'glow' ? 'glow' : KINDS[name] ? name : 'stone';
  if (!vertexMats.has(kind)) {
    vertexMats.set(kind, kind === 'glow'
      ? new T.MeshBasicMaterial({ vertexColors: true, color: new T.Color(1.6, 1.5, 1.3), fog: true })
      : new T.MeshStandardMaterial({ vertexColors: true, ...KINDS[kind] }));
  }
  return vertexMats.get(kind);
}

const colorMats = new Map();
/* a plain coloured material for procedural models */
export function mat(kind, color, extra) {
  const key = `${kind}|${color}|${extra ? JSON.stringify(extra) : ''}`;
  if (!colorMats.has(key)) {
    let m;
    if (kind === 'glow') m = new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(1.5), ...extra });
    else m = new T.MeshStandardMaterial({ color, ...(KINDS[kind] || KINDS.stone), ...extra });
    colorMats.set(key, m);
  }
  return colorMats.get(key);
}

export const PALETTE = {
  alabaster: 0xf4ead8, limestone: 0xe2cfa6, sandstone: 0xd8b27a, sand: 0xe6c88f, gold: 0xf2c14e,
  lapis: 0x2747a0, faience: 0x2fb5a5, black: 0x1a1612, red: 0xb5452b, green: 0x4f9a62, white: 0xfbf8f0,
  bronze: 0xb07a3a, salt: 0xeef4f6, sun: 0xffd56a, ink: 0x2a1d0e,
};
