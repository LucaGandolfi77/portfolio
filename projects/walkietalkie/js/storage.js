/* Walkie Talkie — versioned settings, recent channels and message history */
import { DEFAULT_SETTINGS } from './config.js';
const KEY = 'pf.walkie.save.v1';
function defaults() { return { settings: { ...DEFAULT_SETTINGS }, recent: [], messages: [] }; }
function read() {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) || 'null') || {}, d = defaults();
    const messages = Array.isArray(p.messages)
      ? p.messages.slice(-60).map(m => ({
          author: String(m.author || ''),
          name: String(m.name || m.author || ''),
          text: String(m.text || ''),
          mine: !!m.mine,
          t: Number(m.t) || 0
        })).filter(m => m.text)
      : [];
    return {
      settings: { ...d.settings, ...(p.settings || {}) },
      recent: Array.isArray(p.recent) ? p.recent.slice(0, 10) : [],
      messages
    };
  } catch (e) { return defaults(); }
}
export const profile = read();
export function save() { try { localStorage.setItem(KEY, JSON.stringify(profile)); return true; } catch (e) { return false; } }
/* Mutates the object in place so AudioEngine and other holders stay in sync. */
export function setSettings(patch) { Object.assign(profile.settings, patch || {}); save(); return profile.settings; }
export function addRecent(id) {
  if (!id) return;
  profile.recent = [id, ...profile.recent.filter(x => x !== id)].slice(0, 10); save();
}
export function pushMessage(author, text, meta = {}) {
  const clean = String(text || '').trim().slice(0, 300);
  if (!clean) return null;
  const msg = {
    author: String(author || ''),
    name: String(meta.name || author || ''),
    text: clean,
    mine: !!meta.mine,
    t: Number(meta.t) || Date.now()
  };
  profile.messages.push(msg);
  profile.messages = profile.messages.slice(-60);
  save();
  return msg;
}
export function clearMessages() { profile.messages = []; save(); }
export function resetAll() { profile.settings = { ...DEFAULT_SETTINGS }; profile.recent = []; profile.messages = []; save(); return profile; }
