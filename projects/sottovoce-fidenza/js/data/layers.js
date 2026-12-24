/** Surface layers, in the order of the texture arrays. m: metres covered by one repeat. b: relief strength. */
const L = (o) => { Object.keys(o).forEach((k, i) => { o[k].i = i; }); return o; };
export const WALL = L({
  plaster: { m: 2.6, b: 0.9 }, plasterOld: { m: 3.2, b: 1.2 }, brick: { m: 1.04, b: 2.0 }, ashlar: { m: 2.4, b: 1.7 }, louvre: { m: 1, b: 2.6 }, planks: { m: 1, b: 1.4 },
  coppi: { m: 1.6, b: 3.4 }, roller: { m: 1, b: 1.8 }, trim: { m: 2, b: 0.8 }, window: { m: 1, b: 1.2 }, shop: { m: 1, b: 1 }, fabric: { m: 1.6, b: 0.5 }, sheet: { m: 2, b: 2 },
  hedge: { m: 1.6, b: 3 }, dark: { m: 1, b: 0 }, flat: { m: 3, b: 0.8 },
});
export const GROUND = L({
  setts: { m: 1.55, b: 3.2 }, cobble: { m: 1.05, b: 3.8 }, asphalt: { m: 3.4, b: 1 }, slab: { m: 2.6, b: 1.4 }, gravel: { m: 2.2, b: 1.8 }, grass: { m: 2.2, b: 2.2 }, soil: { m: 5, b: 3 }, paver: { m: 2.4, b: 1.1 }, deck: { m: 2.1, b: 1.8 },
});
/** Materials without a picture of their own, handled in the shader. */
export const EXTRA = { enamel: 16, chrome: 17, skin: 18, leather: 19 };
