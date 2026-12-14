import { wardrobe, type OutfitId } from './home';

export const complexions = [0xd8a77d, 0xffdac0, 0xe5b297, 0xb67a51, 0x905738, 0x5e372c];
export const hairColors = [0x3a2a20, 0x1d1922, 0xa04d2c, 0xd39847, 0x8c7972, 0xe2dad0];
export const cuts = ['short', 'waves', 'bob', 'bun'] as const;
export type Appearance = {
  skin: number;
  hair: number;
  cut: (typeof cuts)[number];
  beard: boolean;
  glasses: boolean;
};
export type Portrait = { appearance: Appearance; outfit: OutfitId };

export function readAppearance(raw?: Partial<Appearance>): Appearance {
  function swatch(palette: number[], index = 0) {
    return Number.isInteger(index) && index >= 0 && index < palette.length ? index : 0;
  }
  return {
    skin: swatch(complexions, raw?.skin),
    hair: swatch(hairColors, raw?.hair),
    cut: cuts.find((x) => x === raw?.cut) ?? 'short',
    beard: raw?.beard !== false,
    glasses: raw?.glasses === true
  };
}

export function randomPortrait(previous: Portrait, rng = Math.random): Portrait {
  const index = (length: number) => Math.floor(rng() * length);
  const next = {
    appearance: {
      skin: index(complexions.length),
      hair: index(hairColors.length),
      cut: cuts[index(cuts.length)],
      beard: rng() < 0.4,
      glasses: rng() < 0.35
    },
    outfit: wardrobe[index(wardrobe.length)]
  };
  if (next.appearance.hair === previous.appearance.hair)
    next.appearance.hair = (next.appearance.hair + 1 + index(hairColors.length - 1)) % hairColors.length;
  return next;
}
