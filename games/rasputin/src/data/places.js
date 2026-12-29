/** The five places. Metres; north is -z and the camera looks north. One description feeds collisions, spawns and Blender.
 *  zone: x0 z0 x1 z1 rectangle; door: rectangle joining it to the next; blocks: c = [x, z, r] columns, b = [x, z, half x, half z] boxes
 *  goal: a task that ends the room (sim/goals.js), at = where its pieces stand; the waves then come round again until it is done
 *  props: things that can be shot [kind, x, z]; waves: lists of [kind, count] */
const Z = (id, x0, z0, x1, z1, o = {}) => ({ id, x0, z0, x1, z1, door: null, c: [], b: [], props: [], waves: [], ...o });
export const PLACES = [
  { id: 'palazzo', boss: 'contessa', start: [0, 4.5], zones: [
    Z('scalone', -8, -7, 8, 7, { door: [-1.6, -11, 1.6, -5.5], c: [[-5.4, -3.4, 0.55], [5.4, -3.4, 0.55], [-5.4, 3, 0.55], [5.4, 3, 0.55]], props: [['bricco', -6.7, -5.6], ['bricco', 6.7, -0.4]], waves: [[['guardia', 2]], [['guardia', 2], ['fuciliere', 1]]] }),
    Z('galleria', -10, -25, 10, -10, { door: [-1.6, -29, 1.6, -23.5], c: [[-6, -17.5, 0.5], [6, -17.5, 0.5]], b: [[0, -17.5, 1.5, 0.75]], props: [['bricco', -8.8, -12], ['bricco', 8.8, -23]], goal: { kind: 'carillon', at: [[-7.4, -21.6], [7.2, -13.4], [0, -21.2]] }, waves: [[['guardia', 2], ['valletto', 2]], [['mastino', 4], ['fuciliere', 1]]] }),
    Z('giardino', -10, -44, 10, -28, { door: [-1.6, -48, 1.6, -42.5], c: [[-4.6, -36, 1.05], [4.6, -36, 1.05]], props: [['bricco', 0, -41], ['bricco', -8.6, -30.5], ['bricco', 8.6, -30.5]], waves: [[['matrioska', 2], ['fuciliere', 1], ['valletto', 1]], [['corazziere', 1], ['mastino', 3]]] }),
    Z('ballo', -11, -69, 11, -47, { round: 10.6, boss: true }),
  ] },
  { id: 'canali', boss: 'ammiraglio', start: [0, 4.5], also: ['palombaro'], zones: [
    Z('molo', -9, -7, 9, 7, { door: [-2.2, -11, 2.2, -5.5], c: [[-6.2, -3, 0.35], [6.2, -3, 0.35]], b: [[-6.6, 2.6, 1.3, 0.8], [6.4, 2.2, 0.9, 0.9]], props: [['bricco', 3.4, -5.2], ['bricco', -7.8, -5.4]], waves: [[['guardia', 2], ['mastino', 2]], [['palombaro', 1], ['fuciliere', 2]]] }),
    Z('ponte', -6, -27, 6, -10, { door: [-2.2, -31, 2.2, -25.5], c: [[-5, -14, 0.3], [5, -14, 0.3], [-5, -23, 0.3], [5, -23, 0.3]], props: [['bricco', 0, -22.6]], goal: { kind: 'argani', at: [[-3.7, -25.2], [3.7, -25.2]] }, waves: [[['mastino', 4]], [['guardia', 2], ['valletto', 2]], [['corazziere', 1], ['fuciliere', 1]]] }),
    Z('mercato', -10, -46, 10, -30, { door: [-2.2, -50, 2.2, -44.5], b: [[-6, -36, 1.6, 0.9], [6, -36, 1.6, 0.9], [-5.4, -41.6, 1.6, 0.9], [5.4, -41.6, 1.6, 0.9]], props: [['bricco', -3, -36], ['bricco', 8.8, -44.6], ['bricco', 0, -43]], waves: [[['palombaro', 2], ['guardia', 1]], [['ambulante', 3], ['valletto', 1], ['fuciliere', 1]], [['palombaro', 1], ['corazziere', 1], ['fuciliere', 1]]] }),
    Z('bacino', -12.5, -74, 12.5, -49, { round: 12, boss: true }),
  ] },
  { id: 'treno', boss: 'generale', start: [0, 5], also: ['corvo'], zones: [
    Z('bestiame', -4, -9, 4, 7.5, { door: [-1.2, -13, 1.2, -7.5], b: [[-2.9, -2, 0.7, 1.1], [2.9, 2.4, 0.7, 0.9]], props: [['bricco', 2.9, -6.6]], waves: [[['guardia', 2]], [['corvo', 4]], [['matrioska', 2]]] }),
    Z('ristorante', -4.2, -30, 4.2, -12, { door: [-1.2, -34, 1.2, -28.5], b: [[-3.1, -16.5, 0.75, 0.8], [3.1, -19.5, 0.75, 0.8], [-3.1, -22.5, 0.75, 0.8], [3.1, -25.5, 0.75, 0.8]], props: [['bricco', 3.2, -14.4], ['bricco', -3.2, -27.6]], waves: [[['valletto', 3]], [['ambulante', 3], ['guardia', 2]], [['corazziere', 1], ['valletto', 1]]] }),
    Z('pianale', -4.6, -52, 4.6, -33, { door: [-1.2, -56, 1.2, -50.5], b: [[0, -42.5, 1.1, 1.5]], props: [['bricco', -3.6, -36], ['bricco', 3.6, -48.5]], goal: { kind: 'portali' }, waves: [[['corvo', 4], ['fuciliere', 1]], [['mastino', 4], ['corvo', 2]], [['corazziere', 1], ['fuciliere', 2]]] }),
    Z('cannone', -5.4, -76, 5.4, -55, { boss: true }),
  ] },
  { id: 'torre', boss: 'ministro', start: [0, 4.5], also: ['velata'], zones: [
    Z('atrio', -9, -7, 9, 7, { door: [-1.8, -11, 1.8, -5.5], c: [[-5.8, -2.8, 0.7], [5.8, -2.8, 0.7], [-5.8, 3, 0.7], [5.8, 3, 0.7]], props: [['bricco', -7.8, 0], ['bricco', 7.8, 0]], waves: [[['velata', 1], ['guardia', 2]], [['guardia', 2], ['matrioska', 1], ['fuciliere', 1], ['velata', 1]]] }),
    Z('archivio', -10, -26, 10, -10, { door: [-1.8, -30, 1.8, -24.5], b: [[-5.6, -15, 2.2, 0.6], [5.6, -15, 2.2, 0.6], [-5.6, -21, 2.2, 0.6], [5.6, -21, 2.2, 0.6]], props: [['bricco', 0, -18]], waves: [[['corvo', 4], ['velata', 1]], [['campanaro', 1], ['velata', 1], ['mastino', 2]]] }),
    Z('ingranaggi', -10, -45, 10, -29, { door: [-1.8, -49, 1.8, -43.5], c: [[0, -37, 1.5], [-6.4, -33, 0.8], [6.4, -41, 0.8]], props: [['bricco', 6.6, -32], ['bricco', -6.6, -42]], goal: { kind: 'leve', at: [[-7.6, -38.4], [7.6, -35.8], [-2.6, -31.6], [3.2, -42.4]] }, waves: [[['velata', 2], ['fuciliere', 2]], [['corazziere', 1], ['campanaro', 1], ['velata', 1]], [['corvo', 3], ['valletto', 2], ['guardia', 1]]] }),
    Z('quadrante', -12, -72, 12, -48, { round: 11.4, boss: true }),
  ] },
  { id: 'caldaia', boss: 'maesta', start: [0, 4.5], zones: [
    Z('cantina', -9, -7, 9, 7, { door: [-1.8, -11, 1.8, -5.5], c: [[-6, -2.6, 0.75], [6, -2.6, 0.75], [-6, 3.2, 0.75], [6, 3.2, 0.75]], props: [['bricco', -8, -5.6], ['bricco', 8, 0]], waves: [[['guardia', 3], ['fuciliere', 1]], [['lampionaio', 2], ['velata', 1]]] }),
    Z('officina', -10, -26, 10, -10, { door: [-1.8, -30, 1.8, -24.5], b: [[-5.4, -18, 1.1, 2.4], [5.4, -18, 1.1, 2.4]], props: [['bricco', 0, -23.4], ['bricco', -8.6, -12], ['bricco', 8.6, -12]], waves: [[['mastino', 5], ['valletto', 1]], [['lampionaio', 2], ['fuciliere', 2]], [['velata', 2], ['guardia', 3]]] }),
    Z('condotti', -9, -45, 9, -29, { door: [-1.8, -50.5, 1.8, -43.5], c: [[-4.4, -37, 1.15], [4.4, -37, 1.15]], props: [['bricco', 0, -33], ['bricco', 0, -41]], goal: { kind: 'valvole', at: [[-6.6, -32.2], [6.6, -33], [2.9, -42.7]] }, waves: [[['corvo', 5], ['palombaro', 1]], [['corazziere', 1], ['velata', 1], ['valletto', 2]], [['corazziere', 2], ['velata', 1], ['mastino', 2]]] }),
    Z('trono', -12.5, -74, 12.5, -49, { round: 12, boss: true }),
  ] },
];
export const placeOf = (id) => PLACES.find((p) => p.id === id);
