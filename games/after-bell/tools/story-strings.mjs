/* Collects every English story string that goes through loc() (dialogue, choices, scene titles, boss speech, quiz). Used by the
   Italian dictionary builder and by test/i18n.test.mjs, which fails when a line has no Italian entry. */
import { BEATS, EPILOGUE, ENDING_TRUE, ENDING_GRAD, ENDING_QUIET, CRANE_LINES, SIDE_LINES, CHAPTER_LINES, PLAQUE, graduationScene } from '../js/data/beats.js';
import { CLUES } from '../js/data/clues.js';
import { LINK_SCENES } from '../js/data/cast.js';
import { CHATS } from '../js/data/chats.js';
import { QUIZ } from '../js/data/quiz.js';
import { TALK_PROMPTS } from '../js/combat.js';
import { SPECIES } from '../js/data/echoes.js';
import { EXTRA_STORY } from '../js/data/story-extra.js';

export function collect() {
  const out = []; const add = (x) => { if (typeof x === 'string' && x && !out.includes(x)) out.push(x); };
  const line = (l) => { if (Array.isArray(l)) { if (typeof l[1] === 'string') add(l[1]); } else if (l && l.c) for (const o of l.c) { add(o[0]); if (o[2]) line(o[2]); } };
  for (const b of BEATS) { add(b.title); if (typeof b.scene !== 'function') b.scene.forEach(line); else for (const f of [{ links: {}, flags: {} }, { links: {}, flags: { clue_stacks: true, clue_band: true } }]) b.scene(f).forEach(line); }
  const s = { links: { tank: { rank: 4 }, priya: { rank: 4 }, raven: { rank: 4 }, amara: { rank: 4 }, bea: { rank: 4 }, abe: { rank: 4 }, ortega: { rank: 4 } }, flags: { tower_boss: true } };
  const allFlags = Object.fromEntries(['stacks_boss', 'deep_boss', 'studio_boss', 'bea_ch', 'ortega_ch', 'abe_ch', 'crane_met', 'clue_band', 'clue_clipping', 'clue_memo', 'clue_stacks', 'clue_deep', 'clue_studio'].map((k) => [k, true]));
  for (const extra of [{}, { crane_ally: true }, { crane_foe: true }]) graduationScene({ links: s.links, flags: { ...s.flags, ...allFlags, ...extra } }).forEach(line);
  graduationScene({ links: {}, flags: {} }).forEach(line); Object.values(EPILOGUE).forEach(add); [...ENDING_TRUE, ...ENDING_GRAD, ...ENDING_QUIET].forEach(line);
  [CRANE_LINES, SIDE_LINES, CHAPTER_LINES].forEach((o) => Object.values(o).forEach(add)); PLAQUE.forEach(add); for (const c of CLUES) { add(c.title); add(c.text); }
  for (const k of Object.keys(LINK_SCENES)) for (const r of Object.keys(LINK_SCENES[k])) { const sc = LINK_SCENES[k][r]; add(sc.title); sc.lines.forEach(line); }
  for (const k of Object.keys(CHATS)) for (const c of CHATS[k]) { c.lines.forEach(line); for (const o of c.c || []) { add(o[0]); if (o[2]) line(o[2]); } }
  for (const q of QUIZ) { add(q.q); q.a.forEach(add); }
  for (const p of TALK_PROMPTS) Object.values(p.a).forEach(add);
  for (const sp of Object.values(SPECIES)) for (const ph of sp.phases || []) add(ph.say);
  EXTRA_STORY.forEach(add);
  return out;
}
