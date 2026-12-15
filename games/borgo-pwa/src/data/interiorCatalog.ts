import data from '../content/interior-catalog.json';
import type { Localized } from './types';

export type CatalogId = 'cinema' | 'biblioteca' | 'edicola' | 'ferramenta' | 'parrucchiere'
  | 'dischi' | 'officina' | 'farmacia' | 'posta' | 'fioraio' | 'ballo' | 'hotel'
  | 'cantina' | 'soffitta' | 'scuola';
export type CatalogInteriorId = `catalog-${CatalogId}`;
export type PropId = keyof typeof data.props;
const localized = (pair: string[]): Localized => ({ it: pair[0], en: pair[1] });

export const catalogProps = data.props as unknown as Record<PropId, [number, number, number, boolean]>;
export const catalogRooms = data.rooms.map((room, index) => ({
  id: ('catalog-' + room.id) as CatalogInteriorId,
  x: 7000 + index * 100,
  name: localized(room.name),
  props: room.props as PropId[],
  action: localized(room.action),
  story: room.story.map(localized),
  palette: [
    [0x554263, 0x7d4c46, 0xe9d2a7], [0xb69b77, 0x77523c, 0xe7d7bb],
    [0xc4aa82, 0x557273, 0xe8dbc4], [0xa4967e, 0x74614a, 0xe4d8c0],
    [0xd4b9aa, 0x96665e, 0xf3e3d1], [0x64516c, 0x55475d, 0xd7c9b5],
    [0x9b9c8c, 0x5d7169, 0xd3cbb6], [0xb8c9bc, 0x719081, 0xf0e5cf],
    [0xb6b8a4, 0x6a8076, 0xe7dbc1], [0xc5cdb2, 0x75915e, 0xe9dec7],
    [0x995d50, 0x7e493d, 0xe8cfab], [0xc3a88a, 0x855b45, 0xf0dfc2],
    [0x8e816b, 0x6d5943, 0xcbb99a], [0xb5a089, 0x79614b, 0xd9c8ad],
    [0xc6b693, 0x87704c, 0xe8ddc3]
  ][index]
}));

export const catalogById = new Map(catalogRooms.map(room => [room.id, room]));
export const catalogActivityId = (id: CatalogInteriorId) => 'story-' + id;
