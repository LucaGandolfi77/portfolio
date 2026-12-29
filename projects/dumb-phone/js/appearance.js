/**
 * appearance.js — registry for DUMB//PHONE UI modes, palettes, accents,
 * shells and display options (pure, testable in Node).
 */

import { MODELS, findModel, modelForForm } from './models.js';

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
  {
    id: 'graphite', name: 'Graphite',
    colors: { shell: '#1c1e24', face: '#24272e', key: '#2e313a', keyDark: '#1e2026', metal: '#8a8e9c', ink: '#e8e5db' }
  },
  {
    id: 'ivory', name: 'Ivory',
    colors: { shell: '#d9d1bd', face: '#ded6c3', key: '#e8e1d2', keyDark: '#c9c1b0', metal: '#b3a892', ink: '#26221a' }
  },
  {
    id: 'translucent', name: 'Translucent',
    colors: { shell: '#4b8ac2', face: '#6ba6d8', key: '#4f7ea9', keyDark: '#3a5f82', metal: '#8db6d8', ink: '#e3f3ff' }
  },
  {
    id: 'cherry', name: 'Cherry',
    colors: { shell: '#a02f3a', face: '#b1444c', key: '#6b2029', keyDark: '#541822', metal: '#c59b90', ink: '#ffe7e1' }
  },
  {
    id: 'gold', name: 'Gold',
    colors: { shell: '#b08a3f', face: '#c09a4d', key: '#8a6e35', keyDark: '#6f592a', metal: '#e3c174', ink: '#fff4d6' }
  },
  {
    id: 'midnight', name: 'Midnight',
    colors: { shell: '#22386b', face: '#2d4a85', key: '#2b4379', keyDark: '#1f3260', metal: '#7493d0', ink: '#e6eeff' }
  }
];

/** Display depth: monochrome LCD (theme palettes) or colour TFT/OLED palettes. */
export const DEPTHS = [
  { id: 'mono', name: 'Mono LCD' },
  { id: 'color', name: 'Colour TFT' }
];

/**
 * Colour palettes for the colour depth. Each one is a full set of semantic
 * colours; they are applied as CSS variables, never mixed with THEMES.
 */
export const COLOR_PALETTES = [
  {
    id: 'night', name: 'TFT Night',
    bg: '#0e1a26', ink: '#e9f3ff', line: 'rgba(233, 243, 255, .3)', dim: 'rgba(233, 243, 255, .62)',
    glow: 'rgba(120, 190, 255, .2)', ok: '#5fe39a', warn: '#ffc857', bad: '#ff6b6b', accent: '#5ab8ff'
  },
  {
    id: 'oled', name: 'OLED Black',
    bg: '#000000', ink: '#f5f5f5', line: 'rgba(255, 255, 255, .25)', dim: 'rgba(245, 245, 245, .6)',
    glow: 'rgba(255, 255, 255, .08)', ok: '#3ddc84', warn: '#ffb84d', bad: '#ff5f5f', accent: '#4fd1ff'
  },
  {
    id: 'pastel', name: 'Pastel TFT',
    bg: '#f7f1ff', ink: '#2d2442', line: 'rgba(45, 36, 66, .25)', dim: 'rgba(45, 36, 66, .6)',
    glow: 'rgba(200, 170, 255, .3)', ok: '#2fa36b', warn: '#d98a00', bad: '#d6456b', accent: '#7a5cff'
  },
  {
    id: 'sunset', name: 'Sunset',
    bg: '#2b1733', ink: '#ffe9d6', line: 'rgba(255, 233, 214, .28)', dim: 'rgba(255, 233, 214, .62)',
    glow: 'rgba(255, 140, 90, .25)', ok: '#9be38b', warn: '#ffb35c', bad: '#ff7a8a', accent: '#ff9f6b'
  }
];

/**
 * Colour depth for the colour TFT: bits per red, green and blue channel.
 * 12-bit is 4096 colours, 16-bit is 65K (5-6-5), 24-bit is 16.7M.
 */
export const COLOR_DEPTHS = [
  { id: '12', name: '4096 colours', bits: [4, 4, 4] },
  { id: '16', name: '65K colours', bits: [5, 6, 5] },
  { id: '24', name: '16M colours', bits: [8, 8, 8] }
];

/**
 * Snaps a #rrggbb colour to the given per-channel bit depth. Values that are
 * not six-digit hex (rgba strings) are returned unchanged.
 */
export function quantizeHex(hex, bits) {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(hex || ''));
  if (!match || !Array.isArray(bits)) return hex;
  const channel = (text, depth) => {
    const levels = (2 ** depth) - 1;
    const step = Math.round((parseInt(text, 16) / 255) * levels);
    return Math.round((step / levels) * 255);
  };
  const parts = [channel(match[1], bits[0]), channel(match[2], bits[1]), channel(match[3], bits[2])];
  return '#' + parts.map((value) => value.toString(16).padStart(2, '0')).join('');
}

export const DEFAULT_APPEARANCE = {
  ui: 'classic',
  theme: 'green',
  accent: 'cyan',
  model: 'brick',
  form: 'brick',
  finish: 'graphite',
  depth: 'mono',
  colorPalette: 'night',
  colorBits: '24',
  scanlines: true,
  largeText: false,
  highContrast: false,
  motion: true
};

export function findById(list, id) {
  return list.find((item) => item.id === id) || list[0];
}

export function colorPaletteFor(id) {
  return findById(COLOR_PALETTES, id);
}

export function cycleValue(list, id, step = 1) {
  const index = list.findIndex((item) => item.id === id);
  const next = ((index < 0 ? 0 : index) + step + list.length) % list.length;
  return list[next].id;
}

export function normalizeAppearance(raw = {}) {
  const source = raw && typeof raw === 'object' ? raw : {};
  // The handset model is authoritative. Saves from 0.3 have only `form`, so
  // they map to the matching model; the shell form always follows the model.
  const modelId = MODELS.some((model) => model.id === source.model)
    ? source.model
    : modelForForm(findById(FORMS, source.form).id);
  return {
    ui: findById(UI_MODES, source.ui).id,
    theme: findById(THEMES, source.theme).id,
    accent: findById(ACCENTS, source.accent).id,
    model: modelId,
    form: findModel(modelId).form,
    finish: findById(FINISHES, source.finish).id,
    depth: findById(DEPTHS, source.depth).id,
    colorPalette: findById(COLOR_PALETTES, source.colorPalette).id,
    colorBits: COLOR_DEPTHS.some((depth) => depth.id === String(source.colorBits))
      ? String(source.colorBits)
      : DEFAULT_APPEARANCE.colorBits,
    scanlines: typeof source.scanlines === 'boolean' ? source.scanlines : DEFAULT_APPEARANCE.scanlines,
    largeText: typeof source.largeText === 'boolean' ? source.largeText : DEFAULT_APPEARANCE.largeText,
    highContrast: typeof source.highContrast === 'boolean' ? source.highContrast : DEFAULT_APPEARANCE.highContrast,
    motion: typeof source.motion === 'boolean' ? source.motion : DEFAULT_APPEARANCE.motion
  };
}
