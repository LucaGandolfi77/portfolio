import type { GameState } from '../core/GameState';
import type { Point } from '../content/catalog';
import type { InteriorSpec } from '../data/interiors';
import { shops } from '../data/shops';
import { SQUARE_BAR_BY_ID } from '../data/squareBars';
import { calendar } from './TimeSystem';

export const nuts = [
  { x: -298, z: 0 },
  { x: -302, z: -4 },
  { x: -296, z: -4 },
  { x: -303, z: 5 },
  { x: -299, z: -10 }
];
export const snowSite = { x: -297, z: -1 };
export const stalls = [
  { x: -298, z: -7 },
  { x: -302, z: -7 }
];
export type Keepsakes = { year: number; nuts: number[]; layers: number; scarf: boolean };
export function readKeepsakes(raw?: Partial<Keepsakes>): Keepsakes {
  const { year = -1, layers = 0 } = raw ?? {};
  return {
    year: Number.isSafeInteger(year) ? year : -1,
    nuts: nuts.map((_, i) => i).filter((i) => Array.isArray(raw?.nuts) && raw.nuts.includes(i)),
    layers: [1, 2, 3].includes(layers) ? layers : 0,
    scarf: raw?.scarf === true
  };
}
export function localTime(s: GameState) {
  // The storm is part of episode 08 and leaves the player's weather setting intact.
  const storm=s.campaign.active==='08' && s.campaign.step<2 && s.life.epoch==='present';
  return calendar(s.elapsed, s.life.offset, storm ? 'rain' : s.life.weather);
}
export function syncYear(s: GameState, day: number) {
  const year = Math.floor(day / 12);
  if (s.life.keepsakes.year !== year) s.life.keepsakes = { ...readKeepsakes(), year };
}
export function previewMinutes(day: number, minute: number, target: number, season?: number) {
  const delta = (target - minute + 1440) % 1440;
  let next = day + Number(target < minute);
  if (season === undefined) return delta;
  let extra = 0;
  while (extra < 12 && Math.floor(next / 3) % 4 !== season) {
    extra++;
    next++;
  }
  return delta + extra * 1440;
}
export function closedAt(door: InteriorSpec, hour: number) {
  if (door.id === 'stazione') return '';
  const hours =
    door.id === 'centro' || door.id === 'giacomazzi'
      ? [8, 20]
      : SQUARE_BAR_BY_ID.has(door.id as never)
        ? SQUARE_BAR_BY_ID.get(door.id as never)!.open
        : door.isBar || shops.some((shop) => shop.id === door.id)
        ? [7, 22]
        : null;
  return hours && (hour < hours[0] || hour >= hours[1])
    ? String(hours[0]).padStart(2, '0') + ':00–' + hours[1] + ':00'
    : '';
}
export const nightAt = (hour: number) => hour >= 21 || hour < 6;
export const grip = (snow: boolean) => (snow ? 0.64 : 1);
export function seasonalAction(s: GameState, p: Point) {
  const c = localTime(s),
    k = s.life.keepsakes,
    it = s.settings.lang === 'it';
  const near = (q: Point, r: number) => Math.hypot(p.x - q.x, p.z - q.z) < r;
  if (c.season === 2) {
    const i = nuts.findIndex((n, i) => near(n, 1.35) && !k.nuts.includes(i));
    if (i >= 0)
      return {
        label: it ? 'Raccogli castagna' : 'Pick up chestnut',
        run() {
          if (!k.nuts.includes(i)) k.nuts.push(i);
          return (
            (it ? 'Castagne · ' : 'Chestnuts · ') +
            k.nuts.length +
            '/' +
            nuts.length +
            (k.nuts.length === 3
              ? it
                ? ' · Portale al mercatino in inverno'
                : ' · Bring them to the winter market'
              : '')
          );
        }
      };
  }
  if (c.season === 3) {
    if (near(snowSite, 1.8) && k.layers < 3)
      return {
        label: (it ? 'Costruisci pupazzo' : 'Build snowman') + ' ' + (k.layers + 1) + '/3',
        run() {
          k.layers = Math.min(3, k.layers + 1);
          return k.layers === 3
            ? it
              ? 'È nato Fiocco!'
              : 'Meet Snowflake!'
            : it
              ? 'Una palla di neve in più'
              : 'Another snowball';
        }
      };
    if (stalls.some((n) => near(n, 2.1)))
      return {
        label: it ? 'Mercatino di Natale' : 'Christmas market',
        run() {
          if (c.hour < 8 || c.hour >= 22) return '08:00–22:00';
          if (k.scarf) return it ? 'Grazie per le caldarroste!' : 'Thanks for the roasted chestnuts!';
          if (k.nuts.length < 3)
            return it
              ? 'Il prossimo autunno portaci tre castagne.'
              : 'Bring us three chestnuts next autumn.';
          k.scarf = true;
          return it ? 'Una sciarpa rossa per Fiocco!' : 'A red scarf for Snowflake!';
        }
      };
  }
}
