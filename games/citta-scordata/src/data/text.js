/** Everything the player reads. Each entry: [italiano, English]. */
import { STORY } from './story.js';
export const TEXT = {
  title: ['La Città Scordata', 'The Untuned City'], tagline: ['Parigi si è scordata. Tu sei un’accordatrice.', 'Paris has fallen out of tune. You are a tuner.'],
  'tool.cannetta': ['Cannetta', 'Reed gun'], 'tool.mantice': ['Mantice', 'Bellows'], 'tool.argano': ['Argano', 'Winch'], 'tool.carillon': ['Carillon', 'Music box'],
  'ess.gelo': ['Gelo', 'Frost'], 'ess.olio': ['Olio', 'Oil'], 'ess.brace': ['Brace', 'Ember'], 'ess.scintilla': ['Scintilla', 'Spark'],
  'btn.fire': ['Mira e rilascia', 'Aim and release'], 'btn.dodge': ['Scatto', 'Dodge'], 'btn.melee': ['Chiave', 'Wrench'], 'btn.crouch': ['Accucciati', 'Crouch'], 'btn.listen': ['Diapason', 'Tuning fork'], 'btn.tool': ['Cambia attrezzo', 'Change tool'], 'btn.cycleEss': ['Cambia essenza', 'Change essence'], 'btn.heal': ['Bevi una tisana', 'Drink a tisane'], 'btn.pause': ['Pausa', 'Pause'],
  'act.climb': ['Sali', 'Climb'], 'act.down': ['Scendi', 'Climb down'], 'act.zip': ['Scivola sul cavo', 'Ride the cable'], 'act.vault': ['Arrampicati', 'Pull up'], 'act.dismantle': ['Smonta', 'Dismantle'], 'act.tune': ['Accorda', 'Tune'], 'act.silent': ['Spegni in silenzio', 'Silent shutdown'], 'act.ride': ['Monta in sella', 'Ride'], 'act.strike': ['Batti', 'Strike'],
  ...STORY,
};
let L = 0;
export const setLang = (l) => { L = l === 'en' ? 1 : 0; };
export const lang = () => (L ? 'en' : 'it');
export const t = (k, v) => { const e = TEXT[k]; let s = e ? e[L] ?? e[0] : k; if (v) for (const [a, b] of Object.entries(v)) s = s.replaceAll(`{${a}}`, b); return s; };
