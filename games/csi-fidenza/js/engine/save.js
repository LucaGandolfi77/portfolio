/* Voci di Nebbia — salvataggi e impostazioni.
   Il vecchio gioco ("CSI: Fidenza" 0.1.0) salvava in csi-fidenza.save.v1:
   casi diversi, quindi non compatibile. Se lo troviamo portiamo avanti solo
   l'audio muto e segniamo il giocatore come "veterano". */
export const SAVE_KEY = 'csi-fidenza.voci.v1';
export const SETTINGS_KEY = 'csi-fidenza.voci.settings';
export const LEGACY_KEY = 'csi-fidenza.save.v1';

export const DEFAULT_SETTINGS = {
  music: 0.6,
  sfx: 0.8,
  muted: false,
  quality: 'auto', // auto | low | high
  reducedMotion: null, // null = segue il sistema
  textSpeed: 'normal', // slow | normal | instant
  tutorial: true,
  view: 'auto', // auto | 3d | 2d
  veteran: false,
};

function memoryStore() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}

export function pickStore(win = globalThis) {
  for (const name of ['localStorage', 'sessionStorage']) {
    try {
      const st = win[name];
      const k = '__voci_probe';
      st.setItem(k, '1'); st.removeItem(k);
      return { store: st, persistent: name };
    } catch (e) { /* bloccato */ }
  }
  return { store: memoryStore(), persistent: 'memory' };
}

function read(store, key) {
  try { const v = store.getItem(key); return v ? JSON.parse(v) : null; } catch (e) { return null; }
}

export function loadSettings(store) {
  const s = { ...DEFAULT_SETTINGS, ...(read(store, SETTINGS_KEY) || {}) };
  const legacy = read(store, LEGACY_KEY);
  if (legacy && !s.veteran) {
    s.veteran = true;
    if (legacy.muted) s.muted = true;
    saveSettings(store, s);
  }
  return s;
}

export function saveSettings(store, s) {
  try { store.setItem(SETTINGS_KEY, JSON.stringify(s)); return true; } catch (e) { return false; }
}

export function loadCampaign(store) {
  const c = read(store, SAVE_KEY);
  if (!c || c.v !== 1 || !c.cases || !c.order) return null;
  return c;
}

export function saveCampaign(store, camp) {
  try { store.setItem(SAVE_KEY, JSON.stringify(camp)); return true; } catch (e) { return false; }
}

export function clearCampaign(store) {
  try { store.removeItem(SAVE_KEY); } catch (e) { /* ignora */ }
}
