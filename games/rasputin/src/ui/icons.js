/** Drawn by hand, one stroke weight. */
const p = (d, o = '') => `<svg viewBox="0 0 48 48" aria-hidden="true" ${o}>${d}</svg>`;
export const ICON = {
  olga: p('<path d="M5 17h27v7H20l-3 4h-5l-4 13H3l4-16z"/><path d="M32 18h12v4H32z"/><circle cx="21" cy="20.500" r="3.200" class="h"/>'),
  samovar: p('<path d="M17 6h14l-2 5h5q4 7 0 15l-5 6v5h4v5H15v-5h4v-5l-5-6q-4-8 0-15h5z"/><path d="M34 16h8v6h-3v5h-4z"/><circle cx="24" cy="21" r="4" class="h"/>'),
  balalaika: p('<path d="M8 42L25 22l13 13z"/><path d="M25 21L40 5l4 4-16 15z"/><path d="M19 35l6-6" class="l"/>'),
  obelisco: p('<path d="M20 44h9L27 14h-5z"/><circle cx="24.500" cy="8" r="5"/><path d="M8 6l6 5-5 3 6 5M41 6l-6 5 5 3-6 5M15 30h19M16 37h17" class="l"/>'),
  uova: p('<path d="M24 5c9 0 14 13 14 22s-6 16-14 16S10 36 10 27 15 5 24 5z"/><path d="M11 23l6 5 7-6 7 6 6-5M12 34l12 4 12-4" class="hl"/>'),
  brace: p('<path d="M25 4c2 9 12 12 12 24 0 9-6 16-13 16S11 37 11 29c0-6 4-9 5-14 3 2 5 5 5 8 4-5 6-11 4-19z"/><path d="M24 40c-4 0-6-3-6-6s4-5 5-9c4 3 7 6 7 9s-2 6-6 6z" class="h"/>'),
  sguardo: p('<path d="M2 24C9 13 16 9 24 9s15 4 22 15c-7 11-14 15-22 15S9 35 2 24z"/><circle cx="24" cy="24" r="10" class="h"/><circle cx="24" cy="24" r="4.500"/>'),
  gelo: p('<path d="M24 3v42M6 13.500l36 21M42 13.500l-36 21M17 6l7 6 7-6M17 42l7-6 7 6M5 22l8-4-1-9M43 26l-8 4 1 9M43 22l-8-4 1-9M5 26l8 4-1 9" class="l"/>'),
  fulmine: p('<path d="M28 2L9 27h12l-5 19 23-27H26z"/>'),
  cuore: p('<path d="M24 43C10 33 4 26 4 17 4 10 9 6 14 6c4 0 8 2 10 6 2-4 6-6 10-6 5 0 10 4 10 11 0 9-6 16-20 26z"/><path d="M12 24h7l3-7 5 13 3-6h7" class="hl"/>'),
  catena: p('<rect x="4" y="17" width="19" height="14" rx="7" class="l"/><rect x="25" y="17" width="19" height="14" rx="7" class="l"/><path d="M17 24h14" class="l"/>'),
  dodge: p('<path d="M29 6l15 18-15 18v-11H19V17h10z"/><path d="M13 17v14M6 20v8" class="l"/>'),
  swap: p('<path d="M8 18h28M28 9l9 9-9 9M40 32H12M20 23l-9 9 9 9" class="l"/>'),
  pause: p('<path d="M13 8h8v32h-8zM27 8h8v32h-8z"/>'),
  cog: p('<path d="M21 3h6l1 6 5 2 5-3 4 4-3 5 2 5 6 1v6l-6 1-2 5 3 5-4 4-5-3-5 2-1 6h-6l-1-6-5-2-5 3-4-4 3-5-2-5-6-1v-6l6-1 2-5-3-5 4-4 5 3 5-2z"/><circle cx="24" cy="26" r="8" class="h"/>'),
  spring: p('<path d="M12 7h24M12 13l24 5M12 22l24 5M12 31l24 5M12 41h24M36 18L12 22M36 27L12 31" class="l"/>'),
};
