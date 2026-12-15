import { VEHICLES } from '../data/town';
import { PHOTO_SPOTS } from '../data/photo';
import type { CollisionWorld } from '../data/colliders';
import type { VehicleKind } from '../data/types';

import { furniture, type Piece } from '../simulation/EconomySystem';
export { furniture, type Piece } from '../simulation/EconomySystem';
export const outfits = {
  linen: {
    it: 'Lino e ruggine',
    en: 'Linen and rust',
    colors: [0xf1e8d4, 0x3f5670, 0xc2553a, 0x8a4f32]
  },
  moss: {
    it: 'Bosco dello Stirone',
    en: 'Stirone woods',
    colors: [0xf6d796, 0x493729, 0xf39235, 0x28583e]
  },
  indigo: {
    it: 'Notte al Magnani',
    en: 'Magnani at night',
    colors: [0xbad4ec, 0x292739, 0xf4c666, 0x393e83]
  },
  rose: { it: 'Rose di Marta', en: 'Marta’s roses', colors: [0xffd5cb, 0x482745, 0xf8e8ce, 0xbd365c] },
  divisa: {it:'Giacca da portici',en:'Arcade jacket',colors:[0xc7d9de,0x35485d,0xc54d37,0x344c75]},
  tramonto: {it:'Abito tramonto',en:'Sunset outfit',colors:[0xf6bd81,0x55384c,0xf5c15b,0xa84b43]},
  torrente: {it:'Completo dello Stirone',en:'Stirone outfit',colors:[0xc3e0cf,0x354c49,0x76b8b2,0x397466]}
};
export type OutfitId = keyof typeof outfits;
export const pieces = Object.keys(furniture) as Piece[];
export const wardrobe:OutfitId[] = ['linen','moss','indigo','rose'];
export const allOutfits = Object.keys(outfits) as OutfitId[];
export type Apartment = {
  owned: Piece[];
  displayed: Piece[];
  outfit: OutfitId;
  cat: boolean;
  prints: string[];
  vehicle: string;
  car: string;
  bike: string;
};
export function readHome(raw?: Partial<Apartment>): Apartment {
  const owned = pieces.filter((k) => Array.isArray(raw?.owned) && raw.owned.includes(k));
  return {
    owned,
    displayed: owned.filter((k) => Array.isArray(raw?.displayed) && raw.displayed.includes(k)),
    outfit: allOutfits.find((k) => k === raw?.outfit) ?? 'linen',
    cat: raw?.cat === true,
    prints: Array.isArray(raw?.prints)
      ? [...new Set(raw.prints.filter((k) => PHOTO_SPOTS.some((p) => p.id === k)))].slice(0, 6)
      : [],
    car:
      VEHICLES.find((v) => v.kind === 'car' && v.id === raw?.car)?.id ??
      VEHICLES.find((v) => v.kind === 'car')!.id,
    bike:
      VEHICLES.find((v) => v.kind === 'bike' && v.id === raw?.bike)?.id ??
      VEHICLES.find((v) => v.kind === 'bike')!.id,
    vehicle: VEHICLES.find((v) => v.id === raw?.vehicle)?.id ?? VEHICLES[0].id
  };
}

export { credits, furnish } from '../simulation/EconomySystem';

export function untilHour(minute: number, hour: number) {
  return ((hour * 60 - minute + 1439) % 1440) + 1;
}

export function parking(
  world: Pick<CollisionWorld, 'isFree'>,
  kind: VehicleKind,
  door: { x: number; z: number },
  footprint?: number
) {
  const radius = Math.max(kind === 'car' ? 2.15 : 1.15, footprint ?? 0);
  for (const z of [14, 19, 24, 0, -5]) {
    for (const x of [-302, -307, -297, -312, -292]) {
      if (Math.hypot(x - door.x, z - door.z) > radius + 1 && world.isFree(x, z, radius)) return { x, z };
    }
  }
  return null;
}
