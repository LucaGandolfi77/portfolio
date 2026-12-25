// Saves: versioned, with one backup. The old 2D game's data is never touched.
export const KEY = 'pocketwild3d_save', BAK = 'pocketwild3d_backup', SET = 'pocketwild3d_settings', OLD = 'pocketwild_save';
const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const put = (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } };

export const valid = (s) => !!s && typeof s === 'object' && s.v >= 1 && s.v <= 1 && s.player && Number.isFinite(s.player.x) && Array.isArray(s.crew) && s.base && Array.isArray(s.base.blds) && typeof s.inv === 'object';

export const Save = {
  load() { for (const k of [KEY, BAK]) { try { const s = JSON.parse(get(k)); if (valid(s)) return s; } catch { /* try the backup */ } } return null; },
  store(s) { return put(KEY, JSON.stringify(s)); },
  /** Keeps the current game aside before starting over. */
  retire() { const s = get(KEY); if (s) put(BAK, s); try { localStorage.removeItem(KEY); } catch { /* private mode */ } },
  backup() { try { const s = JSON.parse(get(BAK)); return valid(s) ? s : null; } catch { return null; } },
  settings() { try { return JSON.parse(get(SET)) || {}; } catch { return {}; } },
  storeSettings(o) { put(SET, JSON.stringify(o)); },
  old() { return get(OLD); },
  parse(t) { try { const s = JSON.parse(t); return valid(s) ? s : null; } catch { return null; } }
};

export function download(name, text) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
