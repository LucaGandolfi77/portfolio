/* What each thing is made of. mat = [roughness, metal, sheen, light passing through] */
import { material } from './engine.js';
export const CLOTH = { quadri: { pal: ['#f6efe2', '#b05c52'], pat: [0, 9] }, righe: { pal: ['#f3eee1', '#5d7f96', '#93abb8'], pat: [1, 1] }, pois: { pal: ['#eef0e2', '#7f9a72', '#c98a4b'], pat: [2, 7] } };
export const PLATE = { filo: ['#f7f3ea', '#4f7690'], salvia: ['#dfe6d3', '#7b9468'], terra: ['#d08a62', '#f0dfc4'] };
export const POT = { rame: { pal: ['#e39166', '#efb088', '#e6d9c4', '#a9793f'], mat: [[0.3, 0.92, 0, 0], [0.25, 0.92, 0, 0], [0.42, 0.7, 0, 0], [0.35, 0.8, 0, 0]] }, smalto: { pal: ['#5f8197', '#2f4557', '#f4f0e6', '#5f8197'], mat: [[0.24, 0, 0, 0]] }, latte: { pal: ['#f3ecdc', '#b9554a', '#faf6ec', '#f3ecdc'], mat: [[0.24, 0, 0, 0]] } };
const memo = {};
const once = (k, f) => () => (memo[k] ||= f());
export const M = {
  board: once('board', () => material('wood', ['#d0a57d', '#b98c66'], [[0.62, 0, 0, 0]], { uDust: { value: 1 } })),
  pin: once('pin', () => material('wood', ['#cb9a66'], [[0.5, 0, 0, 0]])),
  spoon: once('spoon', () => material('wood', ['#c08d5c'], [[0.55, 0, 0, 0]])),
  table: once('table', () => material('plain', ['#e9e0d2'], [[0.92, 0, 0, 0]])),
  egg: once('egg', () => material('plain', ['#e2b18c'], [[0.55, 0, 0, 0.5]])),
  shell: once('shell', () => material('plain', ['#e2b18c', '#fbf5ea'], [[0.6, 0, 0, 0.4]])),
  yolk: once('yolk', () => material('plain', ['#ee9428'], [[0.14, 0, 0, 0.9]])),
  bowl: once('bowl', () => material('plain', ['#e6ddca', '#557b90', '#f6f1e6'], [[0.3, 0, 0, 0]])),
  bay: once('bay', () => material('plain', ['#9db07e', '#80654a'], [[0.6, 0, 0, 0.5]])),
  flour: once('flour', () => material('flour', ['#fbf5ea', '#f0c98a', '#f2c06a'])),
  brass: once('brass', () => material('plain', ['#d9b36a', '#a8673f'], [[0.3, 0.9, 0, 0], [0.45, 0, 0, 0]])),
  steel: once('steel', () => material('plain', ['#cfd2d2', '#b98d61'], [[0.32, 0.9, 0, 0], [0.4, 0.6, 0, 0]])),
  iron: once('iron', () => material('plain', ['#5b5854'], [[0.7, 0.1, 0, 0]])),
  cheese: once('cheese', () => material('plain', ['#f1dca2', '#c9954e'], [[0.75, 0, 0.1, 0.4], [0.5, 0, 0, 0]])),
  flake: once('flake', () => material('plain', ['#f7e6b4'], [[0.8, 0, 0, 0.6]])),
  bread: once('bread', () => material('plain', ['#cf9a62', '#ecd2a4'], [[0.75, 0, 0.1, 0.2]])),
  jug: once('jug', () => material('plain', ['#a9bcb8', '#f3ecdc'], [[0.3, 0, 0, 0]])),
  lamp: once('lamp', () => { const m = material('plain', ['#c79a55', '#ffd9a0'], [[0.3, 0.85, 0, 0], [0.2, 0, 0, 0.6]]); return m; }),
  plaster: once('plaster', () => material('plain', ['#e8d9c0'], [[0.95, 0, 0, 0]])),
  frame: once('frame', () => material('plain', ['#f2ebdc'], [[0.6, 0, 0, 0]])),
  pasta: once('pasta', () => material('plain', ['#eccb93', '#e8c086', '#e8c086', '#e8c086', '#f8ecd2'], [[0.55, 0, 0.2, 0.7]], { uSpeck: { value: 0.35 } })),
  dough: once('dough', () => material('dough', ['#eabf85', '#f6e6ca']))
};
export const cloth = (id) => { const c = CLOTH[id], m = material('cloth', c.pal); m.uniforms.uPat.value.set(...c.pat); return m; };
export const FILLING = { parma: { pal: ['#cfa467', '#cfa467', '#cfa467', '#cfa467', '#9a6a3a'] }, piacenza: { pal: ['#a9724c', '#a9724c', '#a9724c', '#a9724c', '#70442c'] }, erbetta: { pal: ['#eeeedd', '#eeeedd', '#eeeedd', '#eeeedd', '#6f8f4f'] } };
export const filling = (id) => (memo['f' + id] ||= material('plain', FILLING[id].pal, [[0.85, 0, 0.1, 0.4]], { uSpeck: { value: 0.9 } }));
export const plate = (id) => (memo['p' + id] ||= material('plain', PLATE[id], [[0.26, 0, 0, 0]]));
export const pot = (id) => (memo['t' + id] ||= material('plain', POT[id].pal, POT[id].mat));
export const liquid = (kind) => (memo['l' + kind] ||= material('broth', kind === 'butter' ? ['#f0b84e', '#f7d58a'] : kind === 'broth' ? ['#dd9c38', '#f3c869'] : ['#b9cdca', '#dfe9e4'], [[0.1, 0, 0, kind === 'broth' ? 0.62 : 0.34]], { uSpeck: { value: kind === 'water' ? 0 : 1 } }));
