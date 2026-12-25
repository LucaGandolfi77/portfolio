/* Puts the words back on the world: data/world.json holds structure, data/text/<lang>.json holds the
   same shape with text only. Also the small string table for the interface (`ui`). Pure logic. */
export function withText(world, text) {
  if (text === undefined) return world;
  if (typeof text === 'string') return text;
  const out = Array.isArray(world) ? [...world] : { ...(world || {}) };
  for (const [k, v] of Object.entries(text)) out[k] = withText(out[k], v);
  return out;
}

/* t('toast.ka', { n: 40 }) reads ui.toast.ka and fills {n}; a missing key shows itself */
export function translator(W) {
  return (key, vars) => {
    let v = W.ui;
    for (const k of key.split('.')) v = v?.[k];
    if (typeof v !== 'string') return key;
    return vars ? v.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? String(vars[k]) : m)) : v;
  };
}

export const LANGS = ['it', 'en'];
export function pickLang(saved, nav = 'en') {
  if (LANGS.includes(saved)) return saved;
  return String(nav).toLowerCase().startsWith('it') ? 'it' : 'en';
}
