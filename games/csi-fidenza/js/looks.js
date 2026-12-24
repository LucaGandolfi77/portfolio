/* Colori dei personaggi per i ritratti 2D di riserva (stessi dei modelli Blender). */
export const LOOKS = {
  agnese: ['#e2b48f', '#3b2518', '#5d6b45'], corrado: ['#d9a27f', '#8d8a86', '#b8a27e'], tecla: ['#efc7a6', '#e9e5df', '#f2f0ea'],
  zelinda: ['#eec3a3', '#b9a8b8', '#a3345f'], ernesto: ['#e3a98a', '#f1efe9', '#f4f4f0'], michele: ['#c98e66', '#1c1612', '#2b3a5a'],
  loris: ['#e7b08b', '#3a2a1c', '#b6362f'], gino: ['#d69c77', '#4a4238', '#7a5a3a'], rita: ['#ecc1a0', '#8e3b1f', '#2f7f7a'],
  arturo: ['#e8b99a', '#b3b0aa', '#6b4a2f'], gemma: ['#f0c9aa', '#191513', '#a3242c'], ottavia: ['#e6b494', '#cfc3b0', '#3e5c8a'],
  ettore: ['#c98b62', '#d8bf7a', '#e9e4d8'], lidia: ['#d9a07c', '#5a3a24', '#c9a24a'], fausto: ['#c47e58', '#c45a2a', '#5f6f4a'],
  tommaso: ['#e2ad88', '#6a4a2a', '#3a7ab0'], ivo: ['#e0a987', '#d8d6d0', '#5a6f8a'], nestore: ['#e8b392', '#c9c7c2', '#22314f'],
  dario: ['#e5b18c', '#5a3a22', '#d0d3d6'],
};

export function avatarSVG(look) {
  const [skin, hair, top] = LOOKS[look] || ['#d9a27f', '#555', '#777'];
  return `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#e9dcc0"/><path d="M14 100 Q16 70 50 68 Q84 70 86 100Z" fill="${top}"/><rect x="43" y="56" width="14" height="14" fill="${skin}"/><ellipse cx="50" cy="42" rx="22" ry="24" fill="${skin}"/><path d="M27 40 Q28 14 50 15 Q73 14 73 40 Q66 26 50 27 Q35 26 27 40Z" fill="${hair}"/><circle cx="42" cy="44" r="3.4" fill="#2a1d16"/><circle cx="58" cy="44" r="3.4" fill="#2a1d16"/><path d="M42 56 Q50 61 58 56" stroke="#5a2420" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>`)}`;
}
