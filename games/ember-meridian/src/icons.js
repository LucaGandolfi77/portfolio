/** Line icons drawn for this game: one 24x24 grid, one stroke width, colour from the text around them. */
const P = {
  // Actions
  rocket: '<path d="M12 2.5c3 2.2 4.2 5.4 4.2 9.3l-1.7 4.7h-5l-1.7-4.7c0-3.900 1.200-7.100 4.200-9.300z"/><path d="M7.900 12.500 5 16.200v3l3.700-2.200M16.100 12.500l2.900 3.700v3l-3.700-2.200M12 18.500v3"/><circle cx="12" cy="9.300" r="1.500"/>',
  volley: '<path d="M5 20V9l1.800-3.500L8.600 9v11zM10.200 20V6L12 2.500 13.800 6v14zM15.400 20V9l1.800-3.500L19 9v11z"/><path d="M4 21.500h16"/>',
  shield: '<path d="M12 2.800 19.500 5.500v6c0 4.700-3 8.100-7.500 9.900-4.500-1.800-7.500-5.200-7.500-9.900v-6z"/><path d="M12.700 7.500 9.500 12.700h4.700L11 17.300"/>',
  nova: '<circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4M4.900 4.900l2.900 2.900M16.200 16.200l2.900 2.900M4.900 19.100l2.900-2.900M16.200 7.800l2.900-2.900"/>',
  emp: '<circle cx="12" cy="12" r="2"/><path d="M7.800 16.200a6 6 0 0 1 0-8.400M16.200 7.800a6 6 0 0 1 0 8.400M4.900 19.100a10 10 0 0 1 0-14.200M19.100 4.900a10 10 0 0 1 0 14.200"/>',
  mine: '<circle cx="12" cy="12" r="5"/><path d="M12 7V3M12 21v-4M7 12H3M21 12h-4M8.500 8.500 6 6M18 18l-2.500-2.500M8.500 15.500 6 18M18 6l-2.500 2.500"/><circle cx="12" cy="12" r="1.200" fill="currentColor"/>',
  cloak: '<path d="M2.500 12S6 5.800 12 5.800c1.700 0 3.200.5 4.500 1.200M21.500 12S18 18.200 12 18.200c-1.700 0-3.200-.5-4.500-1.200M4.500 19.500l15-15"/><path d="M9.500 13.500a3 3 0 0 1 4-4"/>',
  repair: '<path d="M14.500 6.500a4.500 4.500 0 0 1 5.600-1.300l-3 3 .7 2 2 .7 2-2a4.500 4.500 0 0 1-6 5.300L9 21a2.300 2.300 0 0 1-3.300-3.300l6.900-6.800a4.500 4.500 0 0 1 1.900-4.400z" transform="translate(-1 -.5)"/>',
  ability: '<path d="M12 2.500l2.300 7.200 7.200 2.300-7.200 2.300L12 21.500l-2.300-7.200L2.500 12l7.200-2.300z"/>',
  orbit: '<circle cx="12" cy="12" r="2.600"/><path d="M19.500 7.500A9 9 0 1 0 21 12"/><path d="M20.500 3.500v4.300h-4.300"/>',
  squad: '<path d="M12 3l3 6-3-1.200L9 9zM6 12l3 6-3-1.200L3 18zM18 12l3 6-3-1.200L15 18z"/>',
  home: '<circle cx="12" cy="12" r="8.500"/><path d="M8 13l4-4.500 4 4.500M9.500 12v4h5v-4"/>',
  boost: '<path d="M4 6l6 6-6 6M10.500 6l6 6-6 6M17 6l4 6-4 6"/>',
  attack: '<circle cx="12" cy="12" r="6.500"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/><circle cx="12" cy="12" r="1.300" fill="currentColor"/>',
  more: '<rect x="4" y="4" width="6" height="6" rx="1.500"/><rect x="14" y="4" width="6" height="6" rx="1.500"/><rect x="4" y="14" width="6" height="6" rx="1.500"/><path d="M17 14v6M14 17h6"/>',
  // HUD
  coin: '<circle cx="12" cy="12" r="8.500"/><path d="M14.800 9A4 4 0 1 0 14.800 15"/>',
  lumen: '<path d="M12 2.500 19 9l-7 12.500L5 9zM5 9h14M12 2.500 9 9l3 12.500L15 9z"/>',
  charge: '<path d="M13.500 2.500 5 13.500h6L10.500 21.500 19 10.500h-6z"/>',
  map: '<path d="M9 4 3.500 6.500v13.500L9 17.500l6 2.500 5.500-2.500V4L15 6.500zM9 4v13.500M15 6.500V20"/>',
  gear: '<circle cx="12" cy="12" r="3.200"/><path d="M12 2.800v3M12 18.200v3M2.800 12h3M18.200 12h3M5.500 5.500l2.100 2.100M16.400 16.400l2.100 2.100M5.500 18.500l2.100-2.100M16.400 7.600l2.100-2.100"/><circle cx="12" cy="12" r="6.800"/>',
  hangar: '<path d="M2.500 20V10L12 4l9.500 6v10M6.500 20v-7h11v7M6.500 16.500h11"/>',
  bounty: '<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="4.500"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  compass: '<circle cx="12" cy="12" r="8.500"/><path d="M15.500 8.500l-2 5-5 2 2-5z"/>',
  dove: '<path d="M12 2.800 19.500 5.500v6c0 4.700-3 8.100-7.500 9.900-4.500-1.800-7.500-5.200-7.500-9.900v-6z"/><path d="M8.500 12l2.500 2.500 4.500-5"/>',
  portal: '<path d="M12 2.500l8 4.700v9.600l-8 4.700-8-4.700V7.200z"/><path d="M12 7.500l3.900 2.200v4.600L12 16.500l-3.900-2.200V9.700z"/>',
  // Story and modules
  prism: '<path d="M12 4 20 18H4z"/><path d="M2 11.5l6.5 1M15.5 11l6.5-3M16.500 13.500l5.500 1.500"/>',
  coil: '<path d="M4 7h16M4 17h16M6 7c0 5 3 5 3 10M10.500 7c0 5 3 5 3 10M15 7c0 5 3 5 3 10"/>',
  veil: '<circle cx="12" cy="12" r="4"/><path d="M12 5.500V2M12 22v-3.500M5.500 12H2M22 12h-3.500M7 7 5 5M19 19l-2-2M7 17l-2 2M19 5l-2 2"/>',
  wake: '<path d="M12 21c-4 0-6-2.600-6-5.700 0-4.300 4.500-5.800 4-11.800 4.500 2.500 8 6.500 8 11 0 4-2.500 6.500-6 6.500z"/><path d="M12 21c-1.500-1-2-3.500 0-6 2 2.500 1.500 5 0 6z"/>',
  heart: '<path d="M12 20.500C5 15.500 3 12 3 8.800A4.600 4.600 0 0 1 12 7a4.600 4.600 0 0 1 9 1.800c0 3.200-2 6.700-9 11.700z"/><path d="M12 9.500v6M9 12.500h6"/>',
  skip: '<path d="M4 18c3-9 5-9 7-3s4 4 9-9"/><path d="M15.500 5.500 20 6l-.5 4.500"/>',
  nest: '<path d="M12 3l4.500 2.600v5.200L12 13.400 7.500 10.800V5.600zM7.500 10.800 3 13.400v5L7.500 21l4.500-2.600v-5M16.500 10.800l4.500 2.600v5L16.500 21 12 18.400"/>',
  anchor: '<circle cx="12" cy="5" r="2.200"/><path d="M12 7.200V21M7.500 11h9M4 14c.5 4.500 3.500 7 8 7s7.500-2.500 8-7"/>',
  radio: '<path d="M4 12h2.500M8.500 7v10M12 4v16M15.500 8v8M19 10.500v3"/>',
  flag: '<path d="M6 21V3.500M6 4.500h12l-3 4 3 4H6"/>',
  // Flight windows
  user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.500c.6-4.600 3.400-7 7.500-7s6.900 2.400 7.500 7z"/>',
  ship: '<path d="M12 2.500 14.500 10l6.500 6-5.500-.5L13.500 20h-3l-2-4.500L3 16l6.500-6z"/><path d="M12 8v4.500"/>',
  log: '<path d="M4 4h16v12.500H11L7 20.500v-4H4z"/><path d="M7.500 8.500h9M7.500 12h6"/>',
  radar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.500"/><path d="M12 12 18 5.500"/><circle cx="7.500" cy="8.500" r="1" fill="currentColor"/>',
  kite: '<path d="M12 2.500 18.500 10 12 17 5.500 10z"/><path d="M12 2.500V17M5.500 10h13M12 17c2.500 1.500-2 3 .5 4.500"/>',
  orbital: '<circle cx="12" cy="12" r="3.500"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(-28 12 12)"/><path d="M18.500 3.500v3M17 5h3"/>',
  scroll: '<path d="M6 3h12v18H6z"/><path d="M9 7.500h6M9 11.500h6M9 15.500h3.500"/>',
  bolt: '<path d="M4 17 15 6M9 20 20 9" stroke-width="3.400"/>',
  // Command deck
  shop: '<path d="M3 4h2.500l2.200 10.500h9.800L20 7.500H6.300"/><circle cx="9.500" cy="18.500" r="1.500"/><circle cx="16" cy="18.500" r="1.500"/>',
  auction: '<path d="M12 4v16M7 20h10M4 8l8-2 8 2M4 8l-2 5.500a2.800 2.800 0 0 0 4.500 0zM20 8l-2.500 5.500a2.800 2.800 0 0 0 4.500 0z"/>',
  upgrade: '<path d="M12 3l6 6h-3.500v5h-5V9H6zM6 17.500h12M8.500 21h7"/>',
  pilot: '<path d="M5 13a7 7 0 0 1 14 0v3.500l-3 3H8l-3-3z"/><path d="M7.500 12.500h9v3h-9zM12 6V3.500"/>',
  clan: '<path d="M4 21V8l3 2V6l5-3 5 3v4l3-2v13zM10 21v-5h4v5"/>',
  events: '<path d="M5 3l9.500 12.500M19 3 9.500 15.500M7 13l-3 4 3 3 4-3M17 13l3 4-3 3-4-3"/>',
  system: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
};

export const ICONS = Object.keys(P);
export const icon = (name) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${P[name] || ''}</svg>`;

/** Fills every `data-icon` element of the static page once. */
export function paintIcons(root = document) {
  for (const n of root.querySelectorAll('[data-icon]')) n.insertAdjacentHTML('afterbegin', icon(n.dataset.icon));
}
