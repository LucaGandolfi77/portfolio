/* Guardia di notte: three patients a night, the same three for everyone, each
   with a wind of its own. One set of nerves for the whole watch. */
import { makeRng, hashSeed } from './sim/geom.js';
export const WINDS = {
  fog: { name: ['Nebbia', 'Fog'], text: ['Nessun segno guida: vai a memoria', 'No guide marks: go from memory'] },
  swell: { name: ['Mare lungo', 'Long swell'], text: ['La nave rolla molto di più', 'The ship rolls much harder'], sway: 1.9 },
  short: { name: ['Fiato corto', 'Short breath'], text: ['Respiri più rapidi, soste più care', 'Quicker breaths, dearer pauses'], period: .74, drop: 1.35 },
  lamp: { name: ['Luce di riserva', 'Backup light'], text: ['Vedi solo dove punti', 'You see only where you point'], dark: true },
  thin: { name: ['Sangue sottile', 'Thin blood'], text: ['Ogni perdita vale di più', 'Every leak costs more'], bleed: 1.6 },
};
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** Three different operations and three different winds for a day. */
export function shift(day, ids) {
  const r = makeRng(hashSeed(`guardia-${day}`)), pick = (a, n) => { const q = [...a], o = []; while (o.length < n && q.length) o.push(q.splice(Math.floor(r() * q.length), 1)[0]); return o; };
  const ops = pick(ids, 3), winds = pick(Object.keys(WINDS), 3); return ops.map((id, i) => ({ id, wind: winds[i], seed: hashSeed(`${day}-${i}`) }));
}
/** The operation as it is tonight. */
export function windy(def, wind, turn = 0) {
  const w = WINDS[wind], d = { ...def, breath: { ...def.breath, period: (def.breath?.period || 4.6) * (w.period || 1), drop: (def.breath?.drop || 1) * (w.drop || 1) }, sway: (def.sway ?? 1) * (w.sway || 1), phases: def.phases.map((p) => ({ ...p, say: null })) };
  d.sheets = def.sheets.map((s, i) => (i === 0 && s.slit && !s.slit.cut ? { ...s, slit: { ...s.slit, rot: s.slit.rot + turn } } : s)); d.dark0 = !!w.dark; d.bleedK = w.bleed || 1; d.fog = wind === 'fog'; return d;
}
