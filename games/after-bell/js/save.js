/* Save slots in localStorage: 0 = autosave, 1..3 = manual. */
const KEY = 'after-bell.save.';
export const settingsKey = 'after-bell.settings';
export function write(slot, s, extra = {}) {
  try { localStorage.setItem(KEY + slot, JSON.stringify({ ...s, _t: Date.now(), ...extra })); return true; } catch (e) { return false; }
}
export function read(slot) {
  try { const r = localStorage.getItem(KEY + slot); if (!r) return null; const v = JSON.parse(r); return v && v.v ? v : null; } catch (e) { return null; }
}
export function wipeAll() { try { for (let i = 0; i < 4; i++) localStorage.removeItem(KEY + i); } catch (e) { /* ignore */ } }
export function summary(v) { return v ? { name: v.name, day: v.day, money: v.money, t: v._t } : null; }
export function loadSettings() { try { return JSON.parse(localStorage.getItem(settingsKey)) || {}; } catch (e) { return {}; } }
export function saveSettings(o) { try { localStorage.setItem(settingsKey, JSON.stringify(o)); } catch (e) { /* ignore */ } }
