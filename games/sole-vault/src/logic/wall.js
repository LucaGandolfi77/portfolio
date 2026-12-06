/* Sneaker Wall: three saved layouts of twelve acrylic cases, each with an LED colour. */
import { LED_COLORS, WALL_SLOTS } from './save.js';

export function activeWall(state) {
  return state.walls[state.activeWall] ?? state.walls[0];
}

export function place(state, slot, sku) {
  if (slot < 0 || slot >= WALL_SLOTS) return false;
  if (sku && !state.collection[sku]) return false;
  activeWall(state).slots[slot].sku = sku ?? null;
  return true;
}

export function swap(state, a, b) {
  const slots = activeWall(state).slots;
  if (!slots[a] || !slots[b] || a === b) return false;
  [slots[a].sku, slots[b].sku] = [slots[b].sku, slots[a].sku];
  return true;
}

export function cycleLed(state, slot) {
  const s = activeWall(state).slots[slot];
  if (!s) return null;
  s.led = LED_COLORS[(LED_COLORS.indexOf(s.led) + 1) % LED_COLORS.length];
  return s.led;
}

export function filled(state) {
  return activeWall(state).slots.filter((s) => s.sku).length;
}

export function firstFree(state) {
  return activeWall(state).slots.findIndex((s) => !s.sku);
}
