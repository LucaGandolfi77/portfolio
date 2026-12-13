/* Save slots in localStorage: 0 = autosave, 1..3 = manual. */
const KEY = 'after-bell.save.';
export const settingsKey = 'after-bell.settings';
export function write(slot, s, extra = {}) {
  try { localStorage.setItem(KEY + slot, JSON.stringify({ ...s, _t: Date.now(), ...extra })); return true; } catch (e) { return false; }
}
export function read(slot) {
  try { const r = localStorage.getItem(KEY + slot); if (!r) return null; const v = JSON.parse(r); return v && v.v ? v : null; } catch (e) { return null; }
}
export function wipeAll() { try { localStorage.removeItem('after-bell.legacy'); for (let i = 0; i < 4; i++) localStorage.removeItem(KEY + i); } catch (e) { /* ignore */ } }
export function summary(v) { return v ? { name: v.name, day: v.day, money: v.money, t: v._t } : null; }
export function loadSettings() { try { return JSON.parse(localStorage.getItem(settingsKey)) || {}; } catch (e) { return {}; } }
export function saveSettings(o) { try { localStorage.setItem(settingsKey, JSON.stringify(o)); } catch (e) { /* ignore */ } }

const LEGACY = 'after-bell.legacy';
export function writeLegacy(l) { try { localStorage.setItem(LEGACY, JSON.stringify(l)); } catch (e) { /* ignore */ } }
export function readLegacy() { try { return JSON.parse(localStorage.getItem(LEGACY)); } catch (e) { return null; } }
/** Export/import one slot as a JSON string. Import validates the shape before it touches storage. */
export function exportSlot(slot) { const v = read(slot); return v ? JSON.stringify(v) : null; }
export function importSlot(slot, text) {
  let v; try { v = JSON.parse(text); } catch (e) { return false; }
  if (!v || typeof v !== 'object' || !v.v || typeof v.name !== 'string' || typeof v.day !== 'number' || !v.stats || !v.dungeon || !Array.isArray(v.party)) return false;
  return write(slot, v);
}
