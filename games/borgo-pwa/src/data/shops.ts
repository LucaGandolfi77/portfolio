// OSM nodes (© OpenStreetMap contributors, ODbL). Doors are on the
// walkable side of each façade, in metres relative to the Fidenza origin.
import shopData from '../content/shops.json';
export const shops = (Object.keys(shopData) as (keyof typeof shopData)[]).map(id => ({
  ...shopData[id], id
}));

export const shopRooms = shops.map((shop, index) => ({
  ...shop, roomX: 5700 + index * 100, discoveryId: shop.id + '-interno'
}));
