/** The five places. Metres; north is -z and the camera looks north. One description feeds collisions, spawns and Blender.
 *  zone: x0 z0 x1 z1 rectangle; door: rectangle joining it to the next; blocks: c = [x, z, r] columns, b = [x, z, half x, half z] boxes
 *  props: things that can be shot [kind, x, z]; waves: lists of [kind, count] */
const Z = (id, x0, z0, x1, z1, o = {}) => ({ id, x0, z0, x1, z1, door: null, c: [], b: [], props: [], waves: [], ...o });
export const PLACES = [
  { id: 'palazzo', boss: 'contessa', start: [0, 4.5], zones: [
    Z('scalone', -8, -7, 8, 7, { door: [-1.6, -11, 1.6, -5.5], c: [[-5.4, -3.4, 0.55], [5.4, -3.4, 0.55], [-5.4, 3, 0.55], [5.4, 3, 0.55]], props: [['bricco', -6.7, -5.6], ['bricco', 6.7, -0.4]], waves: [[['guardia', 2]], [['guardia', 2], ['fuciliere', 1]]] }),
    Z('galleria', -10, -25, 10, -10, { door: [-1.6, -29, 1.6, -23.5], c: [[-6, -17.5, 0.5], [6, -17.5, 0.5]], b: [[0, -17.5, 1.5, 0.75]], props: [['bricco', -8.8, -12], ['bricco', 8.8, -23]], waves: [[['guardia', 2], ['valletto', 2]], [['mastino', 4], ['fuciliere', 1]]] }),
    Z('giardino', -10, -44, 10, -28, { door: [-1.6, -48, 1.6, -42.5], c: [[-4.6, -36, 1.05], [4.6, -36, 1.05]], props: [['bricco', 0, -41], ['bricco', -8.6, -30.5], ['bricco', 8.6, -30.5]], waves: [[['fuciliere', 2], ['guardia', 2], ['valletto', 1]], [['corazziere', 1], ['mastino', 3]]] }),
    Z('ballo', -11, -69, 11, -47, { round: 10.6, boss: true }),
  ] },
];
export const placeOf = (id) => PLACES.find((p) => p.id === id);
