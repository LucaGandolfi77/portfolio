/* PBR palette: riveted cast iron, polished brass, copper, verdigris, oiled mahogany, canvas, glowing Aether. */
import * as T from '../../vendor/three.js';

export function makeMaterials() {
  const std = (color, metalness, roughness, extra = {}) => new T.MeshStandardMaterial({ color, metalness, roughness, side: T.DoubleSide, ...extra });
  return {
    iron: std(0x2e2e33, 0.85, 0.55),
    brass: std(0xd3a43c, 1.0, 0.26),
    copper: std(0xc0693a, 1.0, 0.34),
    verdigris: std(0x3f9b88, 0.45, 0.5),
    mahogany: std(0x5b2716, 0.0, 0.42),
    canvas: std(0xd8c59c, 0.0, 0.9),
    glow: new T.MeshStandardMaterial({ color: 0x63d6ff, emissive: 0x63d6ff, emissiveIntensity: 3.2, roughness: 0.3 }),
    rock: std(0x5e5448, 0, 0.95),
    grass: std(0x5b8a3c, 0, 0.9),
    ore: std(0xb8764a, 0.6, 0.5)
  };
}
export const MATS = makeMaterials();
