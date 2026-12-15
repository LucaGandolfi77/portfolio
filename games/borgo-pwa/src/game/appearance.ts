import { outfits, wardrobe, type OutfitId } from './home';

export const complexions = [0xd8a77d, 0xffdac0, 0xe5b297, 0xb67a51, 0x905738, 0x5e372c];
export const hairColors = [0x3a2a20, 0x1d1922, 0xa04d2c, 0xd39847, 0x8c7972, 0xe2dad0];
export const eyeColors = [0x65432a, 0x3875a0, 0x538052, 0x8b793f, 0x777e89];
export const fabricColors = [0xf1e8d4, 0x3f5670, 0xc2553a, 0x28583e, 0x292739, 0xf39235, 0xbd365c, 0xbad4ec, 0x8a4f32];
export const cuts = ['short', 'waves', 'bob', 'bun', 'curly', 'long', 'braid', 'shaved'] as const;
export const faces = ['oval', 'round', 'angular', 'long'] as const;
export const brows = ['natural', 'thick', 'arched', 'thin'] as const;
export const noses = ['small', 'medium', 'wide', 'prominent'] as const;
export const beards = ['none', 'stubble', 'moustache', 'goatee', 'full'] as const;
export const tops = ['tee', 'shirt', 'knit'] as const;
export const layers = ['none', 'jacket', 'coat'] as const;
export const bottoms = ['trousers', 'skirt'] as const;
export const footwear = ['sneakers', 'boots', 'shoes'] as const;
export const seasons = ['everyday', 'spring', 'summer', 'autumn', 'winter'] as const;

export type Appearance = {
  skin: number; hair: number; cut: (typeof cuts)[number]; beard: boolean; glasses: boolean;
  height: number; build: number; face: (typeof faces)[number]; eyes: number;
  brow: (typeof brows)[number]; nose: (typeof noses)[number]; freckles: boolean;
  wrinkles: number; beardStyle: (typeof beards)[number];
  top: (typeof tops)[number]; layer: (typeof layers)[number]; bottom: (typeof bottoms)[number];
  shoes: (typeof footwear)[number]; scarf: boolean; watch: boolean; season: (typeof seasons)[number];
  topColor: number; layerColor: number; bottomColor: number; shoeColor: number; accessoryColor: number;
};
export type Portrait = { appearance: Appearance; outfit: OutfitId };

export function readAppearance(raw?: Partial<Appearance>): Appearance {
  const index = (n: unknown, length: number, fallback = 0) =>
    typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < length ? n : fallback;
  const choice = <T extends string>(values: readonly T[], value: unknown, fallback: T): T =>
    values.find(v => v === value) ?? fallback;
  const beardStyle = choice(beards, raw?.beardStyle, raw?.beard === false ? 'none' : 'full');
  return {
    skin: index(raw?.skin, complexions.length), hair: index(raw?.hair, hairColors.length),
    cut: choice(cuts, raw?.cut, 'short'), beardStyle, beard: beardStyle !== 'none',
    glasses: raw?.glasses === true, height: index(raw?.height, 5, 2), build: index(raw?.build, 5, 2),
    face: choice(faces, raw?.face, 'oval'), eyes: index(raw?.eyes, eyeColors.length),
    brow: choice(brows, raw?.brow, 'natural'), nose: choice(noses, raw?.nose, 'medium'),
    freckles: raw?.freckles === true, wrinkles: index(raw?.wrinkles, 3),
    top: choice(tops, raw?.top, 'tee'), layer: choice(layers, raw?.layer, 'none'),
    bottom: choice(bottoms, raw?.bottom, 'trousers'), shoes: choice(footwear, raw?.shoes, 'sneakers'),
    scarf: raw?.scarf === true, watch: raw?.watch === true, season: choice(seasons, raw?.season, 'everyday'),
    topColor: index(raw?.topColor, fabricColors.length, 0), layerColor: index(raw?.layerColor, fabricColors.length, 3),
    bottomColor: index(raw?.bottomColor, fabricColors.length, 1), shoeColor: index(raw?.shoeColor, fabricColors.length, 8),
    accessoryColor: index(raw?.accessoryColor, fabricColors.length, 2)
  };
}

export function randomPortrait(previous: Portrait, rng = Math.random): Portrait {
  const index = (length: number) => Math.min(length - 1, Math.floor(rng() * length));
  const pick = <T>(values: readonly T[]) => values[index(values.length)];
  const beardStyle = pick(beards);
  const a: Appearance = {
    skin: index(complexions.length), hair: index(hairColors.length), cut: pick(cuts),
    beard: beardStyle !== 'none', beardStyle, glasses: rng() < 0.3,
    height: index(5), build: index(5), face: pick(faces), eyes: index(eyeColors.length),
    brow: pick(brows), nose: pick(noses), freckles: rng() < 0.3, wrinkles: index(3),
    top: pick(tops), layer: pick(layers), bottom: pick(bottoms), shoes: pick(footwear),
    scarf: rng() < 0.3, watch: rng() < 0.4, season: 'everyday',
    topColor: index(fabricColors.length), layerColor: index(fabricColors.length),
    bottomColor: index(fabricColors.length), shoeColor: index(fabricColors.length),
    accessoryColor: index(fabricColors.length)
  };
  if (a.hair === previous.appearance.hair) a.hair = (a.hair + 1 + index(hairColors.length - 1)) % hairColors.length;
  return { appearance: a, outfit: pick(wardrobe) };
}

/** Stable per-resident seed, independent of frame rate and save/load order. */
export function seededPortrait(id: string): Portrait {
  let seed = 2166136261;
  for (const c of id) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619) >>> 0;
  const rng = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const portrait = randomPortrait({ appearance: readAppearance(), outfit: 'linen' }, rng);
  const coordinated = withOutfit(portrait, portrait.outfit);
  // Neutral footwear and a restrained accessory palette keep independently generated clothes coherent.
  coordinated.appearance.shoeColor = rng() < 0.5 ? 8 : 4;
  return coordinated;
}

/** Apply a coordinated palette while retaining the individual garment choices. */
export function withOutfit(portrait: Portrait, outfit: OutfitId): Portrait {
  // The home wardrobe also supplies palettes for rewards earned in town.
  const colors = outfits[outfit].colors;
  const nearest = (hex: number) => {
    const distance = (c: number) => [16,8,0].reduce((sum, shift) =>
      sum + (((c >> shift) & 255) - ((hex >> shift) & 255)) ** 2, 0);
    return fabricColors.reduce((best, c, i) => distance(c) < distance(fabricColors[best]) ? i : best, 0);
  };
  return { outfit, appearance: { ...portrait.appearance, topColor: nearest(colors[0]),
    bottomColor: nearest(colors[1]), accessoryColor: nearest(colors[2]), layerColor: nearest(colors[3]) } };
}
