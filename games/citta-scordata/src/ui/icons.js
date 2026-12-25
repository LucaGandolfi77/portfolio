/** Line icons drawn for this game. */
const s = (d, extra = '') => `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}${extra}</svg>`;
export const ICON = {
  cannetta: s('<path d="M4 25 22 7m-3-1 7 7M8 21l3 3M12.5 16.5l3 3"/><circle cx="26" cy="6" r="1.6" fill="currentColor"/>'),
  mantice: s('<path d="M4 11h9l5 5-5 5H4zM6.5 11v10M10 11v10M18 16h4M25 11c2 1.500 3 3 3 5s-1 3.500-3 5"/>'),
  argano: s('<circle cx="10" cy="20" r="6"/><circle cx="10" cy="20" r="1.700"/><path d="M14 15.500 25 6M25 6l-1 6M25 6l-6 1"/>'),
  carillon: s('<rect x="5" y="14" width="22" height="12" rx="2"/><path d="M9 14V9M14 14V6M19 14V8M24 14v-3M27 20h3v-4"/>'),
  dodge: s('<path d="M5 22c5 0 6-12 13-12 4 0 6 3 9 3M22 8l5 5-5 5M4 27h12"/>'),
  melee: s('<path d="M7 26 19 14M17 5c-3 3-3 7 0 10s7 3 10 0l-5-1-3-3z"/>'),
  crouch: s('<path d="M5 25h22M9 25c0-7 4-9 7-9h4l3 9"/><circle cx="21" cy="10" r="3.200"/>'),
  listen: s('<path d="M11 4v9c0 3 2 5 5 5s5-2 5-5V4M16 18v10M5 8c-1.500 3-1.500 6 0 9M27 8c1.500 3 1.500 6 0 9"/>'),
  heal: s('<path d="M6 12h16v7c0 5-3 8-8 8s-8-3-8-8zM22 14h3c3 0 3 6 0 6h-3M11 8c-1.500-2 1.500-3 0-5M16 8c-1.500-2 1.500-3 0-5"/>'),
  pause: s('<path d="M7 9h18M7 16h18M7 23h12"/>'),
  gelo: s('<path d="M16 4v24M6 10l20 12M26 10 6 22M16 9l-3-3M16 9l3-3M16 23l-3 3M16 23l3 3"/>'),
  olio: s('<path d="M16 4c5 7 8 10 8 15a8 8 0 0 1-16 0c0-5 3-8 8-15zM12 20c0 2 1.500 3.500 3.500 3.500"/>'),
  brace: s('<path d="M16 28c-5 0-8-3-8-8 0-6 6-8 5-15 5 2 6 6 6 9 1-1 2-2 2-4 3 3 4 6 4 10 0 5-4 8-9 8z"/>'),
  scintilla: s('<path d="M18 3 8 18h7l-2 11 11-16h-8z"/>'),
  spilli: s('<path d="M7 25 23 9M20 6l6 6"/>'), fili: s('<path d="M5 22c4-12 8 4 12-6s6-4 10-8"/>'), tisana: s('<path d="M6 12h16v7c0 5-3 8-8 8s-8-3-8-8zM22 14h3c3 0 3 6 0 6h-3"/>'),
};
