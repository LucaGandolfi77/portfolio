/* Sankey Studio — versioned local persistence */
import { DEFAULT_SETTINGS, PALETTES } from './config.js';

export const KEY = 'pf.sankey.save.v1';

function clampNumber(value, min, max, fallback) {
  const number = Number(value);
  if (!isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
}

export function sanitizeSettings(raw) {
  const input = raw && typeof raw === 'object' ? raw : {};
  const defaults = DEFAULT_SETTINGS;
  const schemes = Object.keys(PALETTES);
  const color = (value, fallback) => /^#[0-9a-f]{6}$/i.test(String(value || '')) ? String(value) : fallback;
  return {
    nodeWidth: Math.round(clampNumber(input.nodeWidth, 4, 48, defaults.nodeWidth)),
    nodePadding: Math.round(clampNumber(input.nodePadding, 4, 44, defaults.nodePadding)),
    height: Math.round(clampNumber(input.height, 260, 1200, defaults.height)),
    align: Math.round(clampNumber(input.align, 0, 3, defaults.align)),
    scheme: schemes.includes(input.scheme) ? input.scheme : defaults.scheme,
    nodeColor: color(input.nodeColor, defaults.nodeColor),
    linkColor: color(input.linkColor, defaults.linkColor),
    showValues: typeof input.showValues === 'boolean' ? input.showValues : defaults.showValues,
    showLinks: typeof input.showLinks === 'boolean' ? input.showLinks : defaults.showLinks,
    focus: typeof input.focus === 'boolean' ? input.focus : defaults.focus
  };
}

function defaults() {
  return {
    data: null,
    settings: sanitizeSettings({}),
    preset: 'basic'
  };
}

function read() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaults();
    const parsed = JSON.parse(raw);
    const base = defaults();
    return {
      data: typeof parsed.data === 'string' ? parsed.data : null,
      settings: sanitizeSettings(parsed.settings),
      preset: typeof parsed.preset === 'string' ? parsed.preset : base.preset
    };
  } catch (error) {
    return defaults();
  }
}

export let profile = read();

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(profile));
    return true;
  } catch (error) {
    return false;
  }
}

export function setSettings(patch) {
  profile.settings = sanitizeSettings({ ...profile.settings, ...patch });
  save();
  return profile.settings;
}

export function setData(text, preset = 'custom') {
  profile.data = String(text == null ? '' : text);
  profile.preset = preset;
  save();
}

export function setPreset(preset) {
  profile.preset = preset;
  save();
}

export function setFull(next) {
  const base = defaults();
  profile = {
    data: typeof next?.data === 'string' ? next.data : null,
    settings: sanitizeSettings(next?.settings),
    preset: typeof next?.preset === 'string' ? next.preset : base.preset
  };
  save();
  return profile;
}

export function reset() {
  profile = defaults();
  save();
  return profile;
}
