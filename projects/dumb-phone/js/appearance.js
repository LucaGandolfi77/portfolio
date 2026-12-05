/**
 * appearance.js — registry for DUMB//PHONE UI modes, palettes, accents,
 * shells and display options (pure, testable in Node).
 */

export const UI_MODES = [
  { id: 'classic', name: 'Classic', desc: 'Feature phone lists and soft keys' },
  { id: 'metro', name: 'Metro', desc: 'Live tiles, accent and pivot headers' },
  { id: 'pocket', name: 'Pocket', desc: 'Rounded app grid' },
  { id: 'glass', name: 'Glass', desc: 'Frosted app grid' },
  { id: 'terminal', name: 'Terminal', desc: 'Monospace prompt and commands' }
];

export const THEMES = [
  { id: 'green', name: 'LCD Green' },
  { id: 'amber', name: 'Amber' },
  { id: 'ice', name: 'Ice Blue' },
  { id: 'mono', name: 'Mono' },
  { id: 'gameboy', name: 'Game Boy' },
  { id: 'cyber', name: 'Cyber' },
  { id: 'sepia', name: 'Sepia' },
  { id: 'red', name: 'Red LED' },
  { id: 'metro-dark', name: 'Metro Dark' },
  { id: 'metro-light', name: 'Metro Light' }
];

export const ACCENTS = [
  { id: 'cyan', name: 'Cyan' },
  { id: 'magenta', name: 'Magenta' },
  { id: 'lime', name: 'Lime' },
  { id: 'orange', name: 'Orange' },
  { id: 'violet', name: 'Violet' },
  { id: 'red', name: 'Red' }
];

export const FORMS = [
  { id: 'brick', name: 'Brick' },
  { id: 'flip', name: 'Flip' },
  { id: 'slider', name: 'Slider' }
];

export const FINISHES = [
  { id: 'graphite', name: 'Graphite' },
  { id: 'ivory', name: 'Ivory' },
  { id: 'translucent', name: 'Translucent' },
  { id: 'cherry', name: 'Cherry' },
  { id: 'gold', name: 'Gold' },
  { id: 'midnight', name: 'Midnight' }
];

export const DEFAULT_APPEARANCE = {
  ui: 'classic',
  theme: 'green',
  accent: 'cyan',
  form: 'brick',
  finish: 'graphite',
  scanlines: true,
  largeText: false,
  highContrast: false,
  motion: true
};

export function findById(list, id) {
  return list.find((item) => item.id === id) || list[0];
}

export function cycleValue(list, id, step = 1) {
  const index = list.findIndex((item) => item.id === id);
  const next = ((index < 0 ? 0 : index) + step + list.length) % list.length;
  return list[next].id;
}

export function normalizeAppearance(raw = {}) {
  const source = raw && typeof raw === 'object' ? raw : {};
  return {
    ui: findById(UI_MODES, source.ui).id,
    theme: findById(THEMES, source.theme).id,
    accent: findById(ACCENTS, source.accent).id,
    form: findById(FORMS, source.form).id,
    finish: findById(FINISHES, source.finish).id,
    scanlines: typeof source.scanlines === 'boolean' ? source.scanlines : DEFAULT_APPEARANCE.scanlines,
    largeText: typeof source.largeText === 'boolean' ? source.largeText : DEFAULT_APPEARANCE.largeText,
    highContrast: typeof source.highContrast === 'boolean' ? source.highContrast : DEFAULT_APPEARANCE.highContrast,
    motion: typeof source.motion === 'boolean' ? source.motion : DEFAULT_APPEARANCE.motion
  };
}
