const svg = (body: string, extra = ''): string =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${body}</svg>`;

export const ICONS = {
  food: svg('<path d="M7 12c-2.2 0-4-1.8-4-4 0-2.6 2.2-4 4.6-3.3C8.8 2.7 10.3 2 12 2s3.2.7 4.4 2.7C18.8 4 21 5.4 21 8c0 2.2-1.8 4-4 4H7z"/><path d="M12 12v9M8 17c0 2 1.8 4 4 4s4-2 4-4"/>'),
  wood: svg('<path d="M5 20 19 4M4 9l3-5 3 2-2 4zM14 20l6-6M15 11l3 1 2 3-2 2-3-2z"/><path d="M8 14l-3 1-1 4 4 1 2-3z"/>'),
  gold: svg('<circle cx="12" cy="12" r="7"/><path d="M12 8v8M9.5 10h4a1.8 1.8 0 0 1 0 3.5h-3a1.8 1.8 0 0 0 0 3.5h4"/>'),
  stone: svg('<path d="m4 18 3-9 6-3 5 5-2 9-7 1z"/><path d="m7 9 5 3 6-3M12 12v10"/>'),
  pop: svg('<circle cx="9" cy="8" r="3"/><path d="M3 21v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2M17 5a3 3 0 0 1 0 6M18 14a4 4 0 0 1 3 4v3"/>'),
  crown: svg('<path d="m3 8 4 3 5-6 5 6 4-3-2 11H5z"/><path d="M5 19h14"/>'),
  pause: svg('<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>'),
  play: svg('<path d="m8 5 11 7-11 7z"/>'),
  settings: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-2.83 2.83-.06-.06a1.7 1.7 0 0 0-1.88-.34 1.7 1.7 0 0 0-1.03 1.56V21h-4v-.08A1.7 1.7 0 0 0 8.94 19.4a1.7 1.7 0 0 0-1.88.34l-.06.06-2.83-2.83.06-.06A1.7 1.7 0 0 0 4.57 15a1.7 1.7 0 0 0-1.49-1.03H3v-4h.08A1.7 1.7 0 0 0 4.6 8.94a1.7 1.7 0 0 0-.34-1.88L4.2 7l2.83-2.83.06.06A1.7 1.7 0 0 0 9 4.57a1.7 1.7 0 0 0 1.03-1.49V3h4v.08A1.7 1.7 0 0 0 15.06 4.6a1.7 1.7 0 0 0 1.88-.34L17 4.2 19.83 7l-.06.06A1.7 1.7 0 0 0 19.43 9a1.7 1.7 0 0 0 1.49 1.03H21v4h-.08A1.7 1.7 0 0 0 19.4 15z"/>'),
  idle: svg('<path d="M4 20c0-4 2.5-7 7-7s7 3 7 7"/><circle cx="11" cy="7" r="4"/><path d="M18 12h4M20 10v4"/>'),
  army: svg('<path d="M4 18 12 3l8 15M7 13h10M12 8v13"/><path d="M4 21h16"/>'),
  move: svg('<path d="m4 20 7-16 3 6 6 2z"/><path d="m13 15 5 5"/>'),
  attackMove: svg('<path d="m4 20 7-16 3 6 6 2z"/><path d="m15 3 6 6M21 3l-6 6"/>'),
  stop: svg('<rect x="5" y="5" width="14" height="14" rx="2"/>'),
  build: svg('<path d="m3 12 9-9 9 9M5 10v10h14V10"/><path d="M9 20v-6h6v6"/>'),
  hammer: svg('<path d="m14 5 5 5-3 3-5-5zM11 8 3 16l2 2 8-8M11 13l3 3M3 21l5-5"/>'),
  garrison: svg('<path d="M4 21V6l8-4 8 4v15M8 21v-5h8v5"/><path d="M8 9h2M14 9h2M8 12h2M14 12h2"/>'),
  rally: svg('<path d="M5 21V3M5 4h12l-3 4 3 4H5"/>'),
  sword: svg('<path d="m14 4 6-1-1 6-9 9-4 1 1-4zM4 20l3-3M11 6l7 7"/>'),
  shield: svg('<path d="M12 2 4 5v6c0 5 3.5 9 8 11 4.5-2 8-6 8-11V5z"/><path d="M12 6v11"/>'),
  spear: svg('<path d="M4 21 17 8M13 3l8 8M15 5l4-2-2 4"/>'),
  bow: svg('<path d="M5 3c9 1 14 6 15 15M5 3l3 8M20 18l-8-3"/><path d="M2 22 8 16M5 3 3 5"/>'),
  horse: svg('<path d="M4 20v-5c0-4 3-7 7-7h3l3-4 1 5-2 3v8M8 20v-4M15 20v-4M8 9 5 6"/>'),
  house: svg('<path d="m3 11 9-8 9 8M5 9v12h14V9M10 21v-6h4v6"/>'),
  farm: svg('<path d="M4 20V8M20 20V8M4 12h16M4 16h16M8 4v16M16 4v16"/>'),
  camp: svg('<path d="m3 12 9-8 9 8M5 10v10h14V10M9 20v-6h6v6"/>'),
  towncenter: svg('<path d="M3 21V8l4-4 4 3V4l5-2 5 4v15M3 21h18M8 21v-5h4v5M15 8h2M15 12h2"/>'),
  barracks: svg('<path d="M3 21V7l9-4 9 4v14M3 21h18M7 21v-8h10v8M7 12h10M12 8v4"/>'),
  archery: svg('<path d="M3 20 20 3M14 3h7v7M3 8c9 2 13 6 15 14"/>'),
  stable: svg('<path d="M3 21V9l9-6 9 6v12M3 21h18M6 13h12v8M12 13v8M6 17h12"/>'),
  tech: svg('<path d="M9 3h6l1 4 4 1v6l-4 1-1 4H9l-1-4-4-1V8l4-1z"/><circle cx="12" cy="11" r="3"/>'),
  age: svg('<path d="M4 20h16M6 20V9l6-5 6 5v11M10 20v-6h4v6M9 9h6"/>'),
  clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  chevron: svg('<path d="m6 15 6-6 6 6"/>'),
  close: svg('<path d="m6 6 12 12M18 6 6 18"/>'),
  check: svg('<path d="m4 13 5 5L20 6"/>'),
  sound: svg('<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 8a6 6 0 0 1 0 8M18 5a10 10 0 0 1 0 14"/>'),
  mute: svg('<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="m17 9 4 6M21 9l-4 6"/>'),
  vibrate: svg('<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M3 8v8M21 8v8"/>'),
  quality: svg('<path d="M3 20h18M6 17V9M10 17V5M14 17v-6M18 17V7"/>'),
  restart: svg('<path d="M4 4v6h6M5 10a8 8 0 1 1-1 6"/>'),
  surrender: svg('<path d="M5 21V3M5 4h12l-3 4 3 4H5"/><path d="M9 12c0 4 3 7 7 7"/>'),
  target: svg('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>'),
  info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>'),
  save: svg('<path d="M4 3h13l3 3v15H4zM8 3v6h8V3M8 21v-7h8v7"/>'),
  zoomIn: svg('<circle cx="10" cy="10" r="7"/><path d="M15 15l6 6M7 10h6M10 7v6"/>'),
  zoomOut: svg('<circle cx="10" cy="10" r="7"/><path d="M15 15l6 6M7 10h6"/>'),
  eye: svg('<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
} as const;

export type IconName = keyof typeof ICONS;

export function icon(name: IconName, className = ''): string {
  const markup = ICONS[name] ?? ICONS.info;
  return `<span class="icon ${className}">${markup}</span>`;
}

export function unitIcon(kind: string): string {
  switch (kind) {
    case 'villager':
      return icon('idle');
    case 'militia':
      return icon('sword');
    case 'spearman':
      return icon('spear');
    case 'archer':
      return icon('bow');
    case 'scout':
      return icon('horse');
    default:
      return icon('army');
  }
}

export function buildingIcon(kind: string): string {
  switch (kind) {
    case 'towncenter':
      return icon('towncenter');
    case 'house':
      return icon('house');
    case 'barracks':
      return icon('barracks');
    case 'archery':
      return icon('archery');
    case 'stable':
      return icon('stable');
    case 'farm':
      return icon('farm');
    case 'lumbercamp':
    case 'miningcamp':
      return icon('camp');
    default:
      return icon('build');
  }
}

export function resourceIcon(resource: string): string {
  switch (resource) {
    case 'food':
      return icon('food');
    case 'wood':
      return icon('wood');
    case 'gold':
      return icon('gold');
    case 'stone':
      return icon('stone');
    default:
      return icon('info');
  }
}
