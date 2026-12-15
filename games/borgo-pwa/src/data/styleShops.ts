export const styleShops = [
  { id: 'salone', x: -260, z: 50, roomX: 9200, name: 'Salone Gelsomino', color: 0x52766d },
  { id: 'boutique', x: -260, z: 68, roomX: 9300, name: 'L’Armadio del Borgo', color: 0x99523e }
] as const;

export const styleShopColliders = () => styleShops.map(({ x, z }) => ({
  kind: 'box' as const, x, z: z - 3.8, hw: 3.65, hd: 2.9
}));
